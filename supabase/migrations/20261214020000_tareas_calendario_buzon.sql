-- Tasques entre socis (amb responsable i comentaris), avisos personals,
-- calendari subscrivible (visites, dies d'obra, tasques) i bústia xifrada per a l'agent del correu.

-- ---------- Avisos personals: «para» = nom del membre (null = tots dos)
alter table public.avisos add column if not exists para text;

create or replace function privado.trg_aviso_nuevo()
returns trigger language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  select valor into s from privado.config where clave = 'secreto_interno';
  perform net.http_post(
    url := 'https://oiarpwugrfaytlpmucvm.supabase.co/functions/v1/notificar',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-secreto', s),
    body := jsonb_build_object('titulo', new.titulo, 'texto', coalesce(new.texto, ''), 'url', coalesce(new.url, '/app/'),
                               'area', new.area, 'para', new.para)
  );
  return new;
end $$;

-- ---------- Tasques
create table if not exists public.tareas (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text,
  autor text,
  titulo text not null,
  detalle text,
  owner text,                         -- nom del membre que la porta
  fecha date,                         -- per quan
  estado text not null default 'pendiente' check (estado in ('pendiente','hecha')),
  hecha_at timestamptz,
  obra_id bigint references public.obras(id) on delete set null,
  clave text unique,                  -- per no duplicar el que crea un agent (p. ex. fil de correu)
  origen text not null default 'app' check (origen in ('app','correo','agente'))
);
create index if not exists tareas_pend_idx on public.tareas (estado, fecha);

create table if not exists public.tarea_comentarios (
  id bigint generated always as identity primary key,
  tarea_id bigint not null references public.tareas(id) on delete cascade,
  created_at timestamptz not null default now(),
  autor text,
  texto text not null
);
create index if not exists tarea_com_idx on public.tarea_comentarios (tarea_id, created_at);

drop trigger if exists tareas_tocar on public.tareas;
create trigger tareas_tocar before insert or update on public.tareas for each row execute function public.contactos_tocar();
drop trigger if exists tareas_autor on public.tareas;
create trigger tareas_autor before insert on public.tareas for each row execute function public.autor_diario();
drop trigger if exists tarea_com_autor on public.tarea_comentarios;
create trigger tarea_com_autor before insert on public.tarea_comentarios for each row execute function public.autor_diario();

do $$
declare t text;
begin
  foreach t in array array['tareas','tarea_comentarios'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_miembros', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.es_miembro()) with check (public.es_miembro())', t || '_miembros', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Avisos: tasca nova o reassignada → al responsable; feta → a qui la va crear; comentari → a l'altre
create or replace function privado.trg_tarea_aviso()
returns trigger language plpgsql security definer set search_path = '' as $$
declare quien text := coalesce(public.yo(), case when new.origen = 'correo' then 'Agente del correo' else 'Agente' end);
begin
  if new.owner is not null and new.owner is distinct from public.yo()
     and (tg_op = 'INSERT' or new.owner is distinct from old.owner) then
    insert into public.avisos (area, titulo, texto, url, para)
    values ('general', 'Tarea para ti: ' || new.titulo, 'De ' || quien || coalesce(' · para el ' || to_char(new.fecha, 'DD/MM'), ''),
            '/app/#ta/' || new.id, new.owner);
  end if;
  if tg_op = 'UPDATE' and new.estado = 'hecha' and old.estado <> 'hecha'
     and new.autor is not null and new.autor is distinct from public.yo() then
    insert into public.avisos (area, titulo, texto, url, para)
    values ('general', 'Hecho: ' || new.titulo, 'Lo ha cerrado ' || quien, '/app/#ta/' || new.id, new.autor);
  end if;
  return new;
end $$;
drop trigger if exists tarea_aviso on public.tareas;
create trigger tarea_aviso after insert or update on public.tareas for each row execute function privado.trg_tarea_aviso();

create or replace function privado.trg_tarea_comentario()
returns trigger language plpgsql security definer set search_path = '' as $$
declare t public.tareas; dest text;
begin
  select * into t from public.tareas where id = new.tarea_id;
  -- tots dos membres menys qui escriu
  for dest in select m.nombre from public.miembros m where m.activo and m.nombre is distinct from new.autor loop
    insert into public.avisos (area, titulo, texto, url, para)
    values ('general', coalesce(new.autor, 'Mensaje') || ' en «' || t.titulo || '»', left(new.texto, 180), '/app/#ta/' || t.id, dest);
  end loop;
  return new;
end $$;
drop trigger if exists tarea_comentario on public.tarea_comentarios;
create trigger tarea_comentario after insert on public.tarea_comentarios for each row execute function privado.trg_tarea_comentario();

do $$ begin alter publication supabase_realtime add table public.tareas; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.tarea_comentarios; exception when duplicate_object then null; end $$;

-- Primeres tasques
insert into public.tareas (titulo, detalle, autor, clave, origen) values
 ('Subir el anuncio a Milanuncios', 'Anuncio «Busquem gent per a l''equip» (contrato o autónomo). Textos e imágenes en el Drive / los ha preparado Claude.', 'David', 'inicial-milanuncios', 'app'),
 ('Subir el anuncio a Wallapop', 'Mismo anuncio que Milanuncios, en la categoría de empleo/servicios.', 'David', 'inicial-wallapop', 'app')
on conflict (clave) do nothing;

-- ---------- Calendari: enllaç secret per subscriure-s'hi (Google Calendar, iPhone…)
insert into privado.config (clave, valor) values ('calendario_token', encode(extensions.gen_random_bytes(18), 'hex'))
on conflict (clave) do nothing;

create or replace function public.enlace_calendario()
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.es_miembro() then raise exception 'NO_AUTORIZADO'; end if;
  return 'https://oiarpwugrfaytlpmucvm.supabase.co/functions/v1/calendario?t='
         || (select valor from privado.config where clave = 'calendario_token');
end $$;
grant execute on function public.enlace_calendario() to authenticated;

-- Calendari de Google compartit («Mans a l'obra»): adreça secreta iCal per veure'l dins l'app
create or replace function public.guardar_calendario_google(p_url text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_miembro() then raise exception 'NO_AUTORIZADO'; end if;
  if coalesce(p_url, '') = '' then delete from privado.config where clave = 'calendario_google'; return false; end if;
  if p_url !~ '^https://calendar\.google\.com/calendar/ical/.+\.ics$' then raise exception 'URL_NO_VALIDA'; end if;
  insert into privado.config (clave, valor) values ('calendario_google', p_url)
  on conflict (clave) do update set valor = excluded.valor, updated_at = now();
  return true;
end $$;
grant execute on function public.guardar_calendario_google(text) to authenticated;

create or replace function public.hay_calendario_google()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.es_miembro() and exists (select 1 from privado.config where clave = 'calendario_google')
$$;
grant execute on function public.hay_calendario_google() to authenticated;
