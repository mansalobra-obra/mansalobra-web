-- Quan s'aprova a l'app una proposta de xarxes (post/carrusel), es publica de seguida.
create or replace function privado.trg_social_aprobada()
returns trigger language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  if new.estado = 'aprobada' and old.estado is distinct from 'aprobada' and new.tipo in ('post','carrusel') then
    select valor into s from privado.config where clave = 'secreto_interno';
    perform net.http_post(
      url := 'https://oiarpwugrfaytlpmucvm.supabase.co/functions/v1/social',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-secreto', s),
      body := jsonb_build_object('id', new.id),
      timeout_milliseconds := 120000
    );
  end if;
  return new;
end $$;
drop trigger if exists social_aprobada on public.propuestas;
create trigger social_aprobada after update of estado on public.propuestas
  for each row execute function privado.trg_social_aprobada();
