-- App de Mans a l'Obra: base comuna per a totes les àrees
-- (màrqueting, clients, operacions, administració)

create extension if not exists pg_net with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------
-- Configuració privada (només service_role)
-- ---------------------------------------------------------------
create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;

create table if not exists privado.config (
  clave text primary key,
  valor text not null,
  updated_at timestamptz not null default now()
);

insert into privado.config (clave, valor)
values ('secreto_interno', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (clave) do nothing;

create or replace function public.config_privada_get(p_clave text)
returns text language sql security definer set search_path = '' as $$
  select valor from privado.config where clave = p_clave
$$;
create or replace function public.config_privada_set(p_clave text, p_valor text)
returns void language sql security definer set search_path = '' as $$
  insert into privado.config (clave, valor) values (p_clave, p_valor)
  on conflict (clave) do update set valor = excluded.valor, updated_at = now()
$$;
revoke all on function public.config_privada_get(text) from public, anon, authenticated;
revoke all on function public.config_privada_set(text, text) from public, anon, authenticated;
grant execute on function public.config_privada_get(text) to service_role;
grant execute on function public.config_privada_set(text, text) to service_role;

-- ---------------------------------------------------------------
-- Membres de l'equip
-- ---------------------------------------------------------------
create table if not exists public.miembros (
  email text primary key,
  nombre text not null,
  areas text[] not null default array['marketing','clientes','operaciones','administracion'],
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.miembros (email, nombre) values
  ('reformesmansalobra@gmail.com', 'Mans a l''Obra'),
  ('davidgarrido94@gmail.com', 'David')
on conflict (email) do nothing;

create or replace function public.es_miembro()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.miembros m
    where m.activo and lower(m.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
$$;
grant execute on function public.es_miembro() to authenticated;

create or replace function public.yo()
returns text language sql stable security definer set search_path = '' as $$
  select m.nombre from public.miembros m
  where m.activo and lower(m.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
$$;
grant execute on function public.yo() to authenticated;

alter table public.miembros enable row level security;
drop policy if exists miembros_leer on public.miembros;
create policy miembros_leer on public.miembros for select to authenticated using (public.es_miembro());

-- ---------------------------------------------------------------
-- Propostes dels agents (el que necessita un OK)
-- ---------------------------------------------------------------
create table if not exists public.propuestas (
  id uuid primary key default gen_random_uuid(),
  area text not null check (area in ('marketing','clientes','operaciones','administracion')),
  tipo text not null,                       -- blog, post, reel, presupuesto, ...
  clave text,                               -- identificador externo (p. ex. rama blog/<slug>)
  titulo text not null,
  resumen text,
  contenido jsonb not null default '{}'::jsonb,
  enlaces jsonb not null default '[]'::jsonb,   -- [{"texto":"Vista previa","url":"..."}]
  agente text,
  estado text not null default 'pendiente'
    check (estado in ('pendiente','aprobada','cambios','rechazada','ejecutando','publicada','error')),
  comentario text,
  decidido_por text,
  decidido_at timestamptz,
  resultado text,
  ejecutada_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists propuestas_clave_viva
  on public.propuestas (tipo, clave) where clave is not null and estado in ('pendiente','cambios','aprobada','ejecutando');
create index if not exists propuestas_estado on public.propuestas (estado, created_at desc);

alter table public.propuestas enable row level security;
drop policy if exists propuestas_leer on public.propuestas;
create policy propuestas_leer on public.propuestas for select to authenticated using (public.es_miembro());

-- L'equip només decideix a través d'aquesta funció (queda registrat qui i quan)
create or replace function public.decidir_propuesta(p_id uuid, p_decision text, p_comentario text default null)
returns public.propuestas language plpgsql security definer set search_path = '' as $$
declare r public.propuestas;
begin
  if not public.es_miembro() then raise exception 'NO_AUTORIZADO'; end if;
  if p_decision not in ('aprobada','cambios','rechazada') then raise exception 'DECISION_INVALIDA'; end if;
  if p_decision = 'cambios' and coalesce(trim(p_comentario), '') = '' then raise exception 'FALTA_COMENTARIO'; end if;
  update public.propuestas
     set estado = p_decision, comentario = nullif(trim(p_comentario), ''),
         decidido_por = public.yo(), decidido_at = now(), updated_at = now()
   where id = p_id and estado in ('pendiente','cambios')
  returning * into r;
  if r.id is null then raise exception 'YA_DECIDIDA'; end if;
  return r;
end $$;
grant execute on function public.decidir_propuesta(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------
-- Avisos (feed de cada àrea)
-- ---------------------------------------------------------------
create table if not exists public.avisos (
  id uuid primary key default gen_random_uuid(),
  area text not null check (area in ('marketing','clientes','operaciones','administracion','general')),
  titulo text not null,
  texto text,
  url text,
  created_at timestamptz not null default now()
);
create index if not exists avisos_fecha on public.avisos (created_at desc);
alter table public.avisos enable row level security;
drop policy if exists avisos_leer on public.avisos;
create policy avisos_leer on public.avisos for select to authenticated using (public.es_miembro());

-- ---------------------------------------------------------------
-- Subscripcions de notificacions push
-- ---------------------------------------------------------------
create table if not exists public.push_subs (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  email text not null,
  dispositivo text,
  created_at timestamptz not null default now(),
  last_ok_at timestamptz
);
alter table public.push_subs enable row level security;
drop policy if exists push_subs_propias on public.push_subs;
create policy push_subs_propias on public.push_subs for all to authenticated
  using (public.es_miembro() and lower(email) = lower(auth.jwt() ->> 'email'))
  with check (public.es_miembro() and lower(email) = lower(auth.jwt() ->> 'email'));

-- ---------------------------------------------------------------
-- Notificacions: cada proposta nova o aviso nou avisa el mòbil
-- ---------------------------------------------------------------
create or replace function privado.notificar(p_titulo text, p_texto text, p_url text, p_area text)
returns void language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  select valor into s from privado.config where clave = 'secreto_interno';
  perform net.http_post(
    url := 'https://oiarpwugrfaytlpmucvm.supabase.co/functions/v1/notificar',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-secreto', s),
    body := jsonb_build_object('titulo', p_titulo, 'texto', p_texto, 'url', p_url, 'area', p_area)
  );
end $$;

create or replace function privado.trg_propuesta_nueva()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform privado.notificar('Nueva propuesta: ' || new.titulo, coalesce(new.resumen, 'Necesita tu OK'),
                            '/app/#p/' || new.id, new.area);
  return new;
end $$;
drop trigger if exists propuesta_nueva on public.propuestas;
create trigger propuesta_nueva after insert on public.propuestas
  for each row execute function privado.trg_propuesta_nueva();

create or replace function privado.trg_aviso_nuevo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform privado.notificar(new.titulo, coalesce(new.texto, ''), coalesce(new.url, '/app/'), new.area);
  return new;
end $$;
drop trigger if exists aviso_nuevo on public.avisos;
create trigger aviso_nuevo after insert on public.avisos
  for each row execute function privado.trg_aviso_nuevo();

-- Temps real per a l'app
do $$ begin
  alter publication supabase_realtime add table public.propuestas;
exception when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.avisos;
exception when others then null; end $$;
