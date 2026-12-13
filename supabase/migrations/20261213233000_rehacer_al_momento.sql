-- Canvis i encàrrecs a l'agent de xarxes: es fan al moment (funció «rehacer» -> workflow de GitHub).
alter table public.encargos drop constraint if exists encargos_estado_check;
alter table public.encargos add constraint encargos_estado_check check (estado in ('nuevo','visto','hecho','error'));

create or replace function privado.llamar_rehacer(p_tipo text, p_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  select valor into s from privado.config where clave = 'secreto_interno';
  perform net.http_post(
    url := 'https://oiarpwugrfaytlpmucvm.supabase.co/functions/v1/rehacer',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-secreto', s),
    body := jsonb_build_object('tipo', p_tipo, 'id', p_id));
end $$;

create or replace function privado.trg_post_cambios()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'cambios' and old.estado is distinct from 'cambios' and new.tipo = 'post' then
    perform privado.llamar_rehacer('cambios', new.id::text);
  end if;
  return new;
end $$;
drop trigger if exists post_cambios on public.propuestas;
create trigger post_cambios after update of estado on public.propuestas
  for each row execute function privado.trg_post_cambios();

create or replace function privado.trg_encargo_nuevo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform privado.llamar_rehacer('encargo', new.id::text);
  return new;
end $$;
drop trigger if exists encargo_nuevo on public.encargos;
create trigger encargo_nuevo after insert on public.encargos
  for each row execute function privado.trg_encargo_nuevo();
