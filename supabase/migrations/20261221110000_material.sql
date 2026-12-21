-- Fotos i vídeos de les obres (de l'equip) perquè l'agent de xarxes en faci contingut.
create table if not exists public.material_obras (
  id bigint generated always as identity primary key,
  nombre text not null,
  municipio text,
  trabajo text,
  fecha text,
  notas text,
  autor text,
  created_at timestamptz not null default now()
);

create table if not exists public.material (
  id bigint generated always as identity primary key,
  obra_id bigint not null references public.material_obras(id) on delete cascade,
  tipo text not null check (tipo in ('foto', 'video')),
  etapa text check (etapa in ('antes', 'durante', 'despues')),
  ruta text,                 -- fitxer final al bucket «material»
  poster text,               -- imatge del vídeo
  partes int,                -- vídeo pujat a trossos de 45 MB (partes/<id>/000…), el munta i comprimeix GitHub Actions
  estado text not null default 'subiendo' check (estado in ('subiendo', 'procesando', 'listo', 'error')),
  bytes bigint, ancho int, alto int, duracion numeric,
  ia jsonb,                  -- descripció de la IA: {descripcion, estancia, etapa, personas, apta, calidad}
  usado_en text[] not null default '{}',
  nombre_original text,
  autor text,
  created_at timestamptz not null default now()
);
create index if not exists material_obra on public.material (obra_id);

alter table public.material_obras enable row level security;
alter table public.material enable row level security;
drop policy if exists material_obras_miembros on public.material_obras;
create policy material_obras_miembros on public.material_obras for all to authenticated using (public.es_miembro()) with check (public.es_miembro());
drop policy if exists material_miembros on public.material;
create policy material_miembros on public.material for all to authenticated using (public.es_miembro()) with check (public.es_miembro());

drop trigger if exists material_obras_autor on public.material_obras;
create trigger material_obras_autor before insert on public.material_obras for each row execute function public.autor_diario();
drop trigger if exists material_autor on public.material;
create trigger material_autor before insert on public.material for each row execute function public.autor_diario();

insert into storage.buckets (id, name, public, file_size_limit)
  values ('material', 'material', false, 52428800) on conflict (id) do update set file_size_limit = excluded.file_size_limit;
drop policy if exists "membres material" on storage.objects;
create policy "membres material" on storage.objects for all to authenticated
  using (bucket_id = 'material' and public.es_miembro())
  with check (bucket_id = 'material' and public.es_miembro());

-- Quan una foto queda pujada (o un vídeo acabat de comprimir), la IA la descriu; quan un vídeo s'ha acabat de pujar, es comprimeix.
create or replace function privado.trg_material()
returns trigger language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  if (new.estado = 'listo' and new.ia is null and (tg_op = 'INSERT' or old.estado is distinct from 'listo'))
     or (new.estado = 'procesando' and (tg_op = 'INSERT' or old.estado is distinct from 'procesando')) then
    select valor into s from privado.config where clave = 'secreto_interno';
    perform net.http_post(
      url := 'https://oiarpwugrfaytlpmucvm.supabase.co/functions/v1/material',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-secreto', s),
      body := jsonb_build_object('id', new.id),
      timeout_milliseconds := 60000);
  end if;
  return new;
end $$;
drop trigger if exists material_procesar on public.material;
create trigger material_procesar after insert or update of estado on public.material
  for each row execute function privado.trg_material();

-- Espai ocupat (per veure-ho a l'app)
create or replace function public.material_espacio()
returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id = 'material' and public.es_miembro()
$$;
revoke all on function public.material_espacio() from public, anon;
grant execute on function public.material_espacio() to authenticated;
