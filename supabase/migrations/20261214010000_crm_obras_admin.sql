-- CRM complet: obres (calendari, diari amb fotos, extres, materials, entrega), pressupostos amb enllaç per al client,
-- cobraments, despeses amb foto i comissions de col·laboradors.

-- ---------- Obres
create table if not exists public.obras (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text,
  oportunidad_id bigint references public.oportunidades(id) on delete set null,
  presupuesto_id bigint,
  titulo text not null,
  cliente text,
  telefono text,
  direccion text,
  municipio text,
  descripcion text,
  estado text not null default 'planificada' check (estado in ('planificada','en_curso','pausada','terminada','cancelada')),
  responsable text,
  fecha_inicio date,
  fecha_fin_prevista date,
  fecha_fin_real date,
  importe numeric,                -- base sense IVA (pressupost acceptat)
  iva_pct numeric not null default 21,
  entrega jsonb not null default '[]', -- llista de repàs [{t, ok}]
  resena_pedida boolean not null default false,
  comision_pagada boolean not null default false,
  notas text
);
create index if not exists obras_estado_idx on public.obras (estado, fecha_inicio);
drop trigger if exists obras_tocar on public.obras;
create trigger obras_tocar before insert or update on public.obras for each row execute function public.contactos_tocar();

create table if not exists public.obra_dias (
  id bigint generated always as identity primary key,
  obra_id bigint not null references public.obras(id) on delete cascade,
  fecha date not null,
  quien text[] not null default '{}',
  nota text
);
create index if not exists obra_dias_fecha_idx on public.obra_dias (fecha);

create table if not exists public.obra_diario (
  id bigint generated always as identity primary key,
  obra_id bigint not null references public.obras(id) on delete cascade,
  created_at timestamptz not null default now(),
  autor text,
  tipo text not null default 'nota' check (tipo in ('nota','antes','despues','incidencia')),
  texto text,
  fotos text[] not null default '{}'   -- rutes al bucket «obras»
);
create index if not exists obra_diario_idx on public.obra_diario (obra_id, created_at desc);

create table if not exists public.obra_extras (
  id bigint generated always as identity primary key,
  obra_id bigint not null references public.obras(id) on delete cascade,
  created_at timestamptz not null default now(),
  autor text,
  descripcion text not null,
  importe numeric not null default 0,
  aprobado boolean not null default false,
  aprobado_at timestamptz,
  como_aprobo text                      -- «WhatsApp», «de paraula a l'obra», «signat»…
);

create table if not exists public.obra_materiales (
  id bigint generated always as identity primary key,
  obra_id bigint not null references public.obras(id) on delete cascade,
  created_at timestamptz not null default now(),
  descripcion text not null,
  cantidad text,
  proveedor text,
  estado text not null default 'pendiente' check (estado in ('pendiente','pedido','recibido'))
);

-- ---------- Pressupostos
create sequence if not exists public.presupuesto_num;
create table if not exists public.presupuestos (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text,
  numero text not null default ('P-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.presupuesto_num')::text, 3, '0')),
  token uuid not null default gen_random_uuid(),
  oportunidad_id bigint references public.oportunidades(id) on delete set null,
  obra_id bigint references public.obras(id) on delete set null,
  cliente text not null,
  telefono text,
  email text,
  direccion text,
  municipio text,
  titulo text not null,
  partidas jsonb not null default '[]',      -- [{concepto, cantidad, unidad, precio}]
  iva_pct numeric not null default 21,
  plazo text,                                -- «Inici la setmana del…, 3 dies de feina»
  pagos jsonb not null default '[]',         -- [{concepto, pct}]
  notas text,
  validez_dias int not null default 30,
  estado text not null default 'borrador' check (estado in ('borrador','enviado','aceptado','rechazado')),
  enviado_at timestamptz,
  aceptado_at timestamptz,
  aceptado_nombre text
);
create unique index if not exists presupuestos_token_idx on public.presupuestos (token);
drop trigger if exists presupuestos_tocar on public.presupuestos;
create trigger presupuestos_tocar before insert or update on public.presupuestos for each row execute function public.contactos_tocar();

do $$ begin
  alter table public.obras add constraint obras_presupuesto_fk foreign key (presupuesto_id) references public.presupuestos(id) on delete set null;
exception when duplicate_object then null; end $$;

create or replace function public.presupuesto_base(p public.presupuestos)
returns numeric language sql immutable as $$
  select coalesce(sum((x->>'cantidad')::numeric * (x->>'precio')::numeric), 0) from jsonb_array_elements(p.partidas) x
$$;

-- ---------- Cobraments i despeses
create table if not exists public.cobros (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  obra_id bigint not null references public.obras(id) on delete cascade,
  concepto text not null,
  importe numeric not null,      -- amb IVA, el que paga el client
  vence date,
  cobrado_at date,
  metodo text
);
create index if not exists cobros_pend_idx on public.cobros (cobrado_at, vence);

create table if not exists public.gastos (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  autor text,
  obra_id bigint references public.obras(id) on delete set null,
  fecha date not null default current_date,
  proveedor text,
  concepto text,
  categoria text not null default 'material' check (categoria in ('material','herramienta','transporte','subcontrata','otros')),
  base numeric,
  iva numeric,
  total numeric,
  foto text,                      -- ruta al bucket «tiquets»
  enlace text,                    -- PDF de la factura a Google Drive (quan ve del correu)
  numero_factura text,
  origen text not null default 'app' check (origen in ('app','correo'))
);
create unique index if not exists gastos_factura_unica on public.gastos (lower(proveedor), numero_factura) where numero_factura is not null;
create index if not exists gastos_fecha_idx on public.gastos (fecha desc);

alter table public.contactos add column if not exists comision_pct numeric;

-- ---------- Seguretat: només membres de l'equip
do $$
declare t text;
begin
  foreach t in array array['obras','obra_dias','obra_diario','obra_extras','obra_materiales','presupuestos','cobros','gastos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_miembros', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.es_miembro()) with check (public.es_miembro())', t || '_miembros', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
grant usage on sequence public.presupuesto_num to authenticated;

create or replace function public.autor_diario()
returns trigger language plpgsql set search_path = public as $$
begin new.autor := coalesce(public.yo(), new.autor); return new; end $$;
drop trigger if exists diario_autor on public.obra_diario;
create trigger diario_autor before insert on public.obra_diario for each row execute function public.autor_diario();
drop trigger if exists extras_autor on public.obra_extras;
create trigger extras_autor before insert on public.obra_extras for each row execute function public.autor_diario();
drop trigger if exists gastos_autor on public.gastos;
create trigger gastos_autor before insert on public.gastos for each row execute function public.autor_diario();

-- ---------- Fotos d'obra i tiquets (privats)
insert into storage.buckets (id, name, public) values ('obras','obras', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('tiquets','tiquets', false) on conflict (id) do nothing;
drop policy if exists "membres obras i tiquets" on storage.objects;
create policy "membres obras i tiquets" on storage.objects for all to authenticated
  using (bucket_id in ('obras','tiquets') and public.es_miembro())
  with check (bucket_id in ('obras','tiquets') and public.es_miembro());

-- ---------- El client veu i accepta el pressupost amb el seu enllaç
create or replace function public.presupuesto_publico(p_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('numero', p.numero, 'fecha', p.created_at::date, 'cliente', p.cliente, 'direccion', p.direccion,
    'municipio', p.municipio, 'titulo', p.titulo, 'partidas', p.partidas, 'iva_pct', p.iva_pct, 'plazo', p.plazo,
    'pagos', p.pagos, 'notas', p.notas, 'validez_dias', p.validez_dias, 'estado', p.estado, 'aceptado_at', p.aceptado_at)
  from public.presupuestos p where p.token = p_token and p.estado in ('enviado','aceptado')
$$;
grant execute on function public.presupuesto_publico(uuid) to anon, authenticated;

create or replace function public.aceptar_presupuesto(p_token uuid, p_nombre text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare p public.presupuestos;
begin
  if length(trim(coalesce(p_nombre,''))) < 2 then raise exception 'FALTA_NOMBRE'; end if;
  update public.presupuestos set estado = 'aceptado', aceptado_at = now(), aceptado_nombre = trim(p_nombre)
   where token = p_token and estado = 'enviado' returning * into p;
  if p.id is null then return false; end if;
  if p.oportunidad_id is not null then
    update public.oportunidades set estado = 'aceptado', importe_presupuesto = public.presupuesto_base(p) where id = p.oportunidad_id;
  end if;
  insert into public.avisos (area, titulo, texto, url)
  values ('clientes', '¡Presupuesto aceptado! ' || p.cliente, p.numero || ' · ' || p.titulo, '/app/#pr/' || p.id);
  return true;
end $$;
grant execute on function public.aceptar_presupuesto(uuid, text) to anon, authenticated;

-- ---------- Crear l'obra a partir d'un pressupost acceptat (amb el calendari de cobraments)
create or replace function public.crear_obra_desde_presupuesto(p_id bigint)
returns bigint language plpgsql security invoker set search_path = public as $$
declare p public.presupuestos; o public.oportunidades; v_obra bigint; base numeric; total numeric; x jsonb;
begin
  if not public.es_miembro() then raise exception 'NO_AUTORIZADO'; end if;
  select * into p from public.presupuestos where id = p_id;
  if p.id is null then raise exception 'NO_EXISTE'; end if;
  if p.obra_id is not null then return p.obra_id; end if;
  select * into o from public.oportunidades where id = p.oportunidad_id;
  base := public.presupuesto_base(p); total := round(base * (1 + p.iva_pct / 100), 2);
  insert into public.obras (oportunidad_id, presupuesto_id, titulo, cliente, telefono, direccion, municipio, descripcion, importe, iva_pct, responsable, entrega)
  values (p.oportunidad_id, p.id, p.titulo, p.cliente, p.telefono, p.direccion, p.municipio,
          (select string_agg(y->>'concepto', ' · ') from jsonb_array_elements(p.partidas) y), base, p.iva_pct, coalesce(o.responsable, public.yo()),
          '[{"t":"Repasar acabados con el cliente","ok":false},{"t":"Obra limpia y escombros retirados","ok":false},{"t":"Fotos del después","ok":false},{"t":"Cobro final","ok":false},{"t":"Pedir reseña en Google","ok":false}]')
  returning id into v_obra;
  update public.presupuestos set obra_id = v_obra, estado = 'aceptado', aceptado_at = coalesce(aceptado_at, now()) where id = p.id;
  if p.oportunidad_id is not null then update public.oportunidades set estado = 'en_obra' where id = p.oportunidad_id; end if;
  for x in select * from jsonb_array_elements(p.pagos) loop
    insert into public.cobros (obra_id, concepto, importe, vence)
    values (v_obra, x->>'concepto', round(total * (x->>'pct')::numeric / 100, 2),
            case when (x->>'concepto') ilike '%acept%' or (x->>'concepto') ilike '%señal%' or (x->>'concepto') ilike '%senyal%' then current_date end);
  end loop;
  return v_obra;
end $$;
grant execute on function public.crear_obra_desde_presupuesto(bigint) to authenticated;

do $$ begin alter publication supabase_realtime add table public.obras; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.presupuestos; exception when duplicate_object then null; end $$;
