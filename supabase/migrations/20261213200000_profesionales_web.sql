-- Formulari «Treballa amb nosaltres» del web: crea el contacte (tipus professional) i avisa a l'app.
create or replace function public.solicitud_profesional(
  p_nombre text, p_oficio text, p_telefono text, p_email text default null,
  p_municipio text default null, p_forma text default null, p_mensaje text default null, p_web text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint;
  v_tel text := regexp_replace(coalesce(p_telefono,''), '[^0-9+]', '', 'g');
begin
  if coalesce(p_web,'') <> '' then return true; end if;  -- camp parany per a robots
  if length(trim(coalesce(p_nombre,''))) not between 2 and 80
     or length(regexp_replace(v_tel, '\D', '', 'g')) not between 9 and 13
     or length(coalesce(p_oficio,'')) > 60 or length(coalesce(p_email,'')) > 120
     or length(coalesce(p_municipio,'')) > 80 or length(coalesce(p_mensaje,'')) > 1500 then
    raise exception 'DATOS_NO_VALIDOS';
  end if;
  if (select count(*) from public.contactos where tipo = 'profesional' and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'DEMASIADAS_SOLICITUDES';
  end if;
  insert into public.contactos (tipo, nombre, telefonos, email, municipio, notas, estado)
  values ('profesional', trim(p_nombre), array[v_tel], nullif(trim(p_email),''), nullif(trim(p_municipio),''),
    concat_ws(E'\n', 'Oficio: ' || coalesce(nullif(trim(p_oficio),''), 'sin indicar'),
      case when p_forma is not null then 'Trabaja como: ' || p_forma end,
      case when nullif(trim(p_mensaje),'') is not null then 'Mensaje: ' || trim(p_mensaje) end,
      'Ha llegado por el formulario de la web.'),
    'por_contactar')
  returning id into v_id;
  insert into public.avisos (area, titulo, texto, url)
  values ('clientes', 'Nuevo profesional: ' || trim(p_nombre),
    concat_ws(' · ', nullif(trim(p_oficio),''), nullif(trim(p_municipio),'')), '/app/#ct/' || v_id);
  return true;
end $$;
revoke all on function public.solicitud_profesional(text,text,text,text,text,text,text,text) from public;
grant execute on function public.solicitud_profesional(text,text,text,text,text,text,text,text) to anon, authenticated;
