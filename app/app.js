import { createClient } from '/app/supabase.js';

const SUPA_URL = 'https://oiarpwugrfaytlpmucvm.supabase.co';
const SUPA_KEY = 'sb_publishable_rHZrf7lNnRAfuAawz5NWjg_dv3d8Mvv'; // clau pública (es pot compartir)
const sb = createClient(SUPA_URL, SUPA_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

const AREAS = {
  inicio: { nom: 'Inicio' },
  marketing: { nom: 'Marketing' },
  clientes: { nom: 'Clientes' },
  operaciones: { nom: 'Obras' },
  administracion: { nom: 'Admin' },
};
const NOM_AREA = { marketing: 'Marketing', clientes: 'Clientes', operaciones: 'Obras', administracion: 'Administración', general: 'General' };
const NOM_TIPO = { blog: 'Artículo del blog', post: 'Instagram y Facebook', reel: 'Vídeo', carrusel: 'Carrusel (Instagram y Facebook)', historia: 'Historia' };
const NOM_ESTADO = { pendiente: 'Pendiente', cambios: 'Cambios pedidos', aprobada: 'Aprobada', ejecutando: 'Publicando…', publicada: 'Publicada', rechazada: 'Descartada', error: 'Error' };
const PROXIMAMENTE = {
  clientes: ['Recordatorios para no dejar a nadie sin respuesta.'],
  operaciones: ['Las obras en curso, con fechas de inicio y de entrega.', 'Fotos y vídeos de cada obra (antes y después), que luego usa el agente para las redes.', 'Qué toca hacer cada día y quién va.'],
  administracion: ['Presupuestos enviados y aceptados.', 'Facturas emitidas y cobradas, y gastos de material.', 'Avisos de impuestos y plazos.'],
};

const S = { email: null, nombre: null, propuestas: [], avisos: [], filtroMk: 'pendientes', cargado: false,
  contactos: [], miembros: [], eventos: {}, cf: { estado: '', tipo: '', muni: '', q: '' },
  ops: [], opev: {}, of: '', cvista: 'op' };
const EST_CT = { por_contactar: 'Por contactar', contactado: 'Contactado', visitado: 'Visitado', interesado: 'Interesado', colaboracion: 'Colaboramos', descartado: 'Descartado' };
const TIPO_CT = { administrador: 'Administración de fincas', inmobiliaria: 'Inmobiliaria', arquitecto: 'Arquitecto', interiorista: 'Interiorista', materiales: 'Tienda de materiales', aseguradora: 'Aseguradora', inversor: 'Inversor', profesional: 'Profesional de oficio', otro: 'Otro' };
const CANAL = { llamada: 'Llamada', visita: 'Visita', email: 'Email', whatsapp: 'WhatsApp', otro: 'Otro' };
const hoyISO = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const digitos = (t) => String(t || '').replace(/\D/g, '');
const diaCorto = (d) => new Date(d + 'T12:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
const $root = document.getElementById('root');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fecha = (iso) => {
  const d = new Date(iso), hoy = new Date();
  const h = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === hoy.toDateString()) return 'hoy, ' + h;
  const ayer = new Date(hoy); ayer.setDate(hoy.getDate() - 1);
  if (d.toDateString() === ayer.toDateString()) return 'ayer, ' + h;
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) + ', ' + h;
};
const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const instalada = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function toast(t) {
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = t; el.setAttribute('role', 'status');
  document.body.appendChild(el); setTimeout(() => el.remove(), 2600);
}

// ---------------------------------------------------------------- acceso
function pintarLogin(msg = '', modo = 'entrar') {
  const crear = modo === 'crear';
  $root.innerHTML = `<div class="login">
    <svg aria-hidden="true"><use href="#logo"/></svg>
    <h1>Mans a l'Obra</h1>
    <p class="muted">${crear ? 'Primera vez: elige una contraseña para tu correo. Te llegará un email para confirmarlo.' : 'La app del equipo. Entra con tu correo y tu contraseña.'}</p>
    <form id="f-login">
      <label for="mail" class="muted">Correo</label>
      <input id="mail" type="email" autocomplete="email" required placeholder="tu@correo.com" value="${esc(localStorage.getItem('mao-mail') || '')}">
      <label for="pw" class="muted">Contraseña${crear ? ' (mínimo 8 caracteres)' : ''}</label>
      <input id="pw" type="password" autocomplete="${crear ? 'new-password' : 'current-password'}" required minlength="${crear ? 8 : 1}">
      <button class="btn terra full" type="submit">${crear ? 'Crear mi acceso' : 'Entrar'}</button>
      <button class="btn line full" type="button" id="cambio">${crear ? 'Ya tengo contraseña' : 'Primera vez: crear contraseña'}</button>
      ${crear ? '' : '<button class="btn line full" type="button" id="olvido" style="box-shadow:none">He olvidado la contraseña</button>'}
      <p class="err" id="err">${esc(msg)}</p>
    </form></div>`;
  const err = (t) => { document.getElementById('err').textContent = t; };
  document.getElementById('cambio').onclick = () => pintarLogin('', crear ? 'entrar' : 'crear');
  const ol = document.getElementById('olvido');
  if (ol) ol.onclick = async () => {
    const email = document.getElementById('mail').value.trim().toLowerCase();
    if (!email) return err('Escribe primero tu correo.');
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/app/#nueva-clave' });
    err(error ? 'No se ha podido enviar: ' + error.message : 'Te hemos enviado un correo para cambiar la contraseña. Ábrelo en este mismo móvil.');
  };
  document.getElementById('f-login').onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('mail').value.trim().toLowerCase();
    const password = document.getElementById('pw').value;
    localStorage.setItem('mao-mail', email);
    const b = e.target.querySelector('button[type=submit]'); b.disabled = true;
    if (crear) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + '/app/' } });
      b.disabled = false;
      if (error) return err('No se ha podido crear: ' + error.message);
      if (data.session) return arrancar();
      return pintarLogin('Listo. Abre el correo que te hemos enviado, pulsa el enlace para confirmarlo y vuelve aquí para entrar.', 'entrar');
    }
    const { error } = await sb.auth.signInWithPassword({ email, password });
    b.disabled = false;
    if (error) {
      const m = /confirm/i.test(error.message) ? 'Aún no has confirmado tu correo: busca el email de confirmación y pulsa el enlace.' : 'Correo o contraseña incorrectos.';
      return err(m);
    }
    arrancar();
  };
}

function pintarNuevaClave() {
  $root.innerHTML = `<div class="login">
    <svg aria-hidden="true"><use href="#logo"/></svg>
    <h1>Nueva contraseña</h1>
    <form id="f-nc"><label for="pw" class="muted">Contraseña nueva (mínimo 8 caracteres)</label>
      <input id="pw" type="password" autocomplete="new-password" required minlength="8">
      <button class="btn terra full" type="submit">Guardar</button><p class="err" id="err"></p></form></div>`;
  document.getElementById('f-nc').onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: document.getElementById('pw').value });
    if (error) { document.getElementById('err').textContent = error.message; return; }
    location.hash = 'inicio'; arrancar();
  };
}
sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') pintarNuevaClave(); });

// ---------------------------------------------------------------- dades
async function cargar() {
  const [p, a, c, m, o] = await Promise.all([
    sb.from('propuestas').select('*').order('created_at', { ascending: false }).limit(150),
    sb.from('avisos').select('*').order('created_at', { ascending: false }).limit(40),
    sb.from('contactos').select('*').order('nombre').limit(3000),
    sb.from('miembros').select('nombre,email').eq('activo', true),
    sb.from('oportunidades').select('*').order('created_at', { ascending: false }).limit(2000),
  ]);
  if (!o.error) S.ops = o.data;
  if (!p.error) S.propuestas = p.data;
  if (!a.error) S.avisos = a.data;
  if (!c.error) S.contactos = c.data;
  if (!m.error) S.miembros = m.data.filter((x) => x.nombre !== "Mans a l'Obra");
  S.cargado = true;
}

let canal;
function tiempoReal() {
  if (canal) return;
  canal = sb.channel('cambios')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'propuestas' }, async () => { await cargar(); pintar(); })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'avisos' }, async () => { await cargar(); pintar(); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'contactos' }, async () => { if (editando()) return; await cargar(); pintar(); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'oportunidades' }, async () => { if (editando()) return; await cargar(); pintar(); })
    .subscribe();
}

const editando = () => { const a = document.activeElement; return a && ['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName) && a.id !== 'q'; };
const paraHoy = () => S.contactos.filter((c) => c.proximo_fecha && c.proximo_fecha <= hoyISO() && c.estado !== 'descartado')
  .sort((a, b) => a.proximo_fecha.localeCompare(b.proximo_fecha));
const opsHoy = () => S.ops.filter((o) => o.estado === 'nuevo' || (o.proximo_fecha && o.proximo_fecha <= hoyISO() && !['terminado', 'perdido'].includes(o.estado)));
const pendientes = (area) => S.propuestas.filter((p) => p.estado === 'pendiente' && (!area || p.area === area));

// ---------------------------------------------------------------- vistes
function tarjeta(p, { completa = false } = {}) {
  const links = (p.enlaces || []).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.texto || 'Abrir')} ↗</a>`).join('');
  const decidible = p.estado === 'pendiente';
  const coment = p.comentario ? `<div class="comentario"><b>${esc(p.decidido_por || '')}:</b> ${esc(p.comentario)}</div>` : '';
  const res = p.resultado && ['publicada', 'error'].includes(p.estado) ? `<div class="comentario">${esc(p.resultado)}</div>` : '';
  const imgs = (p.contenido && p.contenido.imagenes) || [];
  const galeria = imgs.length ? `<div class="galeria">${imgs.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Imagen ${i + 1} de ${imgs.length}" loading="lazy"></a>`).join('')}</div>` : '';
  const texto = p.contenido && p.contenido.texto ? (completa || imgs.length
    ? `<details class="comentario" ${completa ? 'open' : ''}><summary><b>Texto de la publicación</b></summary><div style="white-space:pre-wrap;margin-top:6px">${esc(p.contenido.texto)}</div></details>` : '') : '';
  const extra = galeria + texto;
  return `<article class="card" id="c-${p.id}">
    <div class="meta"><span class="tag ${esc(p.estado)}">${esc(NOM_ESTADO[p.estado] || p.estado)}</span>
      <span>${esc(NOM_TIPO[p.tipo] || p.tipo)}</span><span>· ${esc(fecha(p.created_at))}</span></div>
    <h4><a href="#p/${p.id}" style="color:inherit;text-decoration:none">${esc(p.titulo)}</a></h4>
    ${p.resumen ? `<p>${esc(p.resumen)}</p>` : ''}
    ${links ? `<div class="links">${links}</div>` : ''}
    ${extra}${coment}${res}
    ${decidible ? `<div class="acciones">
      <button class="btn ok" data-d="aprobada" data-id="${p.id}">✅ Publicar</button>
      <button class="btn cambio" data-d="cambios" data-id="${p.id}">✏️ Cambios</button>
      <button class="btn no" data-d="rechazada" data-id="${p.id}">❌ Descartar</button></div>` : ''}
  </article>`;
}

function listaAvisos(lista) {
  if (!lista.length) return '<div class="vacio">Sin avisos todavía.</div>';
  return `<div class="card">${lista.map((a) => `<a class="aviso" href="${esc(a.url && a.url.startsWith('/app/') ? a.url.slice(5) || '#inicio' : a.url || '#inicio')}">
    <span class="dot ${esc(a.area)}"></span><span><b>${esc(a.titulo)}</b>${a.texto ? esc(a.texto) + '<br>' : ''}<small>${esc(NOM_AREA[a.area] || '')} · ${esc(fecha(a.created_at))}</small></span></a>`).join('')}</div>`;
}

function bannerAvisos() {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    if (esIOS && !instalada) return `<div class="banner"><p><b>Instala la app</b> para recibir avisos: toca <b>Compartir</b> y después <b>Añadir a pantalla de inicio</b>. Ábrela desde el icono.</p></div>`;
    return '';
  }
  if (Notification.permission === 'granted' && localStorage.getItem('mao-push') === '1') return '';
  if (esIOS && !instalada) return `<div class="banner"><p><b>Instala la app</b> para recibir avisos: toca <b>Compartir</b> y después <b>Añadir a pantalla de inicio</b>. Ábrela desde el icono.</p></div>`;
  return `<div class="banner"><p><b>Activa los avisos</b> para enterarte en cuanto un agente te deje algo para aprobar.</p>
    <button class="btn terra" id="b-push">Activar avisos</button></div>`;
}

function vistaInicio() {
  const pend = pendientes();
  return `${bannerAvisos()}
    <h2>Hola${S.nombre ? ', ' + esc(S.nombre) : ''}</h2>
    <h3>Necesita tu OK (${pend.length})</h3>
    ${pend.length ? pend.map((p) => tarjeta(p)).join('') : '<div class="vacio">Nada pendiente. Todo al día 👌</div>'}
    ${opsHoy().length ? `<h3>Clientes por atender (${opsHoy().length})</h3><div class="lista">${opsHoy().slice(0, 8).map(filaOp).join('')}</div>` : ''}
    ${paraHoy().length ? `<h3>Colaboradores para hoy (${paraHoy().length})</h3><div class="lista">${paraHoy().slice(0, 6).map(filaCt).join('')}</div>` : ''}
    <h3>Últimos avisos</h3>${listaAvisos(S.avisos.slice(0, 12))}`;
}

function vistaMarketing() {
  const todas = S.propuestas.filter((p) => p.area === 'marketing');
  const lista = S.filtroMk === 'pendientes' ? todas.filter((p) => ['pendiente', 'cambios', 'aprobada', 'ejecutando'].includes(p.estado)) : todas;
  return `<h2>Marketing</h2>
    <p class="muted">Blog y redes. Los agentes dejan aquí sus propuestas; solo se publica lo que apruebas.</p>
    <form id="f-encargo" class="card form"><label for="enc" style="margin-top:0">Pídele algo al agente de redes</label>
      <textarea id="enc" required placeholder="Ej.: haz un post sobre la ayuda para cambiar ventanas en Sant Cugat · cambia el texto de la tarima: en la visita te enseñamos calidades"></textarea>
      <button class="btn terra full" type="submit">Enviar al agente</button>
      <p class="muted" style="margin:8px 0 0;font-size:14px">Se pone con ello al momento: en unos minutos te llega la propuesta aquí para aprobar.</p></form>
    <div class="seg" role="group" aria-label="Filtro">
      <button data-f="pendientes" aria-pressed="${S.filtroMk === 'pendientes'}">En curso</button>
      <button data-f="todo" aria-pressed="${S.filtroMk === 'todo'}">Todo</button></div>
    ${lista.length ? lista.map((p) => tarjeta(p)).join('') : '<div class="vacio">No hay propuestas en curso. Los agentes del blog y de redes proponen algo cada día.</div>'}
    <h3>Avisos de marketing</h3>${listaAvisos(S.avisos.filter((a) => a.area === 'marketing').slice(0, 10))}`;
}

function vistaArea(area) {
  const props = S.propuestas.filter((p) => p.area === area);
  const av = S.avisos.filter((a) => a.area === area);
  return `<h2>${esc(NOM_AREA[area])}</h2>
    ${props.length ? props.map((p) => tarjeta(p)).join('') : ''}
    ${av.length ? `<h3>Avisos</h3>${listaAvisos(av)}` : ''}
    <div class="card prox"><p><b>Lo que irá aquí</b></p><ul>${PROXIMAMENTE[area].map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    <p class="muted" style="margin:0">Lo vamos montando por partes. Si quieres algo antes, dilo.</p></div>`;
}

function vistaPropuesta(id) {
  const p = S.propuestas.find((x) => x.id === id);
  if (!p) return S.cargado ? '<div class="vacio">Esta propuesta ya no existe.</div>' : '';
  return `<p><a href="#${p.area}">← ${esc(NOM_AREA[p.area])}</a></p>${tarjeta(p, { completa: true })}`;
}

function vistaAjustes() {
  return `<h2>Ajustes</h2>
    <div class="card"><p>Has entrado como <b>${esc(S.email)}</b>.</p>
    <div style="display:grid;gap:10px">
      <button class="btn line" id="b-push2">Activar avisos en este móvil</button>
      <button class="btn line" id="b-prueba">Enviarme un aviso de prueba</button>
      <button class="btn no" id="b-salir">Cerrar sesión</button></div></div>
    <p class="muted">Para instalarla: en iPhone, Safari → Compartir → <b>Añadir a pantalla de inicio</b>. En Android, Chrome → menú ⋮ → <b>Instalar app</b>.</p>`;
}

// ---------------------------------------------------------------- contactes comercials
function filaCt(c) {
  const prox = c.proximo_fecha ? `<small class="${c.proximo_fecha <= hoyISO() ? 'tarde' : ''}">${esc(c.proximo_paso || 'Seguimiento')} · ${esc(diaCorto(c.proximo_fecha))}</small>` : '';
  return `<a class="fila" href="#ct/${c.id}"><span><b>${esc(c.nombre)}</b><small>${esc(c.municipio || '')} · ${esc(TIPO_CT[c.tipo] || c.tipo)}${c.responsable ? ' · ' + esc(c.responsable) : ''}</small>${prox}</span>
    <span class="tag ct-${esc(c.estado)}">${esc(EST_CT[c.estado])}</span></a>`;
}

function filtrarCt() {
  const f = S.cf, q = norm(f.q), qd = digitos(f.q);
  return S.contactos.filter((c) => (!f.estado || c.estado === f.estado) && (!f.tipo || c.tipo === f.tipo) && (!f.muni || c.municipio === f.muni)
    && (!q || norm(c.nombre + ' ' + (c.personas || '')).includes(q) || (qd.length >= 3 && (c.telefonos || []).some((t) => digitos(t).includes(qd)))));
}

function listaCtHTML() {
  const l = filtrarCt();
  return `<p class="muted" style="margin:6px 0">${l.length} de ${S.contactos.length}</p>
    ${l.length ? `<div class="lista">${l.slice(0, 400).map(filaCt).join('')}</div>` : '<div class="vacio">Ningún contacto con estos filtros.</div>'}`;
}

function segClientes() {
  const n = S.ops.filter((o) => o.estado === 'nuevo').length;
  return `<div class="seg" role="group" aria-label="Vista"><button data-cv="op" aria-pressed="${S.cvista === 'op'}">Clientes${n ? ' (' + n + ' nuevos)' : ''}</button><button data-cv="ct" aria-pressed="${S.cvista === 'ct'}">Colaboradores</button></div>`;
}

function vistaClientes() {
  if (S.cvista === 'op') return `<h2>Clientes</h2>${segClientes()}<p class="muted">Gente que quiere hacer una obra: de la primera llamada a la obra terminada.</p>${vistaOps()}`;
  const f = S.cf;
  const cuenta = (e) => S.contactos.filter((c) => (!f.tipo || c.tipo === f.tipo) && (!e || c.estado === e)).length;
  const munis = [...new Set(S.contactos.map((c) => c.municipio).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const tipos = [...new Set(S.contactos.map((c) => c.tipo))];
  const hoy = paraHoy();
  return `<h2>Clientes</h2>${segClientes()}
    <p class="muted">Administraciones de fincas, inmobiliarias y otros colaboradores. Apunta cada llamada o visita, qué han dicho y cuándo volver.</p>
    ${hoy.length ? `<h3>Para hoy (${hoy.length})</h3><div class="lista">${hoy.map(filaCt).join('')}</div><h3>Todos</h3>` : ''}
    <div class="chips" role="group" aria-label="Estado">
      <button data-est="" aria-pressed="${!f.estado}">Todos ${cuenta('')}</button>
      ${Object.keys(EST_CT).map((e) => `<button data-est="${e}" aria-pressed="${f.estado === e}">${EST_CT[e]} ${cuenta(e)}</button>`).join('')}</div>
    <div class="filtros">
      <input type="search" id="q" placeholder="Buscar nombre o teléfono" value="${esc(f.q)}" autocomplete="off">
      <select id="f-tipo" aria-label="Tipo"><option value="">Todos los tipos</option>${tipos.map((t) => `<option value="${t}" ${f.tipo === t ? 'selected' : ''}>${esc(TIPO_CT[t] || t)}</option>`).join('')}</select>
      <select id="f-muni" aria-label="Municipio"><option value="">Todos los municipios</option>${munis.map((m) => `<option ${f.muni === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div>
    <div id="lista-ct">${listaCtHTML()}</div>
    <a class="btn line full" href="#ct/nuevo" style="margin-top:14px">+ Añadir contacto</a>
    <div class="card prox" style="margin-top:22px"><p><b>Lo que irá aquí</b></p><ul>${PROXIMAMENTE.clientes.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
}

function opcionesEstado(actual) {
  return Object.keys(EST_CT).map((e) => `<option value="${e}" ${e === actual ? 'selected' : ''}>${EST_CT[e]}</option>`).join('');
}

function vistaContacto(id) {
  const c = S.contactos.find((x) => x.id === id);
  if (!c) return S.cargado ? '<p><a href="#clientes">← Clientes</a></p><div class="vacio">Este contacto ya no existe.</div>' : '';
  if (!S.eventos[id]) cargarEventos(id);
  const ev = S.eventos[id] || [];
  const tels = (c.telefonos || []).map((t) => `<a href="tel:${digitos(t)}">📞 ${esc(t)}</a>`).join('');
  const mail = c.email ? `<a href="mailto:${esc(c.email)}">✉️ ${esc(c.email)}</a>` : '';
  const mapa = c.direccion ? `<a href="https://maps.google.com/?q=${encodeURIComponent(c.direccion + ', ' + (c.municipio || ''))}" target="_blank" rel="noopener">📍 Cómo llegar</a>` : '';
  const sig = { por_contactar: 'contactado', contactado: 'contactado', visitado: 'visitado', interesado: 'interesado', colaboracion: 'colaboracion', descartado: 'descartado' }[c.estado];
  return `<p><a href="#clientes">← Clientes</a></p>
  <article class="card">
    <div class="meta"><span class="tag ct-${esc(c.estado)}">${esc(EST_CT[c.estado])}</span><span>${esc(TIPO_CT[c.tipo] || c.tipo)}</span><span>· ${esc(c.municipio || '')}</span></div>
    <h4>${esc(c.nombre)}</h4>
    ${c.personas ? `<p class="muted">${esc(c.personas)}</p>` : ''}
    ${c.direccion ? `<p>${esc(c.direccion)}</p>` : ''}
    ${tels || mail || mapa ? `<div class="links">${tels}${mail}${mapa}</div>` : ''}
    ${c.notas ? `<div class="comentario">${esc(c.notas)}</div>` : ''}
    ${c.condiciones ? `<div class="comentario"><b>Condiciones de la colaboración:</b><br><span style="white-space:pre-wrap">${esc(c.condiciones)}</span></div>` : ''}
    ${c.proximo_fecha || c.proximo_paso ? `<div class="comentario"><b>Próximo paso:</b> ${esc(c.proximo_paso || 'Seguimiento')}${c.proximo_fecha ? ' · ' + esc(diaCorto(c.proximo_fecha)) : ''}</div>` : ''}
    <p class="muted" style="margin:10px 0 0;font-size:14px">Lo lleva: <b>${esc(c.responsable || 'nadie todavía')}</b>${c.ultimo_contacto ? ' · último contacto ' + esc(fecha(c.ultimo_contacto)) : ''}</p>
  </article>
  <h3>Apuntar un contacto</h3>
  <form id="f-ev" class="card form" data-id="${c.id}">
    <div class="seg" role="radiogroup" aria-label="Cómo">${['llamada', 'visita', 'whatsapp', 'email'].map((k, i) => `<label><input type="radio" name="canal" value="${k}" ${i === 0 ? 'checked' : ''}><span>${CANAL[k]}</span></label>`).join('')}</div>
    <label for="ev-res">Qué ha pasado</label>
    <textarea id="ev-res" required placeholder="Ej.: he hablado con la secretaria, que le pase el dossier por email. Llamar el jueves."></textarea>
    <label for="ev-est">Estado</label>
    <select id="ev-est">${opcionesEstado(sig)}</select>
    <div id="ev-cond" ${sig === 'colaboracion' ? '' : 'hidden'}>
      <label for="ev-condt">Condiciones de la colaboración</label>
      <textarea id="ev-condt" placeholder="Comisión o descuento, qué tipo de obras nos pasan, cómo nos envían los clientes, plazos de pago…">${esc(c.condiciones || '')}</textarea></div>
    <label for="ev-paso">Próximo paso (opcional)</label>
    <div class="dos"><input type="text" id="ev-paso" placeholder="Volver a llamar, llevar tarjetas…"><input type="date" id="ev-fecha" aria-label="Fecha del próximo paso"></div>
    <button class="btn terra full" type="submit">Guardar</button>
  </form>
  <h3>Historial</h3>
  ${ev.length ? `<div class="card">${ev.map((e) => `<div class="aviso"><span class="dot clientes"></span><span><b>${esc(CANAL[e.canal] || e.canal)}${e.estado ? ' · ' + esc(EST_CT[e.estado] || e.estado) : ''}</b>${esc(e.resultado)}<br><small>${esc(e.autor || '')} · ${esc(fecha(e.created_at))}</small></span></div>`).join('')}</div>` : `<div class="vacio">${S.eventos[id] ? 'Todavía no habéis contactado.' : 'Cargando…'}</div>`}
  <details class="card" style="margin-top:16px"><summary><b>Editar datos</b></summary>${formCt(c)}</details>`;
}

function formCt(c = {}) {
  const resp = S.miembros.map((m) => `<option ${c.responsable === m.nombre ? 'selected' : ''}>${esc(m.nombre)}</option>`).join('');
  return `<form id="f-ct" class="form" data-id="${c.id || ''}">
    <label for="ct-tipo">Tipo</label><select id="ct-tipo">${Object.keys(TIPO_CT).map((t) => `<option value="${t}" ${(c.tipo || 'inmobiliaria') === t ? 'selected' : ''}>${TIPO_CT[t]}</option>`).join('')}</select>
    <label for="ct-nombre">Nombre</label><input type="text" id="ct-nombre" required value="${esc(c.nombre || '')}">
    <label for="ct-pers">Persona de contacto</label><input type="text" id="ct-pers" value="${esc(c.personas || '')}">
    <label for="ct-tel">Teléfonos (separados por comas)</label><input type="text" id="ct-tel" inputmode="tel" value="${esc((c.telefonos || []).join(', '))}">
    <label for="ct-mail">Email</label><input type="email" id="ct-mail" value="${esc(c.email || '')}">
    <label for="ct-dir">Dirección</label><input type="text" id="ct-dir" value="${esc(c.direccion || '')}">
    <label for="ct-muni">Municipio</label><input type="text" id="ct-muni" value="${esc(c.municipio || '')}">
    <label for="ct-resp">Lo lleva</label><select id="ct-resp"><option value="">Nadie todavía</option>${resp}</select>
    <label for="ct-notas">Notas</label><textarea id="ct-notas">${esc(c.notas || '')}</textarea>
    <button class="btn terra full" type="submit">${c.id ? 'Guardar cambios' : 'Añadir contacto'}</button></form>`;
}

function vistaNuevoCt() {
  return `<p><a href="#clientes">← Clientes</a></p><h2>Nuevo contacto</h2>
    <p class="muted">Inmobiliarias, administraciones, arquitectos, tiendas de materiales, inversores… Si ya existe con el mismo teléfono te avisamos.</p>
    <div class="card">${formCt()}</div>`;
}

async function cargarEventos(id) {
  const { data, error } = await sb.from('contacto_eventos').select('*').eq('contacto_id', id).order('created_at', { ascending: false });
  S.eventos[id] = error ? [] : data;
  if (ruta() === 'ct/' + id && !editando()) pintar();
}

async function encargar(form) {
  const t = form.querySelector('#enc').value.trim(); if (!t) return;
  const b = form.querySelector('button'); b.disabled = true;
  const { error } = await sb.from('encargos').insert({ texto: t });
  b.disabled = false;
  if (error) return toast('No se ha podido enviar: ' + error.message);
  form.reset(); toast('Enviado: en unos minutos tendrás la propuesta aquí');
}

async function guardarEvento(form) {
  const id = Number(form.dataset.id);
  const est = form.querySelector('#ev-est').value;
  const cond = form.querySelector('#ev-condt').value.trim();
  const b = form.querySelector('button[type=submit]'); b.disabled = true;
  const { error } = await sb.rpc('registrar_contacto', {
    p_id: id, p_canal: form.querySelector('input[name=canal]:checked').value, p_resultado: form.querySelector('#ev-res').value.trim(),
    p_estado: est, p_proximo_paso: form.querySelector('#ev-paso').value.trim() || null, p_proximo_fecha: form.querySelector('#ev-fecha').value || null,
    p_condiciones: est === 'colaboracion' && cond ? cond : null,
  });
  b.disabled = false;
  if (error) return toast('Error: ' + error.message);
  delete S.eventos[id];
  toast('Apuntado');
  await cargar(); pintar(); scrollTo(0, 0);
}

async function guardarCt(form) {
  const id = form.dataset.id ? Number(form.dataset.id) : null;
  const v = (k) => form.querySelector('#' + k).value.trim();
  const tels = v('ct-tel').split(/[,;/]+/).map((t) => t.trim()).filter(Boolean);
  const fila = { tipo: v('ct-tipo'), nombre: v('ct-nombre'), personas: v('ct-pers') || null, telefonos: tels, email: v('ct-mail') || null,
    direccion: v('ct-dir') || null, municipio: v('ct-muni') || null, responsable: v('ct-resp') || null, notas: v('ct-notas') || null };
  const dup = S.contactos.find((c) => c.id !== id && (norm(c.nombre) === norm(fila.nombre)
    || (c.telefonos || []).some((t) => tels.some((n) => digitos(n).length >= 9 && digitos(t) === digitos(n)))));
  if (dup) { toast('Ya existe: ' + dup.nombre); location.hash = 'ct/' + dup.id; return; }
  const b = form.querySelector('button[type=submit]'); b.disabled = true;
  const r = id ? await sb.from('contactos').update(fila).eq('id', id).select().single() : await sb.from('contactos').insert(fila).select().single();
  b.disabled = false;
  if (r.error) return toast('Error: ' + r.error.message);
  toast(id ? 'Guardado' : 'Contacto añadido');
  await cargar(); location.hash = 'ct/' + r.data.id; pintar();
}

// ---------------------------------------------------------------- clients (oportunitats)
const EST_OP = { nuevo: 'Nuevo', contactado: 'Contactado', visita: 'Visita', presupuesto: 'Presupuesto enviado', aceptado: 'Aceptado', en_obra: 'En obra', terminado: 'Terminado', perdido: 'Perdido' };
const ORIGEN = { web: 'Calculadora web', whatsapp: 'WhatsApp', telefono: 'Teléfono', recomendacion: 'Recomendación', colaborador: 'Colaborador', redes: 'Redes', otro: 'Otro' };
const eurF = (n) => n == null ? '' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €';
const waLink = (t) => { const d = digitos(t); return d ? 'https://wa.me/' + (d.length === 9 ? '34' + d : d) : ''; };
const fechaHora = (iso) => new Date(iso).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function filaOp(o) {
  const prox = o.estado === 'visita' && o.visita_fecha ? `<small>Visita: ${esc(fechaHora(o.visita_fecha))}</small>`
    : o.proximo_fecha ? `<small class="${o.proximo_fecha <= hoyISO() ? 'tarde' : ''}">${esc(o.proximo_paso || 'Seguimiento')} · ${esc(diaCorto(o.proximo_fecha))}</small>` : '';
  const precio = o.importe_presupuesto ? eurF(o.importe_presupuesto) : o.precio_min ? `${eurF(o.precio_min)}–${eurF(o.precio_max)}` : '';
  return `<a class="fila" href="#op/${o.id}"><span><b>${esc(o.nombre)}</b><small>${esc([o.servicio, o.municipio, precio].filter(Boolean).join(' · '))}</small>${prox}</span>
    <span class="tag op-${esc(o.estado)}">${esc(EST_OP[o.estado])}</span></a>`;
}

function vistaOps() {
  const f = S.of, abiertas = (o) => !['terminado', 'perdido'].includes(o.estado);
  const cuenta = (e) => S.ops.filter((o) => (e ? o.estado === e : abiertas(o))).length;
  const lista = S.ops.filter((o) => (f ? o.estado === f : abiertas(o)));
  const nuevos = S.ops.filter((o) => o.estado === 'nuevo').length;
  return `${nuevos ? `<div class="banner"><p><b>${nuevos} cliente${nuevos > 1 ? 's' : ''} nuevo${nuevos > 1 ? 's' : ''}</b> esperando que les llaméis.</p></div>` : ''}
    <div class="chips" role="group" aria-label="Estado">
      <button data-of="" aria-pressed="${!f}">En marcha ${cuenta('')}</button>
      ${Object.keys(EST_OP).map((e) => `<button data-of="${e}" aria-pressed="${f === e}">${EST_OP[e]} ${cuenta(e)}</button>`).join('')}</div>
    ${lista.length ? `<div class="lista">${lista.map(filaOp).join('')}</div>` : '<div class="vacio">Aún no hay clientes aquí. Cuando alguien pida que le llaméis desde la calculadora de la web, aparecerá solo.</div>'}
    <a class="btn line full" href="#op/nuevo" style="margin-top:14px">+ Añadir cliente</a>`;
}

function vistaOp(id) {
  const o = S.ops.find((x) => x.id === id);
  if (!o) return S.cargado ? '<p><a href="#clientes">← Clientes</a></p><div class="vacio">Este cliente ya no existe.</div>' : '';
  if (!S.opev[id]) cargarOpEv(id);
  const ev = S.opev[id] || [];
  const det = (o.resumen || '').split(' · ').filter(Boolean);
  const sig = { nuevo: 'contactado', contactado: 'visita', visita: 'presupuesto', presupuesto: 'aceptado', aceptado: 'en_obra', en_obra: 'terminado', terminado: 'terminado', perdido: 'perdido' }[o.estado];
  return `<p><a href="#clientes">← Clientes</a></p>
  <article class="card">
    <div class="meta"><span class="tag op-${esc(o.estado)}">${esc(EST_OP[o.estado])}</span><span>${esc(ORIGEN[o.origen] || o.origen)}</span><span>· ${esc(fecha(o.created_at))}</span></div>
    <h4>${esc(o.nombre)}</h4>
    <p class="muted">${esc([o.servicio, o.municipio, o.cuando].filter(Boolean).join(' · '))}</p>
    <div class="links">${o.telefono ? `<a href="tel:${digitos(o.telefono)}">📞 Llamar</a><a href="${waLink(o.telefono)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ''}${o.email ? `<a href="mailto:${esc(o.email)}">✉️ Email</a>` : ''}${o.direccion ? `<a href="https://maps.google.com/?q=${encodeURIComponent(o.direccion + ', ' + (o.municipio || ''))}" target="_blank" rel="noopener">📍 Cómo llegar</a>` : ''}</div>
    ${o.telefono ? `<p style="margin:8px 0 0"><b>${esc(o.telefono)}</b>${o.email ? ' · ' + esc(o.email) : ''}</p>` : ''}
    ${o.precio_min ? `<div class="comentario"><b>Calculadora:</b> ${eurF(o.precio_min)} – ${eurF(o.precio_max)} (sin IVA)${det.length ? '<br>' + esc(det.join(' · ')) : ''}</div>` : ''}
    ${o.mensaje ? `<div class="comentario">${esc(o.mensaje)}</div>` : ''}
    ${o.visita_fecha ? `<div class="comentario"><b>Visita:</b> ${esc(fechaHora(o.visita_fecha))}</div>` : ''}
    ${o.importe_presupuesto ? `<div class="comentario"><b>Presupuesto enviado:</b> ${eurF(o.importe_presupuesto)} (sin IVA)</div>` : ''}
    ${o.proximo_fecha || o.proximo_paso ? `<div class="comentario"><b>Próximo paso:</b> ${esc(o.proximo_paso || 'Seguimiento')}${o.proximo_fecha ? ' · ' + esc(diaCorto(o.proximo_fecha)) : ''}</div>` : ''}
    ${o.estado === 'perdido' && o.motivo_perdida ? `<div class="comentario"><b>Por qué se perdió:</b> ${esc(o.motivo_perdida)}</div>` : ''}
    ${o.notas ? `<div class="comentario">${esc(o.notas)}</div>` : ''}
    <p class="muted" style="margin:10px 0 0;font-size:14px">Lo lleva: <b>${esc(o.responsable || 'nadie todavía')}</b></p>
  </article>
  <h3>Apuntar</h3>
  <form id="f-opev" class="card form" data-id="${o.id}">
    <div class="seg" role="radiogroup" aria-label="Cómo">${['llamada', 'whatsapp', 'visita', 'nota'].map((k, i) => `<label><input type="radio" name="canal" value="${k}" ${i === 0 ? 'checked' : ''}><span>${{ llamada: 'Llamada', whatsapp: 'WhatsApp', visita: 'Visita', nota: 'Nota' }[k]}</span></label>`).join('')}</div>
    <label for="op-txt">Qué ha pasado</label>
    <textarea id="op-txt" required placeholder="Ej.: quiere hacerlo en febrero, quedamos el jueves a las 10 para verlo."></textarea>
    <label for="op-est">Estado</label>
    <select id="op-est">${Object.keys(EST_OP).map((e) => `<option value="${e}" ${e === sig ? 'selected' : ''}>${EST_OP[e]}</option>`).join('')}</select>
    <div id="op-vis" ${sig === 'visita' ? '' : 'hidden'}><label for="op-visf">Día y hora de la visita</label><input type="datetime-local" id="op-visf"></div>
    <div id="op-imp" ${sig === 'presupuesto' ? '' : 'hidden'}><label for="op-impn">Importe del presupuesto (sin IVA)</label><input type="number" id="op-impn" inputmode="decimal" min="0" step="10"></div>
    <div id="op-per" hidden><label for="op-pert">¿Por qué se ha perdido?</label><input type="text" id="op-pert" placeholder="Precio, plazo, no contesta, lo hace otro…"></div>
    <label for="op-paso">Próximo paso (opcional)</label>
    <div class="dos"><input type="text" id="op-paso" placeholder="Llamar, enviar presupuesto…"><input type="date" id="op-fecha" aria-label="Fecha del próximo paso"></div>
    <button class="btn terra full" type="submit">Guardar</button>
  </form>
  <h3>Historial</h3>
  ${ev.length ? `<div class="card">${ev.map((e) => `<div class="aviso"><span class="dot clientes"></span><span><b>${esc({ llamada: 'Llamada', whatsapp: 'WhatsApp', visita: 'Visita', email: 'Email', nota: 'Nota' }[e.canal] || e.canal)}${e.estado ? ' · ' + esc(EST_OP[e.estado] || e.estado) : ''}</b>${esc(e.texto)}<br><small>${esc(e.autor || '')} · ${esc(fecha(e.created_at))}</small></span></div>`).join('')}</div>` : `<div class="vacio">${S.opev[id] ? 'Todavía no hay nada apuntado.' : 'Cargando…'}</div>`}
  <details class="card" style="margin-top:16px"><summary><b>Editar datos</b></summary>${formOp(o)}</details>`;
}

function formOp(o = {}) {
  const resp = S.miembros.map((m) => `<option ${o.responsable === m.nombre ? 'selected' : ''}>${esc(m.nombre)}</option>`).join('');
  const cols = S.contactos.filter((c) => c.estado !== 'descartado').slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return `<form id="f-op" class="form" data-id="${o.id || ''}">
    <label for="op-nombre">Nombre</label><input type="text" id="op-nombre" required value="${esc(o.nombre || '')}">
    <label for="op-tel">Teléfono</label><input type="text" id="op-tel" inputmode="tel" value="${esc(o.telefono || '')}">
    <label for="op-mail">Email</label><input type="email" id="op-mail" value="${esc(o.email || '')}">
    <label for="op-serv">Qué quiere hacer</label><input type="text" id="op-serv" placeholder="Pintar, baño, cocina…" value="${esc(o.servicio || '')}">
    <label for="op-muni">Municipio</label><input type="text" id="op-muni" value="${esc(o.municipio || '')}">
    <label for="op-dir">Dirección</label><input type="text" id="op-dir" value="${esc(o.direccion || '')}">
    <label for="op-orig">Cómo nos ha conocido</label><select id="op-orig">${Object.keys(ORIGEN).map((k) => `<option value="${k}" ${(o.origen || 'whatsapp') === k ? 'selected' : ''}>${ORIGEN[k]}</option>`).join('')}</select>
    <label for="op-col">Lo ha pasado (colaborador)</label><select id="op-col"><option value="">Nadie</option>${cols.map((c) => `<option value="${c.id}" ${o.contacto_id === c.id ? 'selected' : ''}>${esc(c.nombre)} · ${esc(c.municipio || '')}</option>`).join('')}</select>
    <label for="op-resp">Lo lleva</label><select id="op-resp"><option value="">Nadie todavía</option>${resp}</select>
    <label for="op-notas">Notas</label><textarea id="op-notas">${esc(o.notas || '')}</textarea>
    <button class="btn terra full" type="submit">${o.id ? 'Guardar cambios' : 'Añadir cliente'}</button></form>`;
}

async function cargarOpEv(id) {
  const { data, error } = await sb.from('oportunidad_eventos').select('*').eq('oportunidad_id', id).order('created_at', { ascending: false });
  S.opev[id] = error ? [] : data;
  if (ruta() === 'op/' + id && !editando()) pintar();
}

async function guardarOpEv(form) {
  const id = Number(form.dataset.id), v = (k) => form.querySelector('#' + k).value.trim();
  const est = v('op-est');
  const b = form.querySelector('button[type=submit]'); b.disabled = true;
  const { error } = await sb.rpc('registrar_oportunidad', {
    p_id: id, p_canal: form.querySelector('input[name=canal]:checked').value, p_texto: v('op-txt'), p_estado: est,
    p_proximo_paso: v('op-paso') || null, p_proximo_fecha: v('op-fecha') || null,
    p_visita: est === 'visita' && v('op-visf') ? new Date(v('op-visf')).toISOString() : null,
    p_importe: est === 'presupuesto' && v('op-impn') ? Number(v('op-impn')) : null,
    p_motivo: est === 'perdido' ? v('op-pert') || null : null,
  });
  b.disabled = false;
  if (error) return toast('Error: ' + error.message);
  delete S.opev[id]; toast('Apuntado');
  await cargar(); pintar(); scrollTo(0, 0);
}

async function guardarOp(form) {
  const id = form.dataset.id ? Number(form.dataset.id) : null, v = (k) => form.querySelector('#' + k).value.trim();
  const fila = { nombre: v('op-nombre'), telefono: v('op-tel') || null, email: v('op-mail') || null, servicio: v('op-serv') || null,
    municipio: v('op-muni') || null, direccion: v('op-dir') || null, origen: v('op-orig'), contacto_id: v('op-col') ? Number(v('op-col')) : null,
    responsable: v('op-resp') || null, notas: v('op-notas') || null };
  if (!id && fila.telefono) {
    const dup = S.ops.find((o) => digitos(o.telefono) && digitos(o.telefono) === digitos(fila.telefono) && !['terminado', 'perdido'].includes(o.estado));
    if (dup) { toast('Ya existe: ' + dup.nombre); location.hash = 'op/' + dup.id; return; }
  }
  const b = form.querySelector('button[type=submit]'); b.disabled = true;
  const r = id ? await sb.from('oportunidades').update(fila).eq('id', id).select().single() : await sb.from('oportunidades').insert(fila).select().single();
  b.disabled = false;
  if (r.error) return toast('Error: ' + r.error.message);
  toast(id ? 'Guardado' : 'Cliente añadido');
  await cargar(); location.hash = 'op/' + r.data.id; pintar();
}

function ruta() { return (location.hash || '#inicio').slice(1); }

function pintar() {
  const r = ruta();
  const area = r.startsWith('p/') ? null : (r.startsWith('ct/') || r.startsWith('op/')) ? 'clientes' : r;
  let cuerpo;
  if (r.startsWith('p/')) cuerpo = vistaPropuesta(r.slice(2));
  else if (r === 'ct/nuevo') cuerpo = vistaNuevoCt();
  else if (r === 'op/nuevo') cuerpo = `<p><a href="#clientes">← Clientes</a></p><h2>Nuevo cliente</h2><p class="muted">Alguien que os ha llamado, escrito por WhatsApp o que os han recomendado.</p><div class="card">${formOp()}</div>`;
  else if (r.startsWith('op/')) cuerpo = vistaOp(Number(r.slice(3)));
  else if (r.startsWith('ct/')) cuerpo = vistaContacto(Number(r.slice(3)));
  else if (r === 'clientes') cuerpo = vistaClientes();
  else if (r === 'marketing') cuerpo = vistaMarketing();
  else if (['operaciones', 'administracion'].includes(r)) cuerpo = vistaArea(r);
  else if (r === 'ajustes') cuerpo = vistaAjustes();
  else cuerpo = vistaInicio();
  const n = (a) => { const k = pendientes(a).length + (a === 'clientes' ? S.ops.filter((o) => o.estado === 'nuevo').length : 0); return k ? `<span class="n">${k}</span>` : ''; };
  const tab = (id) => `<a href="#${id}" ${(area || 'inicio') === id ? 'aria-current="page"' : ''}><svg aria-hidden="true"><use href="#i-${id}"/></svg>${AREAS[id].nom}${id === 'inicio' ? '' : n(id)}</a>`;
  $root.innerHTML = `<header class="top"><svg aria-hidden="true"><use href="#logo"/></svg><h1>Mans a l'Obra</h1>
    <button id="b-aj" aria-label="Ajustes">Ajustes</button></header>
    <main>${cuerpo}</main>
    <nav class="tabs" aria-label="Secciones">${Object.keys(AREAS).map(tab).join('')}</nav>`;
  if ('setAppBadge' in navigator) { const k = pendientes().length; k ? navigator.setAppBadge(k).catch(() => {}) : navigator.clearAppBadge().catch(() => {}); }
}

// ---------------------------------------------------------------- accions
async function decidir(id, d) {
  let comentario = null;
  if (d === 'cambios') {
    comentario = await pedirTexto('¿Qué hay que cambiar?', 'Ej.: más corto, quita la parte de…, añade…');
    if (!comentario) return;
  }
  if (d === 'rechazada') {
    comentario = await pedirTexto('¿Por qué lo descartas? (opcional)', 'Así el agente aprende', true);
    if (comentario === null) return;
  }
  const { error } = await sb.rpc('decidir_propuesta', { p_id: id, p_decision: d, p_comentario: comentario || null });
  if (error) { toast(error.message.includes('YA_DECIDIDA') ? 'Ya estaba decidida' : 'Error: ' + error.message); }
  else toast(d === 'aprobada' ? 'Aprobada: se publica en unos minutos' : d === 'cambios' ? 'Pedido al agente: en unos minutos tendrás la versión nueva' : 'Descartada');
  await cargar(); pintar();
}

function pedirTexto(titulo, ph, opcional = false) {
  return new Promise((res) => {
    const d = document.createElement('dialog');
    d.style.cssText = 'border:0;border-radius:16px;padding:18px;width:min(92vw,480px)';
    d.innerHTML = `<form method="dialog"><h4 style="font:800 19px B;margin:0 0 10px">${esc(titulo)}</h4>
      <textarea id="t" placeholder="${esc(ph)}"></textarea>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px">
      <button class="btn line" value="no">Cancelar</button><button class="btn terra" value="si">Enviar</button></div></form>`;
    document.body.appendChild(d); d.showModal(); d.querySelector('#t').focus();
    d.addEventListener('close', () => {
      const v = d.querySelector('#t').value.trim(); d.remove();
      if (d.returnValue !== 'si') return res(null);
      if (!v && !opcional) return res(null);
      res(v);
    });
  });
}

function b64aU8(s) {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

async function activarPush() {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) { toast(esIOS ? 'Primero instala la app en la pantalla de inicio' : 'Este navegador no admite avisos'); return; }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Has bloqueado los avisos. Actívalos en los ajustes del móvil.'); return; }
    const reg = await navigator.serviceWorker.ready;
    const { publica } = await (await fetch(SUPA_URL + '/functions/v1/vapid', { headers: { apikey: SUPA_KEY } })).json();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64aU8(publica) });
    const j = sub.toJSON();
    const { error } = await sb.from('push_subs').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, email: S.email, dispositivo: navigator.userAgent.slice(0, 200) });
    if (error) throw error;
    localStorage.setItem('mao-push', '1');
    toast('Avisos activados en este móvil');
    pintar();
  } catch (e) { toast('No se han podido activar: ' + e.message); }
}

async function prueba() {
  const { data, error } = await sb.functions.invoke('notificar', { body: { prueba: true } });
  if (error) return toast('Error: ' + error.message);
  toast(data && data.enviados ? 'Enviado. Te llegará en unos segundos.' : 'No hay ningún móvil con avisos activados');
}

$root.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.d) return decidir(b.dataset.id, b.dataset.d);
  if (b.dataset.f) { S.filtroMk = b.dataset.f; return pintar(); }
  if (b.dataset.est !== undefined) { S.cf.estado = b.dataset.est; return pintar(); }
  if (b.dataset.of !== undefined) { S.of = b.dataset.of; return pintar(); }
  if (b.dataset.cv) { S.cvista = b.dataset.cv; return pintar(); }
  if (b.id === 'b-push' || b.id === 'b-push2') return activarPush();
  if (b.id === 'b-prueba') return prueba();
  if (b.id === 'b-aj') { location.hash = 'ajustes'; return; }
  if (b.id === 'b-salir') return sb.auth.signOut().then(() => { localStorage.removeItem('mao-push'); pintarLogin(); });
});
$root.addEventListener('submit', (e) => {
  if (e.target.id === 'f-encargo') { e.preventDefault(); encargar(e.target); }
  if (e.target.id === 'f-ev') { e.preventDefault(); guardarEvento(e.target); }
  if (e.target.id === 'f-ct') { e.preventDefault(); guardarCt(e.target); }
  if (e.target.id === 'f-opev') { e.preventDefault(); guardarOpEv(e.target); }
  if (e.target.id === 'f-op') { e.preventDefault(); guardarOp(e.target); }
});
$root.addEventListener('input', (e) => {
  if (e.target.id === 'q') { S.cf.q = e.target.value; const l = document.getElementById('lista-ct'); if (l) l.innerHTML = listaCtHTML(); }
});
$root.addEventListener('change', (e) => {
  if (e.target.id === 'f-tipo') { S.cf.tipo = e.target.value; pintar(); }
  if (e.target.id === 'f-muni') { S.cf.muni = e.target.value; pintar(); }
  if (e.target.id === 'ev-est') document.getElementById('ev-cond').hidden = e.target.value !== 'colaboracion';
  if (e.target.id === 'op-est') { const v = e.target.value; document.getElementById('op-vis').hidden = v !== 'visita'; document.getElementById('op-imp').hidden = v !== 'presupuesto'; document.getElementById('op-per').hidden = v !== 'perdido'; }
});
addEventListener('hashchange', () => { pintar(); scrollTo(0, 0); });
navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', (e) => {
  if (e.data && e.data.abrir) { const u = new URL(e.data.abrir); location.hash = u.hash || '#inicio'; }
});
document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'visible' && S.email) { await cargar(); pintar(); } });

// ---------------------------------------------------------------- arrencada
async function arrancar() {
  const { data } = await sb.auth.getSession();
  const ses = data.session;
  if (!ses) return pintarLogin();
  S.email = ses.user.email;
  const { data: nombre } = await sb.rpc('yo');
  if (!nombre) { await sb.auth.signOut(); return pintarLogin('Este correo no tiene acceso a la app. Pide a David que te dé de alta.'); }
  S.nombre = nombre === "Mans a l'Obra" ? '' : nombre;
  pintar();
  await cargar(); pintar(); tiempoReal();
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' }).catch(() => {});
arrancar();
