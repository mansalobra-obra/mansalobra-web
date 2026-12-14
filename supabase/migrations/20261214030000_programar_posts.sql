-- Programar publicacions de xarxes: en lloc de «Publicar ara», l'equip tria dia i hora.
-- Una proposta programada passa sola a «aprobada» a l'hora triada (pg_cron cada 5 minuts)
-- i el trigger social_aprobada la publica com sempre.
create extension if not exists pg_cron;

alter table public.propuestas add column if not exists programada_para timestamptz;

alter table public.propuestas drop constraint if exists propuestas_estado_check;
alter table public.propuestas add constraint propuestas_estado_check
  check (estado in ('pendiente','aprobada','cambios','rechazada','ejecutando','publicada','error','programada'));

drop index if exists public.propuestas_clave_viva;
create unique index if not exists propuestas_clave_viva
  on public.propuestas (tipo, clave) where clave is not null and estado in ('pendiente','cambios','aprobada','ejecutando','programada');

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
   where id = p_id and estado in ('pendiente','cambios','programada') and tipo in ('post','carrusel')
  returning * into r;
  if r.id is null then raise exception 'YA_DECIDIDA'; end if;
  return r;
end $$;
grant execute on function public.programar_propuesta(uuid, timestamptz) to authenticated;

create or replace function public.desprogramar_propuesta(p_id uuid)
returns public.propuestas language plpgsql security definer set search_path = '' as $$
declare r public.propuestas;
begin
  if not public.es_miembro() then raise exception 'NO_AUTORIZADO'; end if;
  update public.propuestas set estado = 'pendiente', programada_para = null, updated_at = now()
   where id = p_id and estado = 'programada'
  returning * into r;
  if r.id is null then raise exception 'NO_PROGRAMADA'; end if;
  return r;
end $$;
grant execute on function public.desprogramar_propuesta(uuid) to authenticated;

create or replace function privado.publicar_programadas()
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.propuestas set estado = 'aprobada', updated_at = now()
   where estado = 'programada' and programada_para <= now();
end $$;

do $$
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'publicar-programadas';
  perform cron.schedule('publicar-programadas', '*/5 * * * *', 'select privado.publicar_programadas()');
end $$;
