-- Reels: un vídeo al dia. L'agent el proposa amb una hora («programada_para», normalment les 19:00).
-- Si l'equip no diu res, a aquella hora passa sol a «aprobada» i es publica.
-- Si demanen canvis o el descarten, no es publica.

-- 1) Les propostes pendents amb hora també es publiquen soles
create or replace function privado.publicar_programadas()
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.propuestas set estado = 'aprobada', decidido_por = coalesce(decidido_por, 'automático (19:00)'),
         decidido_at = coalesce(decidido_at, now()), updated_at = now()
   where estado in ('programada', 'pendiente') and programada_para is not null and programada_para <= now()
     and tipo in ('post', 'carrusel', 'reel');
end $$;

-- 2) El trigger de publicació també per als reels
create or replace function privado.trg_social_aprobada()
returns trigger language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  if new.estado = 'aprobada' and old.estado is distinct from 'aprobada' and new.tipo in ('post','carrusel','reel') then
    select valor into s from privado.config where clave = 'secreto_interno';
    perform net.http_post(
      url := 'https://oiarpwugrfaytlpmucvm.supabase.co/functions/v1/social',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-secreto', s),
      body := jsonb_build_object('id', new.id),
      timeout_milliseconds := 150000
    );
  end if;
  return new;
end $$;

-- 3) Programar també reels
create or replace function public.programar_propuesta(p_id uuid, p_cuando timestamptz)
returns public.propuestas language plpgsql security definer set search_path = '' as $$
declare r public.propuestas;
begin
  if not public.es_miembro() then raise exception 'NO_AUTORIZADO'; end if;
  if p_cuando is null or p_cuando < now() + interval '2 minutes' then raise exception 'FECHA_PASADA'; end if;
  if p_cuando > now() + interval '60 days' then raise exception 'FECHA_LEJANA'; end if;
  update public.propuestas
     set estado = 'programada', programada_para = p_cuando,
         decidido_por = public.yo(), decidido_at = now(), updated_at = now()
   where id = p_id and estado in ('pendiente','cambios','programada') and tipo in ('post','carrusel','reel')
  returning * into r;
  if r.id is null then raise exception 'YA_DECIDIDA'; end if;
  return r;
end $$;

-- Si en demanen canvis o el descarten, ja no s'ha de publicar sol
create or replace function privado.trg_sin_auto()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.estado in ('cambios','rechazada') and old.estado = 'pendiente' then new.programada_para := null; end if;
  return new;
end $$;
drop trigger if exists sin_auto on public.propuestas;
create trigger sin_auto before update of estado on public.propuestas
  for each row execute function privado.trg_sin_auto();

-- 4) Vídeos públics perquè Instagram i Facebook els puguin baixar
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reels', 'reels', true, 104857600, array['video/mp4','image/jpeg'])
on conflict (id) do update set public = true;

-- 5) Instagram processa el vídeo uns minuts: cada 2 minuts es mira si ja es pot publicar
create or replace function privado.continuar_reels()
returns void language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  if exists (select 1 from public.propuestas where tipo = 'reel' and estado = 'ejecutando'
             and contenido ? 'ig_contenedor' and updated_at < now() - interval '90 seconds') then
    select valor into s from privado.config where clave = 'secreto_interno';
    perform net.http_post(
      url := 'https://oiarpwugrfaytlpmucvm.supabase.co/functions/v1/social',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-secreto', s),
      body := jsonb_build_object('continuar', true),
      timeout_milliseconds := 150000
    );
  end if;
end $$;

do $$
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'continuar-reels';
  perform cron.schedule('continuar-reels', '*/2 * * * *', 'select privado.continuar_reels()');
end $$;
