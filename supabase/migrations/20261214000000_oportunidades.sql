-- CRM de clients: cada persona que demana un pressupost (calculadora del web, WhatsApp, recomanació…)
-- és una «oportunitat» que avança fins a obra o es perd.
create table if not exists public.oportunidades (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text,
  nombre text not null,
  telefono text,
  email text,
  municipio text,
  direccion text,
  servicio text,
  resumen text,
  detalle jsonb not null default '{}',
  precio_min numeric,
  precio_max numeric,
  cuando text,
  mensaje text,
  origen text not null default 'web' check (origen in ('web','whatsapp','telefono','recomendacion','colaborador','redes','otro')),
  contacto_id bigint references public.contactos(id) on delete set null,
  estado text not null default 'nuevo'
    check (estado in ('nuevo','contactado','visita','presupuesto','aceptado','en_obra','terminado','perdido')),
  responsable text,
  visita_fecha timestamptz,
  importe_presupuesto numeric,
  proximo_paso text,
  proximo_fecha date,
  motivo_perdida text,
  notas text
);
create index if not exists oportunidades_estado_idx on public.oportunidades (estado, created_at desc);

create table if not exists public.oportunidad_eventos (
  id bigint generated always as identity primary key,
  oportunidad_id bigint not null references public.oportunidades(id) on delete cascade,
  created_at timestamptz not null default now(),
  autor text,
  canal text not null default 'llamada' check (canal in ('llamada','whatsapp','visita','email','nota')),
  texto text not null,
  estado text
);
create index if not exists oportunidad_eventos_idx on public.oportunidad_eventos (oportunidad_id, created_at desc);

drop trigger if exists oportunidades_tocar on public.oportunidades;
create trigger oportunidades_tocar before insert or update on public.oportunidades
  for each row execute function public.contactos_tocar();

alter table public.oportunidades enable row level security;
alter table public.oportunidad_eventos enable row level security;
drop policy if exists op_leer on public.oportunidades;
create policy op_leer on public.oportunidades for select to authenticated using (public.es_miembro());
drop policy if exists op_crear on public.oportunidades;
create policy op_crear on public.oportunidades for insert to authenticated with check (public.es_miembro());
drop policy if exists op_editar on public.oportunidades;
create policy op_editar on public.oportunidades for update to authenticated using (public.es_miembro()) with check (public.es_miembro());
drop policy if exists opev_leer on public.oportunidad_eventos;
create policy opev_leer on public.oportunidad_eventos for select to authenticated using (public.es_miembro());
drop policy if exists opev_crear on public.oportunidad_eventos;
create policy opev_crear on public.oportunidad_eventos for insert to authenticated with check (public.es_miembro());
grant select, insert, update on public.oportunidades to authenticated;
grant select, insert on public.oportunidad_eventos to authenticated;

-- Apunta un pas (trucada, visita…) i actualitza l'oportunitat
create or replace function public.registrar_oportunidad(
  p_id bigint, p_canal text, p_texto text, p_estado text,
  p_proximo_paso text default null, p_proximo_fecha date default null,
  p_visita timestamptz default null, p_importe numeric default null, p_motivo text default null)
returns void language plpgsql security invoker set search_path = public as $$
declare quien text := public.yo();
begin
  if not public.es_miembro() then raise exception 'NO_AUTORIZADO'; end if;
  insert into public.oportunidad_eventos (oportunidad_id, autor, canal, texto, estado)
    values (p_id, quien, coalesce(p_canal,'llamada'), p_texto, p_estado);
  update public.oportunidades set
    estado = coalesce(p_estado, estado),
    responsable = coalesce(responsable, quien),
    proximo_paso = p_proximo_paso,
    proximo_fecha = p_proximo_fecha,
    visita_fecha = coalesce(p_visita, visita_fecha),
    importe_presupuesto = coalesce(p_importe, importe_presupuesto),
    motivo_perdida = case when p_estado = 'perdido' then coalesce(p_motivo, motivo_perdida) else motivo_perdida end
  where id = p_id;
end $$;
grant execute on function public.registrar_oportunidad(bigint,text,text,text,text,date,timestamptz,numeric,text) to authenticated;

-- Sol·licitud des de la calculadora del web (anònima): crea l'oportunitat i avisa l'equip
create or replace function public.solicitud_presupuesto(
  p_nombre text, p_telefono text, p_email text default null, p_municipio text default null,
  p_servicio text default null, p_resumen text default null, p_detalle jsonb default '{}',
  p_precio_min numeric default null, p_precio_max numeric default null, p_cuando text default null,
  p_mensaje text default null, p_web text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_tel text := regexp_replace(coalesce(p_telefono,''), '[^0-9+]', '', 'g');
begin
  if coalesce(p_web,'') <> '' then return true; end if;
  if length(trim(coalesce(p_nombre,''))) not between 2 and 80
     or length(regexp_replace(v_tel, '\D', '', 'g')) not between 9 and 13
     or length(coalesce(p_email,'')) > 120 or length(coalesce(p_municipio,'')) > 80
     or length(coalesce(p_resumen,'')) > 1000 or length(coalesce(p_mensaje,'')) > 1500
     or length(coalesce(p_detalle::text,'')) > 4000 then
    raise exception 'DATOS_NO_VALIDOS';
  end if;
  if (select count(*) from public.oportunidades where origen = 'web' and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'DEMASIADAS_SOLICITUDES';
  end if;
  insert into public.oportunidades (nombre, telefono, email, municipio, servicio, resumen, detalle, precio_min, precio_max, cuando, mensaje, origen)
  values (trim(p_nombre), v_tel, nullif(trim(p_email),''), nullif(trim(p_municipio),''), p_servicio, p_resumen,
          coalesce(p_detalle,'{}'), p_precio_min, p_precio_max, p_cuando, nullif(trim(p_mensaje),''), 'web')
  returning id into v_id;
  insert into public.avisos (area, titulo, texto, url)
  values ('clientes', 'Nueva solicitud: ' || trim(p_nombre),
    concat_ws(' · ', p_servicio, nullif(trim(p_municipio),''),
      case when p_precio_min is not null then replace(to_char(p_precio_min,'FM999,999'),',','.') || '–' || replace(to_char(p_precio_max,'FM999,999'),',','.') || ' €' end),
    '/app/#op/' || v_id);
  return true;
end $$;
revoke all on function public.solicitud_presupuesto(text,text,text,text,text,text,jsonb,numeric,numeric,text,text,text) from public;
grant execute on function public.solicitud_presupuesto(text,text,text,text,text,text,jsonb,numeric,numeric,text,text,text) to anon, authenticated;

do $$ begin
  alter publication supabase_realtime add table public.oportunidades;
exception when duplicate_object then null; end $$;
