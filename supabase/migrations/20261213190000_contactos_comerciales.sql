-- Registre comercial: administradors de finques, immobiliàries i altres col·laboradors.
-- Les dades inicials es carreguen a part (no es publiquen al repositori).

create table if not exists public.contactos (
  id bigint generated always as identity primary key,
  tipo text not null default 'otro'
    check (tipo in ('administrador','inmobiliaria','arquitecto','interiorista','materiales','aseguradora','inversor','profesional','otro')),
  nombre text not null,
  personas text,
  telefonos text[] not null default '{}',
  email text,
  web text,
  direccion text,
  municipio text,
  comarca text,
  notas text,
  estado text not null default 'por_contactar'
    check (estado in ('por_contactar','contactado','visitado','interesado','colaboracion','descartado')),
  responsable text,
  proximo_paso text,
  proximo_fecha date,
  ultimo_contacto timestamptz,
  condiciones text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text
);
create index if not exists contactos_estado_idx on public.contactos (estado);
create index if not exists contactos_proximo_idx on public.contactos (proximo_fecha) where proximo_fecha is not null;

create table if not exists public.contacto_eventos (
  id bigint generated always as identity primary key,
  contacto_id bigint not null references public.contactos(id) on delete cascade,
  created_at timestamptz not null default now(),
  autor text,
  canal text not null default 'llamada' check (canal in ('llamada','visita','email','whatsapp','otro')),
  resultado text not null,
  estado text
);
create index if not exists contacto_eventos_contacto_idx on public.contacto_eventos (contacto_id, created_at desc);

create or replace function public.contactos_tocar()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(public.yo(), new.updated_by);
  return new;
end $$;
drop trigger if exists contactos_tocar on public.contactos;
create trigger contactos_tocar before insert or update on public.contactos
  for each row execute function public.contactos_tocar();

alter table public.contactos enable row level security;
alter table public.contacto_eventos enable row level security;

drop policy if exists contactos_leer on public.contactos;
create policy contactos_leer on public.contactos for select to authenticated using (public.es_miembro());
drop policy if exists contactos_crear on public.contactos;
create policy contactos_crear on public.contactos for insert to authenticated with check (public.es_miembro());
drop policy if exists contactos_editar on public.contactos;
create policy contactos_editar on public.contactos for update to authenticated using (public.es_miembro()) with check (public.es_miembro());
drop policy if exists contactos_borrar on public.contactos;
create policy contactos_borrar on public.contactos for delete to authenticated using (public.es_miembro());

drop policy if exists eventos_leer on public.contacto_eventos;
create policy eventos_leer on public.contacto_eventos for select to authenticated using (public.es_miembro());
drop policy if exists eventos_crear on public.contacto_eventos;
create policy eventos_crear on public.contacto_eventos for insert to authenticated with check (public.es_miembro());

grant select, insert, update, delete on public.contactos to authenticated;
grant select, insert on public.contacto_eventos to authenticated;

-- Apunta un contacte (trucada, visita…) i actualitza la fitxa en una sola operació.
create or replace function public.registrar_contacto(
  p_id bigint, p_canal text, p_resultado text, p_estado text,
  p_proximo_paso text default null, p_proximo_fecha date default null, p_condiciones text default null)
returns void language plpgsql security invoker set search_path = public as $$
declare quien text := public.yo();
begin
  if not public.es_miembro() then raise exception 'NO_AUTORIZADO'; end if;
  insert into public.contacto_eventos (contacto_id, autor, canal, resultado, estado)
    values (p_id, quien, coalesce(p_canal,'llamada'), p_resultado, p_estado);
  update public.contactos set
    estado = coalesce(p_estado, estado),
    ultimo_contacto = now(),
    responsable = coalesce(responsable, quien),
    proximo_paso = p_proximo_paso,
    proximo_fecha = p_proximo_fecha,
    condiciones = coalesce(p_condiciones, condiciones)
  where id = p_id;
end $$;
grant execute on function public.registrar_contacto(bigint,text,text,text,text,date,text) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.contactos;
exception when duplicate_object then null; end $$;
