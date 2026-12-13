-- Quan es demanen canvis en una publicació de xarxes, l'agent es posa a treballar al moment.
create or replace function privado.trg_social_cambios()
returns trigger language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  if new.estado = 'cambios' and old.estado is distinct from 'cambios' and new.tipo = 'post' then
    select valor into s from privado.config where clave = 'secreto_interno';
    perform net.http_post(
      url := 'https://oiarpwugrfaytlpmucvm.supabase.co/functions/v1/despertar',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-secreto', s),
      body := jsonb_build_object('id', new.id)
    );
  end if;
  return new;
end $$;
drop trigger if exists social_cambios on public.propuestas;
create trigger social_cambios after update of estado on public.propuestas
  for each row execute function privado.trg_social_cambios();
