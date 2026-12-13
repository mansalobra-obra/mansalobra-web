-- Encàrrecs a l'agent de xarxes des de l'app. L'agent els recull en la seva revisió (cada hora).
create table if not exists public.encargos (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  autor text,
  texto text not null check (length(texto) between 3 and 2000),
  estado text not null default 'nuevo' check (estado in ('nuevo','visto'))
);
alter table public.encargos enable row level security;
drop policy if exists encargos_leer on public.encargos;
create policy encargos_leer on public.encargos for select to authenticated using (public.es_miembro());
drop policy if exists encargos_crear on public.encargos;
create policy encargos_crear on public.encargos for insert to authenticated with check (public.es_miembro());
grant select, insert on public.encargos to authenticated;

create or replace function public.encargos_autor()
returns trigger language plpgsql set search_path = public as $$
begin new.autor := coalesce(public.yo(), new.autor); return new; end $$;
drop trigger if exists encargos_autor on public.encargos;
create trigger encargos_autor before insert on public.encargos for each row execute function public.encargos_autor();

-- Ja no es desperta cap rutina des de la base de dades: l'agent revisa cada hora.
drop trigger if exists social_cambios on public.propuestas;
drop function if exists privado.trg_social_cambios();
