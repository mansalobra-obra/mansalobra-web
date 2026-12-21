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
const NOM_TIPO = { blog: 'Artículo del blog', post: 'Instagram y Facebook', reel: 'Reel (Instagram y Facebook)', carrusel: 'Carrusel (Instagram y Facebook)', historia: 'Historia' };
const NOM_ESTADO = { pendiente: 'Pendiente', cambios: 'Cambios pedidos', aprobada: 'Aprobada', ejecutando: 'Publicando…', programada: 'Programada', publicada: 'Publicada', rechazada: 'Descartada', error: 'Error' };
const PROXIMAMENTE = {
  clientes: ['Recordatorios para no dejar a nadie sin respuesta.'],

};

const S = { email: null, nombre: null, propuestas: [], avisos: [], filtroMk: 'pendientes', cargado: false,
  contactos: [], miembros: [], eventos: {}, cf: { estado: '', tipo: '', muni: '', q: '' },
  ops: [], opev: {}, of: '', cvista: 'op',
  obras: [], pres: [], cobros: [], gastos: [], dias: [], obx: {}, ovista: 'marcha', avista: 'pres', tareas: [], tcom: [], tvista: 'mias', gcal: null, gcalOk: false, enlaceCal: null };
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
  const [ta, tc] = await Promise.all([
    sb.from('tareas').select('*').order('created_at', { ascending: false }).limit(1000),
    sb.from('tarea_comentarios').select('*').order('created_at').limit(3000),
  ]);
  if (!ta.error) S.tareas = ta.data; if (!tc.error) S.tcom = tc.data;
  await cargarCRM();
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
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tareas' }, async () => { if (editando()) return; await cargar(); pintar(); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tarea_comentarios' }, async () => { if (editando()) return; await cargar(); pintar(); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'obras' }, async () => { if (editando()) return; await cargar(); pintar(); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'presupuestos' }, async () => { if (editando()) return; await cargar(); pintar(); })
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
  const esPost = ['post', 'carrusel', 'reel'].includes(p.tipo);
  const prog = p.estado === 'programada' ? `<div class="comentario">🕒 Se publica sola el <b>${esc(fechaLarga(p.programada_para))}</b>${p.decidido_por ? ` · la programó ${esc(p.decidido_por)}` : ''}</div>
    <div class="acciones"><button class="btn line" data-prog="${p.id}" data-cuando="${esc(p.programada_para)}">Cambiar día u hora</button><button class="btn no" data-desprog="${p.id}">Quitar programación</button></div>` : '';
  const coment = p.comentario ? `<div class="comentario"><b>${esc(p.decidido_por || '')}:</b> ${esc(p.comentario)}</div>` : '';
  const res = p.resultado && ['publicada', 'error'].includes(p.estado) ? `<div class="comentario">${esc(p.resultado)}</div>` : '';
  const imgs = (p.contenido && p.contenido.imagenes) || [];
  const vid = p.contenido && p.contenido.video;
  const auto = decidible && p.programada_para ? `<div class="comentario auto">⏰ Si no dices nada, <b>se publica sola ${esc(fechaLarga(p.programada_para))}</b>. Si pides cambios o la descartas, no se publica.</div>` : '';
  const video = vid ? `<video class="reel" controls playsinline preload="metadata" src="${esc(vid)}" ${p.contenido.portada ? `poster="${esc(p.contenido.portada)}"` : ''}></video>` : '';
  const galeria = video + (imgs.length ? `<div class="galeria">${imgs.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Imagen ${i + 1} de ${imgs.length}" loading="lazy"></a>`).join('')}</div>` : '');
  const texto = p.contenido && p.contenido.texto ? (completa || imgs.length || vid
    ? `<details class="comentario" ${completa ? 'open' : ''}><summary><b>Texto de la publicación</b></summary><div style="white-space:pre-wrap;margin-top:6px">${esc(p.contenido.texto)}</div></details>` : '') : '';
  const extra = galeria + texto;
  return `<article class="card" id="c-${p.id}">
    <div class="meta"><span class="tag ${esc(p.estado)}">${esc(NOM_ESTADO[p.estado] || p.estado)}</span>
      <span>${esc(NOM_TIPO[p.tipo] || p.tipo)}</span><span>· ${esc(fecha(p.created_at))}</span></div>
    <h4><a href="#p/${p.id}" style="color:inherit;text-decoration:none">${esc(p.titulo)}</a></h4>
    ${p.resumen ? `<p>${esc(p.resumen)}</p>` : ''}
    ${links ? `<div class="links">${links}</div>` : ''}
    ${extra}${auto}${coment}${res}${prog}
    ${decidible ? `<div class="acciones">
      <button class="btn ok" data-d="aprobada" data-id="${p.id}">✅ ${p.programada_para ? 'Publicar ya' : 'Publicar'}</button>
      ${esPost ? `<button class="btn line" data-prog="${p.id}">🕒 Programar</button>` : ''}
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
    <a class="btn line full" href="#material" style="margin:4px 0 6px">📸 Subir fotos y vídeos de obras</a>
    <h3>Necesita tu OK (${pend.length})</h3>
    ${pend.length ? pend.map((p) => tarjeta(p)).join('') : '<div class="vacio">Nada pendiente. Todo al día 👌</div>'}
    ${bloqueTareas()}
    ${S.dias.filter((x) => x.fecha === hoyISO()).length ? `<h3>Hoy en obra</h3><div class="lista">${S.dias.filter((x) => x.fecha === hoyISO()).map((x) => { const ob = S.obras.find((o) => o.id === x.obra_id); return ob ? `<a class="fila" href="#ob/${ob.id}"><span><b>${esc(ob.titulo)}</b><small>${esc((x.quien || []).join(' y '))} · ${esc(ob.direccion || ob.municipio || '')}</small></span></a>` : ''; }).join('')}</div>` : ''}
    ${S.cobros.filter((x) => !x.cobrado_at && x.vence && x.vence <= hoyISO()).length ? `<h3>Cobros por reclamar</h3><div class="lista">${S.cobros.filter((x) => !x.cobrado_at && x.vence && x.vence <= hoyISO()).map((x) => { const ob = S.obras.find((o) => o.id === x.obra_id) || {}; return `<a class="fila" href="#ob/${ob.id}"><span><b>${esc(ob.cliente || ob.titulo || '')}</b><small>${esc(x.concepto)} · ${eur2(x.importe)}</small></span></a>`; }).join('')}</div>` : ''}
    ${opsHoy().length ? `<h3>Clientes por atender (${opsHoy().length})</h3><div class="lista">${opsHoy().slice(0, 8).map(filaOp).join('')}</div>` : ''}
    ${paraHoy().length ? `<h3>Colaboradores para hoy (${paraHoy().length})</h3><div class="lista">${paraHoy().slice(0, 6).map(filaCt).join('')}</div>` : ''}
    <h3>Últimos avisos</h3>${listaAvisos(S.avisos.slice(0, 12))}`;
}

function vistaMarketing() {
  const todas = S.propuestas.filter((p) => p.area === 'marketing');
  const lista = S.filtroMk === 'pendientes' ? todas.filter((p) => ['pendiente', 'cambios', 'aprobada', 'ejecutando', 'programada'].includes(p.estado)) : todas;
  return `<h2>Marketing</h2>
    <p class="muted">Blog y redes. Los agentes dejan aquí sus propuestas; solo se publica lo que apruebas.</p>
    ${tarjetaMaterialEntrada()}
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

function vistaCalAjustes() {
  if (S.enlaceCal === null) { S.enlaceCal = ''; sb.rpc('enlace_calendario').then(({ data }) => { S.enlaceCal = data || ''; sb.rpc('hay_calendario_google').then((g) => { S.gcalOk = !!g.data; if (ruta() === 'ajustes') pintar(); }); }); }
  const url = S.enlaceCal || '';
  const webcal = url.replace(/^https:/, 'webcal:');
  return `<h3>Calendario</h3>
    <div class="card"><p style="margin-top:0"><b>Ver la agenda de la app en tu calendario</b>: visitas, días de obra, entregas y tareas. Se actualiza sola.</p>
    ${url ? `<div style="display:grid;gap:10px">
      <a class="btn line" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}" target="_blank" rel="noopener">Añadir a Google Calendar</a>
      <a class="btn line" href="${esc(webcal)}">Añadir al calendario del iPhone</a>
      <button class="btn line" id="b-cal-copiar">Copiar el enlace</button></div>
      <p class="muted" style="font-size:13px;margin:10px 0 0">Es un enlace privado: no lo compartas fuera del equipo.</p>` : '<p class="muted">Cargando…</p>'}</div>
    <div class="card" style="margin-top:12px"><p style="margin-top:0"><b>Ver el calendario de Google «Mans a l'obra» dentro de la app</b> ${S.gcalOk ? '<span class="tag ob-terminada">Conectado</span>' : ''}</p>
    <p class="muted" style="font-size:14px">En Google Calendar (en el ordenador): ⚙️ Configuración → el calendario «Mans a l'obra» → <b>Integrar el calendario</b> → copia la <b>Dirección secreta en formato iCal</b> y pégala aquí.</p>
    <form id="f-gcal" class="form"><input type="url" id="gc-u" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" value=""><button class="btn line full" type="submit">${S.gcalOk ? 'Cambiar' : 'Conectar'}</button></form></div>`;
}

function vistaAjustes() {
  return `<h2>Ajustes</h2>
    <div class="card"><p>Has entrado como <b>${esc(S.email)}</b>.</p>
    <div style="display:grid;gap:10px">
      <button class="btn line" id="b-push2">Activar avisos en este móvil</button>
      <button class="btn line" id="b-prueba">Enviarme un aviso de prueba</button>
      <button class="btn no" id="b-salir">Cerrar sesión</button></div></div>
    ${vistaCalAjustes()}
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
  ${bloqueWaCol(c)}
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

async function accion(fn, msg, recargarObra) {
  const r = await fn();
  if (r && r.error) return toast('Error: ' + r.error.message);
  if (msg) toast(msg);
  if (recargarObra) delete S.obx[recargarObra];
  await cargar(); pintar();
}
async function guardarObra(form) {
  const id = form.dataset.id ? Number(form.dataset.id) : null, v = (k) => form.querySelector('#' + k).value.trim();
  const fila = { titulo: v('ob-t'), cliente: v('ob-cl') || null, telefono: v('ob-tel') || null, direccion: v('ob-dir') || null, municipio: v('ob-mu') || null, descripcion: v('ob-de') || null, importe: v('ob-imp') ? Number(v('ob-imp')) : null, iva_pct: Number(v('ob-iva')), responsable: v('ob-resp') || null };
  if (!id) fila.entrega = [{ t: 'Repasar acabados con el cliente', ok: false }, { t: 'Obra limpia y escombros retirados', ok: false }, { t: 'Fotos del después', ok: false }, { t: 'Cobro final', ok: false }, { t: 'Pedir reseña en Google', ok: false }];
  const r = id ? await sb.from('obras').update(fila).eq('id', id).select().single() : await sb.from('obras').insert(fila).select().single();
  if (r.error) return toast('Error: ' + r.error.message);
  toast(id ? 'Guardado' : 'Obra creada'); await cargar(); location.hash = 'ob/' + r.data.id; pintar();
}
async function guardarDiario(form) {
  const id = Number(form.dataset.id), files = form.querySelector('#dia-fotos').files, txt = form.querySelector('#dia-txt').value.trim();
  if (!txt && !files.length) return toast('Escribe algo o añade fotos');
  const b = form.querySelector('button[type=submit]'); b.disabled = true; b.textContent = files.length ? 'Subiendo fotos…' : 'Guardando…';
  try {
    const fotos = files.length ? await subirFotos('obras', String(id), files) : [];
    const { error } = await sb.from('obra_diario').insert({ obra_id: id, tipo: form.querySelector('input[name=tipo]:checked').value, texto: txt || null, fotos });
    if (error) throw error;
    toast('Guardado en el diario'); delete S.obx[id]; await cargar(); pintar();
  } catch (e) { toast('Error: ' + e.message); b.disabled = false; b.textContent = 'Guardar en el diario'; }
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
const ORIGEN = { web: 'Calculadora web', whatsapp: 'WhatsApp', telefono: 'Teléfono', recomendacion: 'Recomendación', colaborador: 'Colaborador', redes: 'Redes', cronoshare: 'Cronoshare', habitissimo: 'Habitissimo', ikea: 'IKEA', otro: 'Otro' };
const PREFIERE = { whatsapp: 'WhatsApp', telefono: 'Llamada', email: 'Email' };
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
    <a class="btn terra full iabtn" href="#op/nuevo" style="margin-top:14px">+ Añadir cliente<small>Desde una captura (Cronoshare, WhatsApp…) o a mano</small></a>`;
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
    <p class="muted" style="margin:10px 0 0;font-size:14px">Lo lleva: <b>${esc(o.responsable || 'nadie todavía')}</b>${o.prefiere ? ' · prefiere <b>' + esc(PREFIERE[o.prefiere]) + '</b>' : ''}</p>
  </article>
  ${bloqueContacto(o)}
  <h3>Presupuestos</h3>
  ${S.pres.filter((p) => p.oportunidad_id === o.id).map(filaPres).join('') ? `<div class="lista">${S.pres.filter((p) => p.oportunidad_id === o.id).map(filaPres).join('')}</div>` : ''}
  <a class="btn terra full iabtn" href="#pr/ia/${o.id}">✨ Presupuesto con IA<small>Fotos + explicación hablada</small></a>
  <a class="btn line full" href="#pr/nuevo/${o.id}" style="margin-top:8px">+ Presupuesto a mano</a>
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
    <label for="op-pref">Prefiere que le contactemos por</label><select id="op-pref"><option value="">Le da igual / no lo sé</option>${Object.keys(PREFIERE).map((k) => `<option value="${k}" ${o.prefiere === k ? 'selected' : ''}>${PREFIERE[k]}</option>`).join('')}</select>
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
    responsable: v('op-resp') || null, notas: v('op-notas') || null, prefiere: v('op-pref') || null };
  if (!id && fila.telefono) {
    const dup = S.ops.find((o) => digitos(o.telefono) && digitos(o.telefono) === digitos(fila.telefono) && !['terminado', 'perdido'].includes(o.estado));
    if (dup) { toast('Ya existe: ' + dup.nombre); location.hash = 'op/' + dup.id; return; }
  }
  const b = form.querySelector('button[type=submit]'); b.disabled = true;
  const r = id ? await sb.from('oportunidades').update(fila).eq('id', id).select().single() : await sb.from('oportunidades').insert(fila).select().single();
  b.disabled = false;
  if (r.error) return toast('Error: ' + r.error.message);
  if (!id) capLimpiar();
  toast(id ? 'Guardado' : 'Cliente añadido');
  await cargar(); location.hash = 'op/' + r.data.id; pintar();
}

// ---------------------------------------------------------------- Fotos y vídeos de obras (material per a xarxes)
const ETAPAS = { antes: 'Antes', durante: 'Durante', despues: 'Después' };
const TRABAJOS = ['Reforma integral', 'Baño', 'Cocina', 'Pintura', 'Suelo', 'Pladur', 'Fontanería', 'Electricidad', 'Fachada', 'Otra'];
const PARTE = 45 * 1024 * 1024;
S.mat = { obras: null, items: {}, espacio: null, borrar: null };
S.subida = { cola: [], hecho: 0, total: 0, fallos: 0, activo: false, aviso: '' };

async function cargarMaterial() {
  const [o, m, e] = await Promise.all([
    sb.from('material_obras').select('*').order('created_at', { ascending: false }),
    sb.from('material').select('*').order('id'),
    sb.rpc('material_espacio'),
  ]);
  if (o.error) { toast('No se ha podido cargar: ' + o.error.message); S.mat.obras = []; return; }
  S.mat.obras = o.data || [];
  S.mat.items = {};
  (m.data || []).forEach((x) => (S.mat.items[x.obra_id] ||= []).push(x));
  S.mat.espacio = e.data ?? null;
  const pend = [];
  for (const x of m.data || []) { const t = miniatura(x); if (t) pend.push(t); }
  await firmar('material', pend.slice(0, 400)).catch(() => {});
  if (ruta().startsWith('material')) pintar();
}
const miniatura = (x) => x.tipo === 'foto' ? (x.ruta ? x.ruta.replace(/\.jpg$/, '_t.jpg') : null) : x.poster;
const mb = (n) => n >= 1e9 ? (n / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.round((n || 0) / 1e6) + ' MB';

function tarjetaMaterialEntrada() {
  return `<a class="card fila-material" href="#material"><span style="font-size:30px">📸</span><span><b>Fotos y vídeos de obras</b><small>Subid aquí todo lo que tengáis: el agente de redes lo usa para hacer publicaciones.</small></span></a>`;
}

function bloqueSubida() {
  const U = S.subida;
  if (!U.total) return '';
  const pct = Math.round((U.hecho / U.total) * 100);
  return `<div class="card subida" id="subida"><p style="margin:0 0 8px"><b>${U.activo ? `Subiendo ${Math.min(U.hecho + 1, U.total)} de ${U.total}…` : `Subidos ${U.hecho - U.fallos} de ${U.total}`}</b>${U.fallos ? ` · <span style="color:#B4462A">${U.fallos} con error</span>` : ''}</p>
    <div class="barra"><span style="width:${pct}%"></span></div>
    ${U.aviso ? `<p class="muted" style="margin:8px 0 0;font-size:14px">${esc(U.aviso)}</p>` : U.activo ? '<p class="muted" style="margin:8px 0 0;font-size:14px">No cierres la app hasta que termine. Puedes seguir mirando otras cosas.</p>' : ''}</div>`;
}

function vistaMaterial() {
  if (S.mat.obras === null) { S.mat.obras = undefined; cargarMaterial(); }
  const obras = S.mat.obras || [];
  return `<p><a href="#marketing">← Marketing</a></p><h2>Fotos y vídeos de obras</h2>
    <p class="muted">Una carpeta por obra: fotos de antes, durante y después, y vídeos. La IA describe cada foto y el agente de redes las usa para hacer publicaciones; nada se publica sin vuestro OK. Fotos con gente o datos personales no se usan.</p>
    ${bloqueSubida()}
    <a class="btn terra full" href="#material/nueva">+ Nueva obra</a>
    ${obras.length ? `<div class="lista" style="margin-top:14px">${obras.map((o) => {
      const it = S.mat.items[o.id] || [];
      const portada = it.find((x) => x.etapa === 'despues' && miniatura(x)) || it.find((x) => miniatura(x));
      const u = portada && urlFoto['material:' + miniatura(portada)];
      const nf = it.filter((x) => x.tipo === 'foto').length, nv = it.filter((x) => x.tipo === 'video').length;
      return `<a class="fila" href="#material/${o.id}">${u ? `<img class="mini-obra" src="${u}" alt="">` : '<span class="mini-obra vacia">📁</span>'}<span><b>${esc(o.nombre)}</b><small>${esc([o.municipio, o.trabajo, o.fecha].filter(Boolean).join(' · '))}${it.length ? ` · ${nf} foto${nf === 1 ? '' : 's'}${nv ? ` · ${nv} vídeo${nv === 1 ? '' : 's'}` : ''}` : ' · vacía'}</small></span></a>`;
    }).join('')}</div>` : S.mat.obras ? '<div class="vacio">Aún no hay ninguna obra. Crea la primera y sube sus fotos.</div>' : '<p class="muted">Cargando…</p>'}
    ${S.mat.espacio != null ? `<p class="muted" style="font-size:14px">Espacio usado: ${mb(S.mat.espacio)}</p>` : ''}`;
}

function vistaMaterialNueva() {
  return `<p><a href="#material">← Fotos y vídeos</a></p><h2>Nueva obra</h2>
    <form id="f-matobra" class="card form">
      <label for="mo-nom" style="margin-top:0">Nombre</label><input type="text" id="mo-nom" required maxlength="120" placeholder="Ej.: Baño completo en Terrassa">
      <label for="mo-mun">Municipio</label><input type="text" id="mo-mun" placeholder="Ej.: Terrassa">
      <label for="mo-tra">Tipo de trabajo</label><select id="mo-tra"><option value="">—</option>${TRABAJOS.map((t) => `<option>${t}</option>`).join('')}</select>
      <label for="mo-fec">Cuándo</label><input type="text" id="mo-fec" placeholder="Ej.: primavera 2024">
      <label for="mo-not">Qué hicisteis (para que el agente lo cuente bien)</label><textarea id="mo-not" placeholder="Ej.: quitamos la bañera y pusimos plato de ducha de obra, alicatado gris hasta el techo, mueble suspendido de roble. 2 semanas."></textarea>
      <button class="btn terra full" type="submit">Crear y subir fotos</button></form>`;
}

function vistaMaterialObra(id) {
  if (S.mat.obras === null) { S.mat.obras = undefined; cargarMaterial(); }
  const o = (S.mat.obras || []).find((x) => x.id === id);
  if (!o) return S.mat.obras ? '<div class="vacio">Esta obra ya no existe.</div>' : '<p class="muted">Cargando…</p>';
  const it = S.mat.items[id] || [];
  const celda = (x) => {
    const u = urlFoto['material:' + miniatura(x)];
    const est = x.estado === 'subiendo' ? '⏳' : x.estado === 'procesando' ? '⚙️' : x.estado === 'error' ? '⚠️' : '';
    const mal = x.ia && x.ia.apta === false ? '<span class="chip-mat no" title="No publicable">🚫</span>' : '';
    return `<a class="iaf" href="#material/${id}/${x.id}">${u ? `<img src="${u}" alt="" loading="lazy">` : `<span class="iaf-v">${x.tipo === 'video' ? '🎬' : '🖼️'}</span>`}${x.tipo === 'video' ? '<span class="chip-mat">▶︎</span>' : ''}${est ? `<span class="chip-mat est">${est}</span>` : ''}${mal}</a>`;
  };
  const grupo = (et, nom) => { const g = it.filter((x) => (x.etapa || '') === et); return g.length ? `<h3>${nom} (${g.length})</h3><div class="iafs">${g.map(celda).join('')}</div>` : ''; };
  const boton = (et, ico, nom) => `<label class="btn line subir-et" for="mf-${et || 'mix'}">${ico} ${nom}</label><input type="file" id="mf-${et || 'mix'}" data-subir="${et}" data-obra="${id}" accept="image/*,video/*" multiple hidden>`;
  return `<p><a href="#material">← Fotos y vídeos</a></p><h2>${esc(o.nombre)}</h2>
    <p class="muted" style="margin-top:-6px">${esc([o.municipio, o.trabajo, o.fecha].filter(Boolean).join(' · '))}</p>
    ${o.notas ? `<div class="comentario">${esc(o.notas)}</div>` : ''}
    ${bloqueSubida()}
    <div class="card"><p style="margin-top:0"><b>Subir fotos y vídeos</b><br><span class="muted" style="font-size:14px">Elige de la galería todas las que quieras de golpe.</span></p>
      <div class="acciones">${boton('antes', '📷', 'Antes')}${boton('durante', '🔨', 'Durante')}${boton('despues', '✨', 'Después')}</div>
      ${boton('', '📁', 'Mezcladas (la IA las ordena)')}</div>
    ${grupo('antes', 'Antes')}${grupo('durante', 'Durante')}${grupo('despues', 'Después')}${grupo('', 'Sin ordenar todavía')}
    ${it.length ? '' : '<div class="vacio">Aún no hay nada. Sube las fotos con los botones de arriba.</div>'}`;
}

function vistaMaterialItem(obraId, id) {
  if (S.mat.obras === null) { S.mat.obras = undefined; cargarMaterial(); }
  const x = (S.mat.items[obraId] || []).find((y) => y.id === id);
  if (!x) return S.mat.obras ? '<div class="vacio">Ya no existe.</div>' : '<p class="muted">Cargando…</p>';
  const grande = x.ruta;
  const u = grande && urlFoto['material:' + grande];
  if (grande && !u && !S.mat['f' + grande]) { S.mat['f' + grande] = 1; firmar('material', [grande]).then(() => pintar()); }
  const ia = x.ia || {};
  const media = !u ? `<div class="vacio">${x.estado === 'procesando' ? '⚙️ Comprimiendo el vídeo… tarda unos minutos.' : x.estado === 'subiendo' ? '⏳ Subiéndose…' : x.estado === 'error' ? '⚠️ No se ha podido procesar.' : 'Cargando…'}</div>`
    : x.tipo === 'video' ? `<video class="mat-grande" src="${u}" controls playsinline preload="metadata"></video>` : `<img class="mat-grande" src="${u}" alt="${esc(ia.descripcion || '')}">`;
  return `<p><a href="#material/${obraId}">← Volver a la obra</a></p>
    ${media}
    <div class="card">
      ${ia.descripcion ? `<p style="margin-top:0">${esc(ia.descripcion)}</p>` : ia.error ? `<p class="muted" style="margin-top:0">La IA no ha podido describirla: ${esc(ia.error)}</p>` : '<p class="muted" style="margin-top:0">La IA la está describiendo…</p>'}
      ${ia.apta === false ? `<div class="banner"><p>🚫 No se usará en redes${ia.personas ? ': sale alguna persona' : ''}${ia.datos_personales ? (ia.personas ? ' y' : ':') + ' hay datos personales' : ''}.</p></div>` : ''}
      ${ia.nota ? `<p class="muted" style="font-size:14px">${esc(ia.nota)}</p>` : ''}
      <p class="muted" style="margin-bottom:6px">Es una foto de…</p>
      <div class="seg" role="group">${Object.entries(ETAPAS).map(([k, v]) => `<button data-matetapa="${k}" data-id="${x.id}" aria-pressed="${x.etapa === k}">${v}</button>`).join('')}</div>
      ${x.usado_en?.length ? `<p class="muted" style="font-size:14px">Ya usada en ${x.usado_en.length} publicación${x.usado_en.length === 1 ? '' : 'es'}.</p>` : ''}
      ${S.mat.borrar === x.id ? `<button class="btn full" style="background:#B4462A;color:#fff;margin-top:12px" data-matborrar="${x.id}" data-ok="1">Sí, borrar para siempre</button>`
        : `<button class="btn line full" style="margin-top:12px" data-matborrar="${x.id}">🗑️ Borrar</button>`}
    </div>`;
}

async function comprimirMax(file, max, q) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return { blob: await new Promise((res) => c.toBlob(res, 'image/jpeg', q)), ancho: c.width, alto: c.height };
}

async function subirConReintentos(path, blob, tipo) {
  let ultimo;
  for (let i = 0; i < 4; i++) {
    const { error } = await sb.storage.from('material').upload(path, blob, { contentType: tipo, upsert: true });
    if (!error) return;
    ultimo = error;
    if (/quota|exceed|space|limit/i.test(error.message || '')) throw new Error('No queda espacio');
    await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
  }
  throw ultimo;
}

async function subirUno(f, obraId, etapa) {
  const video = (f.type || '').startsWith('video/') || /\.(mov|mp4|m4v|3gp|webm)$/i.test(f.name || '');
  const fila = { obra_id: obraId, tipo: video ? 'video' : 'foto', etapa: etapa || null, estado: 'subiendo', nombre_original: (f.name || '').slice(0, 120) };
  if (video) fila.partes = Math.max(1, Math.ceil(f.size / PARTE));
  const { data, error } = await sb.from('material').insert(fila).select('id').single();
  if (error) throw error;
  const id = data.id;
  try {
    if (video) {
      for (let i = 0; i < fila.partes; i++) await subirConReintentos(`partes/${id}/${String(i).padStart(3, '0')}`, f.slice(i * PARTE, (i + 1) * PARTE), 'application/octet-stream');
      await sb.from('material').update({ estado: 'procesando', bytes: f.size }).eq('id', id);
    } else {
      const g = await comprimirMax(f, 2400, 0.86);
      const t = await comprimirMax(f, 420, 0.8);
      const ruta = `${obraId}/${id}.jpg`;
      await subirConReintentos(ruta, g.blob, 'image/jpeg');
      await subirConReintentos(`${obraId}/${id}_t.jpg`, t.blob, 'image/jpeg');
      await sb.from('material').update({ ruta, estado: 'listo', bytes: g.blob.size, ancho: g.ancho, alto: g.alto }).eq('id', id);
    }
  } catch (e) {
    await sb.from('material').update({ estado: 'error', ia: { error: String(e.message || e).slice(0, 200) } }).eq('id', id);
    throw e;
  }
}

function pintarSubida() {
  const el = document.getElementById('subida');
  if (el) el.outerHTML = bloqueSubida(); else if (ruta().startsWith('material')) pintar();
}

async function encolarSubida(files, obraId, etapa) {
  const U = S.subida;
  if (!U.activo) { U.hecho = 0; U.total = 0; U.fallos = 0; U.aviso = ''; }
  for (const f of files) U.cola.push({ f, obraId, etapa });
  U.total += files.length;
  pintarSubida();
  if (U.activo) return;
  U.activo = true;
  try { await navigator.wakeLock?.request('screen'); } catch (_) { /* res */ }
  while (U.cola.length) {
    const { f, obraId: o, etapa: et } = U.cola.shift();
    try { await subirUno(f, o, et); } catch (e) {
      U.fallos++;
      if (/espacio/i.test(e.message || '')) { U.aviso = 'Se ha llenado el espacio. Avisa a David para ampliarlo.'; U.hecho += 1 + U.cola.length; U.fallos += U.cola.length; U.cola = []; break; }
    }
    U.hecho++;
    pintarSubida();
  }
  U.activo = false;
  if (!U.aviso) U.aviso = U.fallos ? 'Algunas no se han podido subir: vuelve a intentarlo con esas.' : 'Listo. La IA las está describiendo; los vídeos tardan unos minutos en comprimirse.';
  toast(U.fallos ? `Subidas con ${U.fallos} error${U.fallos === 1 ? '' : 'es'}` : 'Todo subido 👍');
  S.mat.obras = null;
  if (ruta().startsWith('material')) pintar(); else cargarMaterial();
}

async function guardarMatObra() {
  const v = (i) => document.getElementById(i).value.trim();
  const fila = { nombre: v('mo-nom'), municipio: v('mo-mun') || null, trabajo: v('mo-tra') || null, fecha: v('mo-fec') || null, notas: v('mo-not') || null };
  const { data, error } = await sb.from('material_obras').insert(fila).select('*').single();
  if (error) return toast('Error: ' + error.message);
  (S.mat.obras ||= []).unshift(data);
  location.hash = '#material/' + data.id;
}

async function matEtapa(id, etapa) {
  const { error } = await sb.from('material').update({ etapa }).eq('id', id);
  if (error) return toast('Error: ' + error.message);
  for (const k in S.mat.items) S.mat.items[k].forEach((x) => { if (x.id === id) x.etapa = etapa; });
  pintar();
}

async function matBorrar(id, ok) {
  if (!ok) { S.mat.borrar = id; return pintar(); }
  let x; for (const k in S.mat.items) x = x || S.mat.items[k].find((y) => y.id === id);
  if (!x) return;
  const paths = [x.ruta, x.poster, x.ruta && x.tipo === 'foto' ? x.ruta.replace(/\.jpg$/, '_t.jpg') : null].filter(Boolean);
  if (x.partes) for (let i = 0; i < x.partes; i++) paths.push(`partes/${x.id}/${String(i).padStart(3, '0')}`);
  if (paths.length) await sb.storage.from('material').remove(paths);
  const { error } = await sb.from('material').delete().eq('id', id);
  if (error) return toast('Error: ' + error.message);
  S.mat.items[x.obra_id] = (S.mat.items[x.obra_id] || []).filter((y) => y.id !== id);
  S.mat.borrar = null;
  toast('Borrada');
  location.hash = '#material/' + x.obra_id;
}

// ---------------------------------------------------------------- Contactar col·laboradors per WhatsApp (missatge en català + web amb imatge per reenviar)
const WEB = 'https://www.mansalobra.com', WA_CLIENT = 'https://www.mansalobra.com/escriu-nos';
const MAX_WA_DIA = 15;
const esMovil = (t) => /^[67]/.test(digitos(t).replace(/^34(?=\d{9}$)/, ''));
function waHoy(sumar) {
  const k = 'wa-col-' + hoyISO();
  let n = 0; try { n = Number(localStorage.getItem(k) || 0); if (sumar) localStorage.setItem(k, String(++n)); } catch (_) { /* res */ }
  return n;
}
// «a Terrassa», «a l'Ametlla del Vallès», «al Papiol», «a les Franqueses», «als Hostalets»
function aMunicipi(m) {
  m = (m || '').trim(); if (!m) return 'a Sabadell';
  let r;
  if ((r = m.match(/^El\s+(.*)$/i))) return 'al ' + r[1];
  if ((r = m.match(/^Els\s+(.*)$/i))) return 'als ' + r[1];
  if ((r = m.match(/^(La|Les)\s+(.*)$/i))) return 'a ' + r[1].toLowerCase() + ' ' + r[2];
  if ((r = m.match(/^L['’]\s*(.*)$/i))) return "a l'" + r[1];
  return 'a ' + m;
}
function msgColaborador(c, tipo) {
  const on = aMunicipi(c.municipio);
  const iVall = /vall[eè]s/i.test(c.municipio || '') ? '' : ' i a tot el Vallès';
  const h = new Date().getHours();
  const p = (c.personas || '').split(/[,;(/]| - /)[0].trim();
  const nom = p && p.length <= 25 && !/\d/.test(p) ? ', ' + p.split(' ')[0] : '';
  const hola = (h >= 14 ? 'Bona tarda' : 'Bon dia') + nom + '!';
  if (tipo === 'recordatorio') return `${hola} Us vaig escriure fa uns dies: som en David i en Llorenç, de Mans a l'Obra (reformes i reparacions ${on}${iVall}). Si en algun moment teniu una feina per a algun propietari o client, aquí ens teniu. Ho fem tot nosaltres i anem de seguida a veure-ho.\n\nPer passar-nos un client, que ens escrigui directament pel WhatsApp: ${WA_CLIENT}\n\nGràcies i bona setmana!`;
  const perQue = {
    administrador: "Treballem amb administradors de finques de la zona: si teniu comunitats o propietaris que necessitin una reparació o una reforma, ens en fem càrrec i us tenim al corrent de tot.",
    inmobiliaria: "Treballem amb immobiliàries de la zona: posem a punt pisos abans de vendre'ls o llogar-los (pintura, reparacions, cuines i banys) i fem les reformes dels vostres compradors.",
  }[c.tipo] || "Treballem amb professionals de la zona: si teniu clients que necessitin una reparació o una reforma, ens en fem càrrec i us tenim al corrent.";
  return `${hola} Som en David i en Llorenç, de Mans a l'Obra: fem reformes i reparacions ${on}${iVall}, i ho fem tot nosaltres (paleta, pintura, lampisteria, electricitat, cuines i banys).\n\n${perQue}\n\nLa nostra web, amb fotos de les obres: ${WEB}\nSi algun client vostre ens vol escriure directament pel WhatsApp: ${WA_CLIENT}\n\nUs va bé que en parlem 5 minuts aquesta setmana?`;
}
function bloqueWaCol(c) {
  if (c.estado === 'descartado' || c.estado === 'colaboracion') return '';
  const tels = (c.telefonos || []).filter((t) => digitos(t).length >= 9).sort((a, b) => esMovil(b) - esMovil(a));
  const sig = S.contactos.find((x) => x.id !== c.id && x.estado === 'por_contactar' && (x.telefonos || []).some(esMovil) && (!S.cf.tipo || x.tipo === S.cf.tipo) && (!S.cf.muni || x.municipio === S.cf.muni));
  const siguiente = sig ? `<a class="btn line full" href="#ct/${sig.id}">➡️ Siguiente por contactar: ${esc(sig.nombre)}</a>` : '';
  if (!tels.length) return `<div class="card contactar"><p style="margin-top:0"><b>Contactar</b></p><p class="muted">No tiene teléfono: búscalo en su web o en Google y añádelo en «Editar datos».</p>${siguiente}</div>`;
  const n = waHoy(false), h = new Date().getHours(), dia = new Date().getDay();
  const aviso = n >= MAX_WA_DIA ? `<div class="banner"><p>📵 Hoy ya habéis enviado ${n} primeros mensajes. Mejor parar hasta mañana: si WhatsApp ve muchos mensajes a gente que no os tiene guardados, puede bloquear el número.</p></div>`
    : dia === 0 || dia === 6 || h < 9 || h >= 19 ? `<div class="banner"><p>🌙 Es fuera de horario de oficina: mejor enviarlo un día laborable entre las 9 y las 19 h.</p></div>` : '';
  // Només comptem com a «escrit» si a l'historial hi ha la presentació per WhatsApp (no per l'estat, que pot venir d'abans).
  const ev = S.eventos[c.id];
  if (!ev) return `<div class="card contactar"><p style="margin:0"><b>Contactar</b> <small class="muted">· cargando…</small></p></div>`;
  const primer = (ev || []).filter((e) => e.canal === 'whatsapp' && /^Primer mensaje por WhatsApp/.test(e.resultado || '')).pop();
  const yaEscrito = !!primer;
  const dias = primer ? Math.floor((Date.now() - new Date(primer.created_at)) / 864e5) : 0;
  const tocaRec = yaEscrito && dias >= 3;
  const fijo = !esMovil(tels[0]) ? '<p class="muted" style="font-size:14px">Es un fijo: puede que no tenga WhatsApp. Si no sale el chat, llama.</p>' : '';
  return `<div class="card contactar"><p style="margin-top:0"><b>Contactar</b>${n ? ` <small class="muted">· hoy llevas ${n}/${MAX_WA_DIA}</small>` : ''}</p>${aviso}
    ${yaEscrito ? '' : `<button class="btn terra full" data-wacol="${c.id}" data-tel="${esc(tels[0])}">💬 Presentarnos por WhatsApp</button>${fijo}`}
    ${yaEscrito ? `<p class="muted" style="margin:0 0 8px">Presentación enviada ${dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : 'hace ' + dias + ' días'}. ¿Ha contestado?</p>
      <div class="acciones"><button class="btn line" data-wares="interesado" data-ct="${c.id}">✅ Le interesa</button><button class="btn line" data-wares="no" data-ct="${c.id}">🙅 No le interesa</button></div>
      ${tocaRec ? `<button class="btn line full" data-wacol="${c.id}" data-tel="${esc(tels[0])}" data-rec="1">🔁 No contesta: recordatorio por WhatsApp</button>`
        : `<p class="muted" style="font-size:14px">Si no contesta, en 3 días te saldrá en «Para hoy» para mandarle un recordatorio.</p><button class="btn line full" data-wacol="${c.id}" data-tel="${esc(tels[0])}" data-otra="1">↩️ No llegué a enviarlo: abrir otra vez</button>`}` : ''}
    <a class="btn line full" href="tel:${digitos(tels[0])}">📞 Llamar</a>
    <details style="margin-top:8px"><summary class="muted">Ver el mensaje</summary><div class="comentario" style="white-space:pre-wrap">${esc(msgColaborador(c, tocaRec ? 'recordatorio' : 'primer'))}</div></details>
    ${siguiente}</div>`;
}
async function enviarWaCol(id, tel, rec, otra) {
  const c = S.contactos.find((x) => x.id === id); if (!c) return;
  const txt = msgColaborador(c, rec ? 'recordatorio' : 'primer');
  window.open(waLink(tel) + '?text=' + encodeURIComponent(txt), '_blank');
  if (otra) return;
  if (!rec) waHoy(true);
  const hoy = hoyDia(), laborable = (n) => { let d = hoy; while (n > 0) { d = sumaDias(d, 1); const w = new Date(d + 'T12:00').getDay(); if (w && w < 6) n--; } return d; };
  const { error } = await sb.rpc('registrar_contacto', {
    p_id: id, p_canal: 'whatsapp',
    p_resultado: rec ? 'Recordatorio por WhatsApp' : "Primer mensaje por WhatsApp (presentación en catalán + web con la imagen para reenviar)",
    p_estado: c.estado === 'por_contactar' ? 'contactado' : null,
    p_proximo_paso: rec ? 'Si no contesta: llamar' : 'Mirar si ha contestado al WhatsApp; si no, llamar',
    p_proximo_fecha: laborable(rec ? 4 : 3), p_condiciones: null,
  });
  if (error) return toast('Se ha abierto WhatsApp, pero no se ha podido apuntar: ' + error.message);
  delete S.eventos[id]; toast(rec ? 'Recordatorio apuntado' : 'Marcado como contactado');
  await cargar(); pintar();
}
async function respuestaCol(id, que) {
  const hoy = hoyDia();
  const r = que === 'interesado'
    ? { p_resultado: 'Ha contestado al WhatsApp: le interesa', p_estado: 'interesado', p_proximo_paso: 'Quedar para presentarnos y llevar tarjetas', p_proximo_fecha: sumaDias(hoy, 2) }
    : { p_resultado: 'Ha contestado al WhatsApp: no le interesa', p_estado: 'descartado', p_proximo_paso: null, p_proximo_fecha: null };
  const { error } = await sb.rpc('registrar_contacto', { p_id: id, p_canal: 'whatsapp', p_condiciones: null, ...r });
  if (error) return toast('Error: ' + error.message);
  delete S.eventos[id]; toast('Apuntado'); await cargar(); pintar();
}

// ---------------------------------------------------------------- Client nou des d'una captura (IA)
S.cap = { fotos: [], texto: '', ocupado: false, res: null, aviso: '' };
function capLimpiar() { S.cap.fotos.forEach((x) => URL.revokeObjectURL(x.url)); S.cap = { fotos: [], texto: '', ocupado: false, res: null, aviso: '' }; }

function bloqueCaptura() {
  const C = S.cap;
  if (C.ocupado) return `<div class="card iacard"><p class="iabusy"><span class="spin"></span> Leyendo la captura…</p></div>`;
  const fotos = C.fotos.map((x, i) => `<div class="iaf"><img src="${x.url}" alt="Captura ${i + 1}"><button type="button" data-capdel="${i}" aria-label="Quitar">×</button></div>`).join('');
  return `<div class="card iacard">
    <p style="margin-top:0"><b>⚡ Rápido: desde una captura</b><br><span class="muted">Haz captura de la solicitud (Cronoshare, Habitissimo, WhatsApp, un correo…) y la IA rellena la ficha. También puedes compartir la captura directamente a la app.</span></p>
    ${C.aviso ? `<div class="banner"><p>${esc(C.aviso)}</p></div>` : ''}
    ${fotos ? `<div class="iafs">${fotos}</div>` : ''}
    <div class="acciones"><label class="btn line" for="cap-file">📷 Elegir captura</label><button type="button" class="btn line" id="cap-paste">📋 Pegar</button></div>
    <input type="file" id="cap-file" accept="image/*" multiple hidden>
    <textarea id="cap-txt" placeholder="…o pega aquí el texto de la solicitud" style="margin-top:10px">${esc(C.texto)}</textarea>
    <button type="button" class="btn terra full" id="cap-go">✨ Rellenar la ficha con IA</button></div>`;
}

async function capB64(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1800 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85).split(',')[1];
}

function capAnadir(files) {
  for (const f of [...files].slice(0, 6 - S.cap.fotos.length)) S.cap.fotos.push({ file: f, url: URL.createObjectURL(f) });
}

let capCompartidoVisto = false;
async function capCompartido() {
  if (capCompartidoVisto || !('caches' in window)) return false;
  capCompartidoVisto = true;
  try {
    const c = await caches.open('mao-compartido');
    const ks = await c.keys(); if (!ks.length) return false;
    for (const k of ks) {
      const r = await c.match(k);
      if (k.url.endsWith('/texto')) S.cap.texto = await r.text(); else capAnadir([new File([await r.blob()], 'captura.jpg', { type: r.headers.get('content-type') || 'image/jpeg' })]);
      await c.delete(k);
    }
    return true;
  } catch (_) { return false; }
}

function montarCaptura() {
  const t = document.getElementById('cap-txt');
  if (t) t.oninput = () => { S.cap.texto = t.value; };
  const f = document.getElementById('cap-file');
  if (f) f.onchange = () => { capAnadir(f.files); capLeer(); };
  document.querySelectorAll('[data-capdel]').forEach((b) => b.onclick = () => { const [x] = S.cap.fotos.splice(Number(b.dataset.capdel), 1); URL.revokeObjectURL(x.url); pintar(); });
  const go = document.getElementById('cap-go');
  if (go) go.onclick = capLeer;
  const pg = document.getElementById('cap-paste');
  if (pg) pg.onclick = async () => {
    try {
      let hay = false;
      if (navigator.clipboard?.read) {
        for (const it of await navigator.clipboard.read()) {
          const tipo = it.types.find((x) => x.startsWith('image/'));
          if (tipo) { capAnadir([new File([await it.getType(tipo)], 'captura.png', { type: tipo })]); hay = true; }
          else if (it.types.includes('text/plain')) { S.cap.texto = (S.cap.texto ? S.cap.texto + '\n' : '') + await (await it.getType('text/plain')).text(); hay = true; }
        }
      } else if (navigator.clipboard?.readText) { const x = await navigator.clipboard.readText(); if (x) { S.cap.texto = x; hay = true; } }
      if (!hay) return toast('No hay nada copiado');
      capLeer();
    } catch (_) { toast('El móvil no deja pegar desde el botón: mantén pulsado el cuadro de texto y pega, o elige la captura'); t && t.focus(); }
  };
  capCompartido().then((hay) => { if (hay) capLeer(); });
}

async function capLeer() {
  const C = S.cap;
  if (!C.fotos.length && !C.texto.trim()) return toast('Elige una captura o pega el texto');
  C.ocupado = true; C.aviso = ''; pintar();
  try {
    const imagenes = [];
    for (const x of C.fotos) imagenes.push(await capB64(x.file));
    const { data, error } = await sb.functions.invoke('cliente-ia', { body: { imagenes, texto: C.texto } });
    const err = error ? (await error.context?.json?.().catch(() => null))?.error || error.message : data && data.error;
    if (err) throw new Error(err);
    const dup = data.telefono && S.ops.find((o) => digitos(o.telefono) && digitos(o.telefono) === digitos(data.telefono) && !['terminado', 'perdido'].includes(o.estado));
    C.res = { ...data, prefiere: data.prefiere || null };
    C.aviso = dup ? `Ojo: ya tenéis a ${dup.nombre} con este teléfono.` : data.aviso || '';
    C.ocupado = false; pintar();
    toast('Ficha rellenada: revísala');
    document.getElementById('op-nombre')?.closest('.card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    C.ocupado = false; pintar();
    toast('No se ha podido leer: ' + (e.message || e));
  }
}

// ================================================================ CRM: obres, pressupostos, cobraments, despeses
const EST_OB = { planificada: 'Planificada', en_curso: 'En curso', pausada: 'Pausada', terminada: 'Terminada', cancelada: 'Cancelada' };
const EST_PR = { borrador: 'Borrador', enviado: 'Enviado', aceptado: 'Aceptado', rechazado: 'Rechazado' };
const CAT_G = { material: 'Material', herramienta: 'Herramienta', transporte: 'Transporte', subcontrata: 'Subcontrata', otros: 'Otros' };
const TIPO_D = { nota: 'Nota', antes: 'Antes', despues: 'Después', incidencia: 'Incidencia' };
const r2 = (n) => Math.round(Number(n || 0) * 100) / 100;
const eur2 = (n) => { const v = r2(n); const [e, d] = v.toFixed(2).split('.'); return e.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (d === '00' ? '' : ',' + d) + ' €'; };
const baseDe = (pr) => (pr.partidas || []).reduce((s, x) => s + Number(x.cantidad || 0) * Number(x.precio || 0), 0);
const totalDe = (pr) => r2(baseDe(pr) * (1 + Number(pr.iva_pct || 0) / 100));
function planPagos(total) {
  if (total < 1000) return [{ concepto: 'Al acabar la obra', pct: 100 }];
  if (total < 6000) return [{ concepto: 'Al aceptar el presupuesto (materiales)', pct: 30 }, { concepto: 'Al acabar la obra', pct: 70 }];
  return [{ concepto: 'Al aceptar el presupuesto (materiales)', pct: 30 }, { concepto: 'A mitad de obra', pct: 40 }, { concepto: 'Al acabar la obra', pct: 30 }];
}
const SITE = 'https://www.mansalobra.com';
const enlacePres = (pr) => `${SITE}/p/?t=${pr.token}`;
const urlFoto = {};
async function firmar(bucket, paths) {
  const falta = paths.filter((p) => p && !urlFoto[bucket + ':' + p]);
  if (!falta.length) return;
  const { data } = await sb.storage.from(bucket).createSignedUrls(falta, 3600 * 6);
  (data || []).forEach((d) => { if (d.signedUrl) urlFoto[bucket + ':' + d.path] = d.signedUrl; });
}
async function comprimir(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.82));
}
async function subirFotos(bucket, prefijo, files) {
  const out = [];
  for (const [i, f] of [...files].entries()) {
    const blob = await comprimir(f).catch(() => f);
    const path = `${prefijo}/${Date.now()}-${i}.jpg`;
    const { error } = await sb.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg' });
    if (error) throw error;
    out.push(path);
  }
  return out;
}
const hoyDia = () => hoyISO();
const sumaDias = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

async function cargarCRM() {
  const [o, p, c, g, d] = await Promise.all([
    sb.from('obras').select('*').order('created_at', { ascending: false }).limit(1000),
    sb.from('presupuestos').select('*').order('created_at', { ascending: false }).limit(1000),
    sb.from('cobros').select('*').order('vence', { ascending: true }).limit(3000),
    sb.from('gastos').select('*').order('fecha', { ascending: false }).limit(3000),
    sb.from('obra_dias').select('*').gte('fecha', sumaDias(hoyDia(), -60)).order('fecha').limit(2000),
  ]);
  if (!o.error) S.obras = o.data; if (!p.error) S.pres = p.data; if (!c.error) S.cobros = c.data;
  if (!g.error) S.gastos = g.data; if (!d.error) S.dias = d.data;
}

// ---------------------------------------------------------------- Obres
function numerosObra(ob) {
  const extras = (S.obx[ob.id]?.extras || []).filter((x) => x.aprobado).reduce((s, x) => s + Number(x.importe || 0), 0);
  const previsto = r2((Number(ob.importe || 0) + extras) * (1 + Number(ob.iva_pct || 0) / 100));
  const cob = S.cobros.filter((x) => x.obra_id === ob.id);
  const cobrado = cob.filter((x) => x.cobrado_at).reduce((s, x) => s + Number(x.importe), 0);
  const gastos = S.gastos.filter((x) => x.obra_id === ob.id).reduce((s, x) => s + Number(x.total || x.base || 0), 0);
  const base = Number(ob.importe || 0) + extras;
  return { extras, previsto, cobrado, pendiente: r2(previsto - cobrado), gastos, margen: r2(base - gastos) };
}

function filaObra(ob) {
  const f = ob.fecha_inicio ? `${diaCorto(ob.fecha_inicio)}${ob.fecha_fin_prevista ? ' → ' + diaCorto(ob.fecha_fin_prevista) : ''}` : 'Sin fechas';
  return `<a class="fila" href="#ob/${ob.id}"><span><b>${esc(ob.titulo)}</b><small>${esc([ob.cliente, ob.municipio].filter(Boolean).join(' · '))}</small><small>${esc(f)}</small></span>
    <span class="tag ob-${esc(ob.estado)}">${esc(EST_OB[ob.estado])}</span></a>`;
}

function vistaObras() {
  const v = S.ovista;
  const seg = `<div class="seg" role="group" aria-label="Vista"><button data-ov="marcha" aria-pressed="${v === 'marcha'}">En marcha</button><button data-ov="cal" aria-pressed="${v === 'cal'}">Agenda</button><button data-ov="fin" aria-pressed="${v === 'fin'}">Terminadas</button></div>`;
  let cuerpo;
  if (v === 'cal') {
    cuerpo = vistaAgenda();
  } else {
    const l = S.obras.filter((o) => (v === 'fin' ? ['terminada', 'cancelada'].includes(o.estado) : !['terminada', 'cancelada'].includes(o.estado)));
    cuerpo = l.length ? `<div class="lista">${l.map(filaObra).join('')}</div>` : `<div class="vacio">${v === 'fin' ? 'Aún no hay obras terminadas.' : 'No hay obras en marcha. Se crean desde un presupuesto aceptado (Clientes → cliente → presupuesto), o a mano aquí abajo.'}</div>`;
  }
  return `<h2>Obras</h2><a class="btn terra full iabtn" href="#pr/ia">✨ Presupuesto con IA<small>Fotos + explicación hablada → presupuesto con fechas</small></a>${seg}${cuerpo}<a class="btn line full" href="#ob/nueva" style="margin-top:14px">+ Obra a mano</a>`;
}

async function cargarObra(id) {
  const [d, x, m] = await Promise.all([
    sb.from('obra_diario').select('*').eq('obra_id', id).order('created_at', { ascending: false }),
    sb.from('obra_extras').select('*').eq('obra_id', id).order('created_at'),
    sb.from('obra_materiales').select('*').eq('obra_id', id).order('created_at'),
  ]);
  S.obx[id] = { diario: d.data || [], extras: x.data || [], materiales: m.data || [] };
  await firmar('obras', S.obx[id].diario.flatMap((e) => e.fotos || []));
  if (ruta() === 'ob/' + id && !editando()) pintar();
}

function vistaObra(id) {
  const ob = S.obras.find((o) => o.id === id);
  if (!ob) return S.cargado ? '<p><a href="#operaciones">← Obras</a></p><div class="vacio">Esta obra ya no existe.</div>' : '';
  if (!S.obx[id]) cargarObra(id);
  const X = S.obx[id] || { diario: [], extras: [], materiales: [] };
  const n = numerosObra(ob);
  const proximos = S.dias.filter((x) => x.obra_id === id && x.fecha >= hoyDia());
  const cob = S.cobros.filter((x) => x.obra_id === id);
  const gas = S.gastos.filter((x) => x.obra_id === id);
  const miembros = S.miembros.map((m) => m.nombre);
  const op = ob.oportunidad_id ? S.ops.find((o) => o.id === ob.oportunidad_id) : null;
  const pr = ob.presupuesto_id ? S.pres.find((p) => p.id === ob.presupuesto_id) : null;
  const msgRes = `Hola ${ob.cliente || ''}! Somos Llorenç y David, de Mans a l'Obra. Gracias por confiar en nosotros. Si estás contento con la obra, nos ayudaría muchísimo una opinión en Google: busca «Mans a l'Obra» en Google Maps y pulsa «Escribir una reseña». ¡Gracias!`;
  return `<p><a href="#operaciones">← Obras</a></p>
  <article class="card">
    <div class="meta"><span class="tag ob-${esc(ob.estado)}">${esc(EST_OB[ob.estado])}</span><span>${esc(ob.municipio || '')}</span>${pr ? `<span>· <a href="#pr/${pr.id}">${esc(pr.numero)}</a></span>` : ''}${op ? `<span>· <a href="#op/${op.id}">cliente</a></span>` : ''}</div>
    <h4>${esc(ob.titulo)}</h4>
    <p class="muted">${esc(ob.cliente || '')}${ob.direccion ? ' · ' + esc(ob.direccion) : ''}</p>
    <div class="links">${ob.telefono ? `<a href="tel:${digitos(ob.telefono)}">📞 Llamar</a><a href="${waLink(ob.telefono)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ''}${ob.direccion ? `<a href="https://maps.google.com/?q=${encodeURIComponent(ob.direccion + ', ' + (ob.municipio || ''))}" target="_blank" rel="noopener">📍 Cómo llegar</a>` : ''}</div>
    ${ob.descripcion ? `<div class="comentario">${esc(ob.descripcion)}</div>` : ''}
    <div class="seg g2" role="group" aria-label="Estado" style="margin-top:12px">${['planificada', 'en_curso', 'pausada', 'terminada'].map((e) => `<button data-obest="${e}" data-id="${ob.id}" aria-pressed="${ob.estado === e}">${EST_OB[e]}</button>`).join('')}</div>
    <div class="kpis"><div><small>Total previsto</small><b>${eur2(n.previsto)}</b></div><div><small>Cobrado</small><b>${eur2(n.cobrado)}</b></div><div><small>Pendiente</small><b>${eur2(n.pendiente)}</b></div><div><small>Margen (sin IVA)</small><b>${eur2(n.margen)}</b></div></div>
  </article>

  <h3>Fechas y días de trabajo</h3>
  <form id="f-obfechas" class="card form" data-id="${ob.id}">
    <div class="dos"><div><label for="ob-ini">Inicio</label><input type="date" id="ob-ini" value="${esc(ob.fecha_inicio || '')}"></div><div><label for="ob-fin">Entrega prevista</label><input type="date" id="ob-fin" value="${esc(ob.fecha_fin_prevista || '')}"></div></div>
    <button class="btn line full" type="submit">Guardar fechas</button></form>
  ${proximos.length ? `<div class="lista">${proximos.map((x) => `<div class="fila"><span><b>${esc(diaCorto(x.fecha))}</b><small>${esc((x.quien || []).join(' y ') || 'Sin asignar')}${x.nota ? ' · ' + esc(x.nota) : ''}</small></span><button class="mini" data-deldia="${x.id}" aria-label="Quitar día">✕</button></div>`).join('')}</div>` : ''}
  <form id="f-dia" class="card form" data-id="${ob.id}"><label for="dia-f">Añadir día de trabajo</label>
    <input type="date" id="dia-f" required value="${esc(hoyDia())}">
    <div class="seg">${miembros.map((m) => `<label><input type="checkbox" name="quien" value="${esc(m)}" checked><span>${esc(m)}</span></label>`).join('')}</div>
    <input type="text" id="dia-n" placeholder="Qué toca (opcional): derribo, alicatado…">
    <button class="btn line full" type="submit">Añadir día</button></form>

  <h3>Diario de obra y fotos</h3>
  <form id="f-diario" class="card form" data-id="${ob.id}">
    <div class="seg" role="radiogroup">${Object.keys(TIPO_D).map((k, i) => `<label><input type="radio" name="tipo" value="${k}" ${i === 0 ? 'checked' : ''}><span>${TIPO_D[k]}</span></label>`).join('')}</div>
    <textarea id="dia-txt" placeholder="Qué se ha hecho hoy, qué falta, cualquier cosa a recordar"></textarea>
    <label class="btn line full fotobtn">📷 Añadir fotos<input type="file" id="dia-fotos" accept="image/*" multiple hidden></label>
    <p class="muted" id="dia-nf" style="margin:0;font-size:14px"></p>
    <button class="btn terra full" type="submit">Guardar en el diario</button>
    <p class="muted" style="margin:6px 0 0;font-size:13px">Las fotos de «Antes» y «Después» las usa el agente de redes (siempre con vuestro OK).</p></form>
  ${X.diario.length ? `<div class="card">${X.diario.map((e) => `<div class="aviso"><span class="dot operaciones"></span><span><b>${esc(TIPO_D[e.tipo] || e.tipo)}</b>${e.texto ? esc(e.texto) + '<br>' : ''}${(e.fotos || []).length ? `<span class="galeria">${e.fotos.map((p) => urlFoto['obras:' + p] ? `<a href="${esc(urlFoto['obras:' + p])}" target="_blank" rel="noopener"><img src="${esc(urlFoto['obras:' + p])}" alt="Foto de la obra" loading="lazy"></a>` : '').join('')}</span>` : ''}<small>${esc(e.autor || '')} · ${esc(fecha(e.created_at))}</small></span></div>`).join('')}</div>` : ''}

  <h3>Extras (nada sin el sí del cliente)</h3>
  ${X.extras.length ? `<div class="lista">${X.extras.map((x) => `<div class="fila"><span><b>${esc(x.descripcion)}</b><small>${eur2(x.importe)} sin IVA · ${x.aprobado ? 'Aprobado' + (x.como_aprobo ? ' (' + esc(x.como_aprobo) + ')' : '') : 'Falta el sí del cliente'}</small></span>${x.aprobado ? '<span class="tag ob-terminada">Sí</span>' : `<button class="mini ok" data-apx="${x.id}" data-ob="${ob.id}">Ha dicho sí</button>`}</div>`).join('')}</div>` : ''}
  <form id="f-extra" class="card form" data-id="${ob.id}"><label for="ex-d">Nuevo extra</label>
    <input type="text" id="ex-d" required placeholder="Ej.: cambiar la bajante, que estaba rota">
    <div class="dos"><input type="number" id="ex-i" inputmode="decimal" min="0" step="1" placeholder="Importe sin IVA"><input type="text" id="ex-c" placeholder="Cómo dijo sí (WhatsApp…)"></div>
    <label class="okline"><input type="checkbox" id="ex-a"> El cliente ya ha dicho que sí</label>
    <button class="btn line full" type="submit">Añadir extra</button></form>

  <h3>Materiales</h3>
  ${X.materiales.length ? `<div class="lista">${X.materiales.map((x) => `<div class="fila"><span><b>${esc(x.descripcion)}</b><small>${esc([x.cantidad, x.proveedor].filter(Boolean).join(' · '))}</small></span><button class="mini mat-${esc(x.estado)}" data-mat="${x.id}" data-ob="${ob.id}" data-mes="${esc(x.estado)}">${{ pendiente: 'Por pedir', pedido: 'Pedido', recibido: 'Recibido' }[x.estado]}</button></div>`).join('')}</div>` : ''}
  <form id="f-mat" class="card form" data-id="${ob.id}"><label for="ma-d">Añadir material</label>
    <input type="text" id="ma-d" required placeholder="Ej.: plato de ducha 80×120 blanco">
    <div class="dos"><input type="text" id="ma-c" placeholder="Cantidad"><input type="text" id="ma-p" placeholder="Dónde (tienda)"></div>
    <button class="btn line full" type="submit">Añadir</button></form>

  <h3>Cobros</h3>
  ${cob.length ? `<div class="lista">${cob.map((x) => `<div class="fila"><span><b>${esc(x.concepto)}</b><small>${eur2(x.importe)} con IVA${x.cobrado_at ? ' · cobrado el ' + esc(diaCorto(x.cobrado_at)) : x.vence ? ' · vence ' + esc(diaCorto(x.vence)) : ''}</small></span>${x.cobrado_at ? '<span class="tag ob-terminada">Cobrado</span>' : `<button class="mini ok" data-cobrar="${x.id}">Cobrado</button>`}</div>`).join('')}</div>` : '<div class="vacio">Sin cobros previstos.</div>'}
  <form id="f-cobro" class="card form" data-id="${ob.id}"><label for="co-c">Añadir cobro</label>
    <div class="dos"><input type="text" id="co-c" required placeholder="Concepto (extras, a cuenta…)"><input type="number" id="co-i" required inputmode="decimal" min="0" step="0.01" placeholder="Importe con IVA"></div>
    <button class="btn line full" type="submit">Añadir cobro</button></form>

  <h3>Gastos de esta obra</h3>
  ${gas.length ? `<div class="lista">${gas.map(filaGasto).join('')}</div>` : '<div class="vacio">Sin gastos apuntados.</div>'}
  <a class="btn line full" href="#gasto/nuevo/${ob.id}">+ Apuntar gasto (con foto del tique)</a>

  <h3>Entrega</h3>
  <div class="card">${(ob.entrega || []).map((x, i) => `<label class="okline"><input type="checkbox" data-ent="${i}" data-ob="${ob.id}" ${x.ok ? 'checked' : ''}> ${esc(x.t)}</label>`).join('')}
    ${ob.telefono ? `<a class="btn line full" style="margin-top:10px" href="${waLink(ob.telefono)}?text=${encodeURIComponent(msgRes)}" target="_blank" rel="noopener" data-resena="${ob.id}">⭐ Pedir reseña por WhatsApp</a>` : ''}</div>
  <details class="card" style="margin-top:16px"><summary><b>Editar datos de la obra</b></summary>${formObra(ob)}</details>`;
}

function formObra(ob = {}) {
  return `<form id="f-obra" class="form" data-id="${ob.id || ''}">
    <label for="ob-t">Obra</label><input type="text" id="ob-t" required value="${esc(ob.titulo || '')}" placeholder="Ej.: Baño completo">
    <label for="ob-cl">Cliente</label><input type="text" id="ob-cl" value="${esc(ob.cliente || '')}">
    <label for="ob-tel">Teléfono</label><input type="text" id="ob-tel" inputmode="tel" value="${esc(ob.telefono || '')}">
    <label for="ob-dir">Dirección</label><input type="text" id="ob-dir" value="${esc(ob.direccion || '')}">
    <label for="ob-mu">Municipio</label><input type="text" id="ob-mu" value="${esc(ob.municipio || '')}">
    <label for="ob-de">Qué se hace</label><textarea id="ob-de">${esc(ob.descripcion || '')}</textarea>
    <div class="dos"><div><label for="ob-imp">Importe sin IVA</label><input type="number" id="ob-imp" inputmode="decimal" min="0" step="0.01" value="${esc(ob.importe ?? '')}"></div>
    <div><label for="ob-iva">IVA</label><select id="ob-iva">${[10, 21].map((v) => `<option value="${v}" ${Number(ob.iva_pct ?? 21) === v ? 'selected' : ''}>${v} %</option>`).join('')}</select></div></div>
    <label for="ob-resp">Lo lleva</label><select id="ob-resp"><option value="">Nadie</option>${S.miembros.map((m) => `<option ${ob.responsable === m.nombre ? 'selected' : ''}>${esc(m.nombre)}</option>`).join('')}</select>
    <button class="btn terra full" type="submit">${ob.id ? 'Guardar' : 'Crear obra'}</button></form>`;
}

// ---------------------------------------------------------------- Pressupostos
function filaPres(pr) {
  return `<a class="fila" href="#pr/${pr.id}"><span><b>${esc(pr.numero)} · ${esc(pr.titulo)}</b><small>${esc(pr.cliente)} · ${eur2(totalDe(pr))} con IVA</small></span><span class="tag pr-${esc(pr.estado)}">${esc(EST_PR[pr.estado])}</span></a>`;
}

function vistaPres(id, opId) {
  let pr = id ? S.pres.find((p) => p.id === id) : null;
  if (id && !pr) return S.cargado ? '<p><a href="#administracion">← Admin</a></p><div class="vacio">Este presupuesto ya no existe.</div>' : '';
  if (!pr) {
    const op = S.ops.find((o) => o.id === opId) || {};
    const precio = op.precio_min ? Math.round((Number(op.precio_min) + Number(op.precio_max)) / 2) : 0;
    pr = { cliente: op.nombre || '', telefono: op.telefono || '', email: op.email || '', direccion: op.direccion || '', municipio: op.municipio || '',
      titulo: op.servicio || '', partidas: [{ concepto: op.resumen || op.servicio || '', cantidad: 1, unidad: 'ud', precio }], iva_pct: 21,
      plazo: '', notas: 'Precio para los trabajos descritos. Si en la obra aparece algo que no se podía ver antes, te lo enseñamos y te decimos el precio antes de hacer nada: ningún extra sin tu sí.', validez_dias: 30, oportunidad_id: op.id || null, estado: 'borrador' };
    pr.pagos = planPagos(totalDe(pr));
  }
  const S_ = pr;
  const filas = (S_.partidas || []).map((x, i) => `<div class="partida" data-i="${i}">
      <input type="text" class="pa-c" value="${esc(x.concepto)}" placeholder="Concepto" aria-label="Concepto">
      <div class="tres"><input type="number" class="pa-q" value="${esc(x.cantidad)}" step="0.01" aria-label="Cantidad"><input type="text" class="pa-u" value="${esc(x.unidad || 'ud')}" aria-label="Unidad"><input type="number" class="pa-p" value="${esc(x.precio)}" step="0.01" aria-label="Precio unidad sin IVA"></div>
      <button type="button" class="mini" data-delpa="${i}" aria-label="Quitar partida">✕</button></div>`).join('');
  const pagos = (S_.pagos || []).map((x, i) => `<div class="dos pago" data-i="${i}"><input type="text" class="pg-c" value="${esc(x.concepto)}" aria-label="Cuándo"><input type="number" class="pg-p" value="${esc(x.pct)}" min="0" max="100" aria-label="Porcentaje"></div>`).join('');
  const bloqueado = S_.estado === 'aceptado';
  setTimeout(totalesPres, 0);
  return `<p><a href="${S_.oportunidad_id ? '#op/' + S_.oportunidad_id : '#administracion'}">← Volver</a></p>
  <h2>${S_.numero ? esc(S_.numero) : 'Nuevo presupuesto'}</h2>
  ${S_.id ? `<div class="meta" style="margin-bottom:12px;flex-wrap:wrap;gap:8px"><span class="tag pr-${esc(S_.estado)}">${esc(EST_PR[S_.estado])}</span>${S_.aceptado_at ? `<span>Aceptado por ${esc(S_.aceptado_nombre || 'el cliente')} · ${esc(fecha(S_.aceptado_at))}</span>` : ''}</div>` : ''}
  ${bloqueado ? '<div class="banner"><p>Este presupuesto ya está aceptado: no se cambia. Si hay algo más, va como extra dentro de la obra.</p></div>' : ''}
  ${S_.id ? bloqueIA(S_) : ''}
  <form id="f-pres" class="card form" data-id="${S_.id || ''}" data-op="${S_.oportunidad_id || ''}">
    <fieldset ${bloqueado ? 'disabled' : ''} style="border:0;padding:0;margin:0">
    <label for="pr-cl">Cliente</label><input type="text" id="pr-cl" required value="${esc(S_.cliente)}">
    <div class="dos"><div><label for="pr-tel">Teléfono</label><input type="text" id="pr-tel" inputmode="tel" value="${esc(S_.telefono || '')}"></div><div><label for="pr-mail">Email</label><input type="email" id="pr-mail" value="${esc(S_.email || '')}"></div></div>
    <div class="dos"><div><label for="pr-dir">Dirección</label><input type="text" id="pr-dir" value="${esc(S_.direccion || '')}"></div><div><label for="pr-mu">Municipio</label><input type="text" id="pr-mu" value="${esc(S_.municipio || '')}"></div></div>
    <label for="pr-t">Título</label><input type="text" id="pr-t" required value="${esc(S_.titulo)}" placeholder="Ej.: Reforma del baño">
    <label>Partidas (precio por unidad, sin IVA)</label>
    <div class="cab3"><span>Cantidad</span><span>Unidad</span><span>Precio</span></div>
    <div id="partidas">${filas}</div>
    <button type="button" class="btn line full" id="b-addpa">+ Añadir partida</button>
    <div class="dos"><div><label for="pr-iva">IVA</label><select id="pr-iva">${[10, 21].map((v) => `<option value="${v}" ${Number(S_.iva_pct) === v ? 'selected' : ''}>${v} %</option>`).join('')}</select></div><div><label for="pr-val">Válido (días)</label><input type="number" id="pr-val" value="${esc(S_.validez_dias)}" min="1"></div></div>
    <div class="totales" id="pr-tot"></div>
    <label for="pr-pl">Plazo</label><input type="text" id="pr-pl" value="${esc(S_.plazo || '')}" placeholder="Ej.: empezamos la semana del 12 de enero; 4 días de trabajo">
    <label>Forma de pago (% del total con IVA)</label><div id="pagos">${pagos}</div>
    <button type="button" class="btn line full" id="b-plan">Poner la forma de pago recomendada</button>
    <label for="pr-no">Notas para el cliente</label><textarea id="pr-no">${esc(S_.notas || '')}</textarea>
    </fieldset>
    ${bloqueado ? '' : '<button class="btn terra full" type="submit">Guardar</button>'}
  </form>
  ${S_.id ? `<div class="card" style="display:grid;gap:10px">
    ${S_.estado !== 'aceptado' ? `<button class="btn ok full" data-enviarpr="${S_.id}">💬 Enviar al cliente por WhatsApp</button>` : ''}
    <a class="btn line full" href="${esc(enlacePres(S_))}" target="_blank" rel="noopener">Ver como lo ve el cliente (y PDF)</a>
    ${S_.estado === 'aceptado' && !S_.obra_id ? `<button class="btn terra full" data-crearobra="${S_.id}">Crear la obra</button>` : ''}
    ${S_.obra_id ? `<a class="btn line full" href="#ob/${S_.obra_id}">Ir a la obra</a>` : ''}
    ${S_.estado === 'enviado' ? `<button class="btn line full" data-aceptarpr="${S_.id}">El cliente lo ha aceptado (por teléfono o en persona)</button><button class="btn no full" data-rechazarpr="${S_.id}">No lo ha aceptado</button>` : ''}
  </div>` : ''}`;
}

function leerPres(form) {
  const v = (k) => form.querySelector('#' + k).value.trim();
  const partidas = [...form.querySelectorAll('.partida')].map((d) => ({ concepto: d.querySelector('.pa-c').value.trim(), cantidad: Number(d.querySelector('.pa-q').value || 0), unidad: d.querySelector('.pa-u').value.trim() || 'ud', precio: Number(d.querySelector('.pa-p').value || 0) })).filter((x) => x.concepto);
  const pagos = [...form.querySelectorAll('.pago')].map((d) => ({ concepto: d.querySelector('.pg-c').value.trim(), pct: Number(d.querySelector('.pg-p').value || 0) })).filter((x) => x.concepto && x.pct);
  return { cliente: v('pr-cl'), telefono: v('pr-tel') || null, email: v('pr-mail') || null, direccion: v('pr-dir') || null, municipio: v('pr-mu') || null,
    titulo: v('pr-t'), partidas, iva_pct: Number(v('pr-iva')), validez_dias: Number(v('pr-val') || 30), plazo: v('pr-pl') || null, pagos, notas: v('pr-no') || null };
}
function totalesPres() {
  const f = document.getElementById('f-pres'); if (!f) return;
  const p = leerPres(f), base = baseDe(p), tot = totalDe(p), suma = p.pagos.reduce((s, x) => s + x.pct, 0);
  document.getElementById('pr-tot').innerHTML = `<div><span>Base</span><b>${eur2(base)}</b></div><div><span>IVA ${p.iva_pct} %</span><b>${eur2(tot - base)}</b></div><div class="t"><span>Total</span><b>${eur2(tot)}</b></div>${suma !== 100 && p.pagos.length ? `<p class="err">Los pagos suman ${suma} %, deberían sumar 100 %.</p>` : ''}`;
}

async function guardarPres(form, { silencio = false } = {}) {
  const id = form.dataset.id ? Number(form.dataset.id) : null;
  const fila = leerPres(form);
  if (!fila.partidas.length) { toast('Añade al menos una partida'); return null; }
  if (fila.pagos.length && fila.pagos.reduce((s, x) => s + x.pct, 0) !== 100) { toast('Los pagos tienen que sumar 100 %'); return null; }
  if (!id && form.dataset.op) fila.oportunidad_id = Number(form.dataset.op);
  const r = id ? await sb.from('presupuestos').update(fila).eq('id', id).select().single() : await sb.from('presupuestos').insert(fila).select().single();
  if (r.error) { toast('Error: ' + r.error.message); return null; }
  if (!silencio) toast('Guardado');
  await cargar(); if (!id) location.hash = 'pr/' + r.data.id; pintar();
  return r.data;
}

async function enviarPres(id) {
  const f = document.getElementById('f-pres');
  const pr = f ? await guardarPres(f, { silencio: true }) : S.pres.find((p) => p.id === id);
  if (!pr) return;
  const { error } = await sb.from('presupuestos').update({ estado: 'enviado', enviado_at: new Date().toISOString() }).eq('id', id);
  if (error) return toast('Error: ' + error.message);
  if (pr.oportunidad_id) await sb.from('oportunidades').update({ estado: 'presupuesto', importe_presupuesto: baseDe(pr), proximo_paso: 'Llamar para ver si acepta el presupuesto', proximo_fecha: sumaDias(hoyDia(), 5) }).eq('id', pr.oportunidad_id);
  const txt = `Hola ${pr.cliente.split(' ')[0]}! Te pasamos el presupuesto de ${pr.titulo}: ${enlacePres(pr)}\nAhí lo puedes ver, guardar en PDF y aceptarlo con un clic. Cualquier duda, nos dices. Llorenç y David · Mans a l'Obra`;
  window.open(pr.telefono ? `${waLink(pr.telefono)}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank');
  await cargar(); pintar();
}



// ---------------------------------------------------------------- Contactar clients nous (manual de Cronoshare)
S.msgLang = 'es';
function obraParecida(o) {
  const t = norm((o.servicio || '') + ' ' + (o.resumen || ''));
  if (/pint|fris|mobl|muebl|munt|mont|lowcost|barat/.test(t)) return { url: SITE + '/obras/#posada-a-punt', ca: 'un pis que vam posar a punt a Castellar del Vallès', es: 'un piso que pusimos a punto en Castellar del Vallès' };
  if (/bany|bano|cuin|coci|integr|pis|piso|refor|terra|suelo|parquet|pladur/.test(t)) return { url: SITE + '/obras/#pis-sabadell', ca: 'un pis sencer que vam reformar a Sabadell', es: 'un piso entero que reformamos en Sabadell' };
  return { url: SITE + '/obras/', ca: 'obres nostres', es: 'obras nuestras' };
}
function plantillas(o) {
  const ca = S.msgLang === 'ca';
  const nom = (o.nombre || '').split(' ')[0];
  const yo = S.nombre || (ca ? 'en Llorenç' : 'Llorenç');
  const serv = (o.servicio || (ca ? 'la teva reforma' : 'tu reforma')).toLowerCase();
  const lloc = o.municipio ? (ca ? ` a ${o.municipio}` : ` en ${o.municipio}`) : '';
  const preu = o.precio_min ? (ca ? ` Perquè te'n facis una idea, una feina així sol anar de ${eurF(o.precio_min)} a ${eurF(o.precio_max)} + IVA, segons l'estat i les qualitats.` : ` Para que te hagas una idea, un trabajo así suele ir de ${eurF(o.precio_min)} a ${eurF(o.precio_max)} + IVA, según el estado y las calidades.`) : '';
  const par = obraParecida(o);
  return {
    primer: ca
      ? `Hola ${nom}! Sóc ${yo}, de Mans a l'Obra. Hem vist que vols fer ${serv}${lloc}. Ho fem tot nosaltres, en Llorenç i en David, sense intermediaris.${preu}\n\nEt va bé que passem a veure-ho, gratis i sense compromís? Així et donem el pressupost per partides i amb dates. Si vols, abans ens pots enviar unes fotos per aquí.`
      : `¡Hola ${nom}! Soy ${yo}, de Mans a l'Obra. Hemos visto que quieres hacer ${serv}${lloc}. Lo hacemos todo nosotros, Llorenç y David, sin intermediarios.${preu}\n\n¿Te va bien que pasemos a verlo, gratis y sin compromiso? Así te damos el presupuesto por partidas y con fechas. Si quieres, antes nos puedes mandar unas fotos por aquí.`,
    seguimiento: ca
      ? `Hola ${nom}, sóc ${yo} de Mans a l'Obra 🙂 T'escrivia per ${serv}. Per si t'ajuda a decidir, aquí tens fotos d'abans i després de ${par.ca}: ${par.url}\n\nVols que passem a veure-ho aquesta setmana?`
      : `Hola ${nom}, soy ${yo} de Mans a l'Obra 🙂 Te escribía por ${serv}. Por si te ayuda a decidir, aquí tienes fotos de antes y después de ${par.es}: ${par.url}\n\n¿Quieres que pasemos a verlo esta semana?`,
    fotos: ca
      ? `${nom}, et passo fotos d'abans i després de ${par.ca}, perquè vegis com treballem: ${par.url}`
      : `${nom}, te paso fotos de antes y después de ${par.es}, para que veas cómo trabajamos: ${par.url}`,
    asunto: ca ? `La teva reforma: ${serv} · Mans a l'Obra` : `Tu reforma: ${serv} · Mans a l'Obra`,
    firma: `\n\n${yo} · Mans a l'Obra\nWhatsApp 747 015 239 · www.mansalobra.com`,
  };
}
function horaBuena() { const h = new Date().getHours(); return h >= 9 && h < 22; }
function bloqueContacto(o) {
  if (!['nuevo', 'contactado', 'visita', 'presupuesto'].includes(o.estado)) return '';
  const pref = o.prefiere || (o.telefono ? 'whatsapp' : 'email');
  const orden = { whatsapp: ['whatsapp', 'telefono', 'email'], telefono: ['telefono', 'whatsapp', 'email'], email: ['email', 'whatsapp', 'telefono'] }[pref];
  const tiene = { whatsapp: !!o.telefono, telefono: !!o.telefono, email: !!o.email };
  const btn = {
    whatsapp: `<button class="btn ${orden[0] === 'whatsapp' ? 'terra' : 'line'} full" data-cmsg="primer" data-op="${o.id}">💬 Primer mensaje por WhatsApp</button>`,
    telefono: `<a class="btn ${orden[0] === 'telefono' ? 'terra' : 'line'} full" href="tel:${digitos(o.telefono)}" data-cllam="${o.id}">📞 Llamar</a>`,
    email: `<button class="btn ${orden[0] === 'email' ? 'terra' : 'line'} full" data-cmail="${o.id}">✉️ Email de presentación</button>`,
  };
  const ca = S.msgLang === 'ca';
  return `<div class="card contactar">
    <div class="meta" style="justify-content:space-between"><b style="font-size:16px">Contactar</b>
      <div class="seg g2" role="group" aria-label="Idioma de los mensajes" style="margin:0;width:auto"><button data-mlang="es" aria-pressed="${!ca}">ES</button><button data-mlang="ca" aria-pressed="${ca}">CA</button></div></div>
    ${horaBuena() ? '' : '<div class="comentario auto">🌙 Ahora no es buena hora: llama o escribe entre las 9 y las 22 h. Déjalo para mañana a primera hora.</div>'}
    ${o.estado === 'nuevo' ? `<p class="muted" style="margin:6px 0 10px;font-size:14px">Cuanto antes, mejor: la mayoría elige empresa el mismo día que la contactan.${o.prefiere ? ` Prefiere <b>${esc(PREFIERE[o.prefiere])}</b>: empieza por ahí.` : ''}</p>` : ''}
    <div style="display:grid;gap:8px">${orden.filter((k) => tiene[k]).map((k) => btn[k]).join('')}
      ${o.telefono && o.estado !== 'nuevo' ? `<button class="btn line full" data-cmsg="seguimiento" data-op="${o.id}">🔁 Seguimiento (si no contesta en 24 h)</button><button class="btn line full" data-cmsg="fotos" data-op="${o.id}">📸 Fotos de una obra parecida</button>` : ''}</div>
    <details class="comentario" style="margin-top:10px"><summary><b>Guion para la llamada</b></summary><ol style="margin:8px 0 0;padding-left:20px">
      <li>«Hola ${esc((o.nombre || '').split(' ')[0])}, soy ${esc(S.nombre || '')} de Mans a l'Obra, te llamo por ${esc((o.servicio || 'tu reforma').toLowerCase())}. ¿Te pillo bien?». Si no, pregunta a qué hora y vuelve a llamar 5-10 minutos después.</li>
      <li>Escucha y apunta: qué quiere exactamente, medidas aproximadas, estado actual, calidades, para cuándo lo quiere y si ya lo ha visto otra empresa.</li>
      <li>Da una horquilla de precio aunque falten datos${o.precio_min ? ` (la calculadora dice ${eurF(o.precio_min)}–${eurF(o.precio_max)} + IVA)` : ''}: transmite que sabéis de qué va.</li>
      <li>Propón la visita gratis con día y hora concretos, y cuenta lo que os diferencia: lo hacéis todo vosotros, fecha por escrito y ningún extra sin su sí.</li>
      <li>Si dice que es caro: pregunta qué le preocupa. No bajes el precio a cambio de nada; ofrece otra calidad o quitar alguna partida.</li>
      <li>Al colgar, mándale un WhatsApp confirmando la visita y apunta aquí lo que habéis hablado.</li></ol></details>
    <p class="muted" style="margin:10px 0 0;font-size:13px">Si no contesta: un intento más por otro medio a las 3-4 h y otro al día siguiente. No más de 2 rondas: no hay que agobiar.</p>
  </div>`;
}
async function enviarContacto(id, tipo) {
  const o = S.ops.find((x) => x.id === id); if (!o) return;
  const t = plantillas(o);
  const hoy = hoyDia();
  const reg = {
    primer: { texto: 'Primer mensaje por WhatsApp (plantilla)', paso: 'Si no contesta en 3-4 h: llamar', fecha: hoy, estado: o.estado === 'nuevo' ? 'contactado' : o.estado },
    seguimiento: { texto: 'Mensaje de seguimiento por WhatsApp', paso: 'Último intento: llamar', fecha: sumaDias(hoy, 2), estado: o.estado },
    fotos: { texto: 'Le he pasado fotos de una obra parecida', paso: o.proximo_paso || 'Proponer día para la visita', fecha: o.proximo_fecha || sumaDias(hoy, 1), estado: o.estado },
    email: { texto: 'Email de presentación', paso: 'Si no contesta en 24 h: WhatsApp o llamada', fecha: sumaDias(hoy, 1), estado: o.estado === 'nuevo' ? 'contactado' : o.estado },
  }[tipo];
  if (tipo === 'email') location.href = `mailto:${o.email}?subject=${encodeURIComponent(t.asunto)}&body=${encodeURIComponent(t.primer + t.firma)}`;
  else window.open(`${waLink(o.telefono)}?text=${encodeURIComponent(t[tipo])}`, '_blank');
  const { error } = await sb.rpc('registrar_oportunidad', { p_id: id, p_canal: tipo === 'email' ? 'email' : 'whatsapp', p_texto: reg.texto, p_estado: reg.estado,
    p_proximo_paso: reg.paso, p_proximo_fecha: reg.fecha, p_visita: null, p_importe: null, p_motivo: null });
  if (error) return toast('Error: ' + error.message);
  delete S.opev[id]; await cargar(); pintar(); toast('Apuntado en el historial');
}

// ---------------------------------------------------------------- Pressupost amb IA (fotos + veu)
S.ia = { fotos: [], texto: '', idioma: 'es-ES', grabando: false, ocupado: false, paso: '' };
let dictado = null;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

function vistaIA(opId) {
  const op = S.ops.find((o) => o.id === opId) || {};
  const I = S.ia;
  if (I.op !== opId) { Object.assign(I, { op: opId, fotos: [], texto: '', cl: op.nombre || '', tel: op.telefono || '', mu: op.municipio || '', dir: op.direccion || '' }); }
  const thumbs = I.fotos.map((f, i) => `<div class="iaf"><img src="${f.url}" alt="Foto ${i + 1}"><button type="button" class="mini" data-iadel="${i}" aria-label="Quitar foto ${i + 1}">✕</button></div>`).join('');
  return `<p><a href="${opId ? '#op/' + opId : '#operaciones'}">← Volver</a></p>
  <h2>Presupuesto con IA</h2>
  <p class="muted">Haz fotos, explica el trabajo hablando y en un minuto tienes el presupuesto por partidas, con fechas según vuestra agenda. Lo revisas y lo mandas.</p>
  ${I.ocupado ? `<div class="card iabusy"><div class="spin" aria-hidden="true"></div><p><b>${esc(I.paso || 'Preparando el presupuesto…')}</b></p><p class="muted">Tarda entre 30 segundos y un minuto y medio. No cierres la app.</p></div>` : `
  <div class="card form">
    <label style="margin-top:0">1 · Fotos de la visita</label>
    <div class="iafs">${thumbs}<label class="iaadd"><input type="file" id="ia-file" accept="image/*" multiple hidden><span>📷<br>Añadir fotos</span></label></div>
    <p class="muted" style="font-size:13px;margin:6px 0 0">Hasta 10. Cuantas más estancias y detalles (tuberías, suelo, paredes), mejor.</p>

    <label for="ia-txt">2 · Explica qué hay que hacer</label>
    <div class="iamic">
      ${SR ? `<button type="button" class="btn ${I.grabando ? 'no' : 'terra'} full" id="ia-mic">${I.grabando ? '⏹ Parar' : '🎙️ Explicarlo hablando'}</button>
      <div class="seg g2" role="group" aria-label="Idioma"><button type="button" data-ialang="es-ES" aria-pressed="${I.idioma === 'es-ES'}">Castellano</button><button type="button" data-ialang="ca-ES" aria-pressed="${I.idioma === 'ca-ES'}">Català</button></div>` : '<p class="muted" style="font-size:14px">Toca el cuadro de texto y usa el 🎙️ del teclado para dictar.</p>'}
    </div>
    <textarea id="ia-txt" rows="7" placeholder="Ej.: baño de 2 por 2 metros. Quitar la bañera y poner plato de ducha de 120 con mampara. Alicatar hasta el techo, cambiar inodoro y lavabo con mueble. Calidad media. El cliente quiere empezar en enero.">${esc(I.texto)}</textarea>
    ${I.grabando ? '<p class="muted" style="margin:6px 0 0">Escuchando… habla con normalidad: medidas, qué se quita, qué se pone, calidades y cuándo lo quieren.</p>' : ''}

    <label>3 · Cliente</label>
    <div class="dos"><input type="text" id="ia-cl" placeholder="Nombre" value="${esc(I.cl)}"><input type="text" id="ia-tel" inputmode="tel" placeholder="Teléfono" value="${esc(I.tel)}"></div>
    <div class="dos"><input type="text" id="ia-dir" placeholder="Dirección" value="${esc(I.dir)}"><input type="text" id="ia-mu" placeholder="Municipio" value="${esc(I.mu)}"></div>

    <button class="btn terra full" id="ia-go" style="margin-top:16px">✨ Hacer el presupuesto</button>
  </div>`}`;
}

function iaGuardarCampos() {
  const g = (id) => { const el = document.getElementById(id); return el ? el.value : null; };
  const I = S.ia;
  if (g('ia-txt') !== null) I.texto = g('ia-txt');
  if (g('ia-cl') !== null) { I.cl = g('ia-cl'); I.tel = g('ia-tel'); I.dir = g('ia-dir'); I.mu = g('ia-mu'); }
}

function iaDictar(destino, alAcabar) {
  if (!SR) return toast('Este móvil no deja dictar aquí: usa el 🎙️ del teclado');
  if (dictado) { dictado.parar = true; dictado.rec.stop(); return; }
  const rec = new SR();
  rec.lang = S.ia.idioma; rec.continuous = true; rec.interimResults = true;
  const el = () => document.getElementById(destino);
  const base = (el() && el().value ? el().value.trim() + ' ' : '');
  let fijo = '';
  dictado = { rec, parar: false };
  rec.onresult = (e) => {
    let prov = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) fijo += t.trim() + ' '; else prov += t;
    }
    const v = base + fijo + prov;
    if (el()) el().value = v;
    if (destino === 'ia-txt') S.ia.texto = v;
  };
  rec.onerror = (e) => { if (e.error === 'not-allowed') toast('Da permiso al micrófono para poder dictar'); };
  rec.onend = () => {
    if (dictado && !dictado.parar) { try { rec.start(); return; } catch (_) { /* continua */ } }
    dictado = null; alAcabar && alAcabar();
  };
  try { rec.start(); } catch (e) { dictado = null; toast('No se ha podido usar el micrófono'); }
}

function montarIA() {
  const f = document.getElementById('ia-file');
  if (f) f.onchange = () => {
    iaGuardarCampos();
    for (const file of [...f.files].slice(0, 10 - S.ia.fotos.length)) S.ia.fotos.push({ file, url: URL.createObjectURL(file) });
    pintar();
  };
  document.querySelectorAll('[data-iadel]').forEach((b) => b.onclick = () => { iaGuardarCampos(); S.ia.fotos.splice(Number(b.dataset.iadel), 1); pintar(); });
  document.querySelectorAll('[data-ialang]').forEach((b) => b.onclick = () => { iaGuardarCampos(); S.ia.idioma = b.dataset.ialang; pintar(); });
  const t = document.getElementById('ia-txt');
  if (t) t.oninput = () => { S.ia.texto = t.value; };
  const mic = document.getElementById('ia-mic');
  if (mic) mic.onclick = () => {
    iaGuardarCampos();
    if (S.ia.grabando) { S.ia.grabando = false; if (dictado) { dictado.parar = true; dictado.rec.stop(); } pintar(); return; }
    S.ia.grabando = true; pintar();
    iaDictar('ia-txt', () => { S.ia.grabando = false; if (ruta().startsWith('pr/ia')) pintar(); });
  };
  const go = document.getElementById('ia-go');
  if (go) go.onclick = iaCrear;
}

async function iaCrear() {
  iaGuardarCampos();
  const I = S.ia;
  if (dictado) { dictado.parar = true; dictado.rec.stop(); I.grabando = false; }
  if (!I.fotos.length && !I.texto.trim()) return toast('Pon al menos unas fotos o la explicación');
  I.ocupado = true; I.paso = I.fotos.length ? 'Subiendo las fotos…' : 'Preparando el presupuesto…'; pintar();
  try {
    const carpeta = `visitas/${new Date().toISOString().slice(0, 10)}-${Math.random().toString(36).slice(2, 8)}`;
    const rutas = I.fotos.length ? await subirFotos('obras', carpeta, I.fotos.map((x) => x.file)) : [];
    I.paso = 'La IA está mirando las fotos y haciendo las partidas…'; pintar();
    const { data, error } = await sb.functions.invoke('presupuesto-ia', { body: { accion: 'crear', fotos: rutas, texto: I.texto, cliente: I.cl, telefono: I.tel, direccion: I.dir, municipio: I.mu, oportunidad_id: I.op || null } });
    const err = error ? (await error.context?.json?.().catch(() => null))?.error || error.message : data && data.error;
    if (err) throw new Error(err);
    I.fotos.forEach((x) => URL.revokeObjectURL(x.url));
    Object.assign(I, { fotos: [], texto: '', ocupado: false, op: undefined });
    await cargar();
    toast('Presupuesto hecho: revísalo');
    location.hash = 'pr/' + data.id;
  } catch (e) {
    I.ocupado = false; pintar();
    toast('No se ha podido: ' + (e.message || e));
  }
}

function bloqueIA(pr) {
  const ia = pr.ia; if (!ia) return '';
  const li = (a) => (a || []).map((x) => `<li>${esc(x)}</li>`).join('');
  const fases = (ia.fases || []).map((f) => `<div class="fila" style="padding:8px 0"><span><b>${esc(f.nombre)}</b><small>${f.desde ? esc(diaCorto(f.desde)) : ''}${f.hasta && f.hasta !== f.desde ? ' → ' + esc(diaCorto(f.hasta)) : ''}${f.quien ? ' · ' + esc(f.quien) : ''}</small></span></div>`).join('');
  return `<div class="card iacard">
    <p style="margin-top:0"><b>✨ Hecho con IA: revísalo antes de enviarlo</b></p>
    ${ia.resumen ? `<p>${esc(ia.resumen)}</p>` : ''}
    ${(ia.preguntas || []).length ? `<div class="comentario auto"><b>Confirma antes de enviar</b><ul>${li(ia.preguntas)}</ul></div>` : ''}
    ${(ia.supuestos || []).length ? `<details class="comentario"><summary><b>Lo que ha supuesto (${ia.supuestos.length})</b></summary><ul>${li(ia.supuestos)}</ul></details>` : ''}
    ${fases ? `<details class="comentario" open><summary><b>Calendario propuesto${ia.fecha_inicio ? ': ' + esc(diaCorto(ia.fecha_inicio)) + (ia.fecha_fin ? ' → ' + esc(diaCorto(ia.fecha_fin)) : '') : ''}</b></summary><div class="lista" style="margin-top:6px">${fases}</div></details>` : ''}
    ${(ia.materiales || []).length ? `<details class="comentario"><summary><b>Materiales a pedir (${ia.materiales.length})</b></summary><ul>${li(ia.materiales)}</ul></details>` : ''}
    ${(pr.fotos || []).length ? `<div class="iafs" id="ia-fotos-pr">${pr.fotos.map((r) => `<div class="iaf"><img data-foto="${esc(r)}" alt="Foto de la visita"></div>`).join('')}</div>` : ''}
    ${pr.estado !== 'aceptado' ? `<form id="f-iaaj" class="form" data-id="${pr.id}" style="margin-top:12px">
      <label for="iaaj-t" style="margin-top:0">Pídele cambios a la IA</label>
      ${SR ? '<button type="button" class="btn line full" id="iaaj-mic">🎙️ Decirlo hablando</button>' : ''}
      <textarea id="iaaj-t" rows="3" placeholder="Ej.: quita la mampara, la pone el cliente · sube la pintura a calidad alta · empezamos el 18 de enero"></textarea>
      <button class="btn terra full" type="submit" id="iaaj-go">✨ Aplicar cambios</button></form>` : ''}
  </div>`;
}

function montarIAPres() {
  const fotos = [...document.querySelectorAll('img[data-foto]')];
  if (fotos.length) firmar('obras', fotos.map((i) => i.dataset.foto)).then(() => fotos.forEach((i) => { const u = urlFoto['obras:' + i.dataset.foto]; if (u) { i.src = u; i.onclick = () => window.open(u, '_blank'); } }));
  const mic = document.getElementById('iaaj-mic');
  if (mic) mic.onclick = () => { const on = !!dictado; mic.textContent = on ? '🎙️ Decirlo hablando' : '⏹ Parar'; iaDictar('iaaj-t', () => { mic.textContent = '🎙️ Decirlo hablando'; }); };
  const f = document.getElementById('f-iaaj');
  if (f) f.onsubmit = async (e) => {
    e.preventDefault();
    if (dictado) { dictado.parar = true; dictado.rec.stop(); }
    const texto = document.getElementById('iaaj-t').value.trim();
    if (!texto) return toast('Escribe o di qué hay que cambiar');
    const b = document.getElementById('iaaj-go'); b.disabled = true; b.textContent = 'La IA está cambiándolo… (30-60 s)';
    const { data, error } = await sb.functions.invoke('presupuesto-ia', { body: { accion: 'ajustar', id: Number(f.dataset.id), texto } });
    const err = error ? (await error.context?.json?.().catch(() => null))?.error || error.message : data && data.error;
    if (err) { b.disabled = false; b.textContent = '✨ Aplicar cambios'; return toast('No se ha podido: ' + err); }
    document.activeElement && document.activeElement.blur();
    await cargar(); pintar(); toast('Cambiado: revísalo');
  };
}

// ---------------------------------------------------------------- Despeses
function filaGasto(g) {
  const ob = g.obra_id ? S.obras.find((o) => o.id === g.obra_id) : null;
  return `<div class="fila"><span><b>${esc(g.proveedor || g.concepto || 'Gasto')}</b><small>${esc([diaCorto(g.fecha), CAT_G[g.categoria], ob ? ob.titulo : 'Sin obra', g.origen === 'correo' ? 'del correo' : ''].filter(Boolean).join(' · '))}</small>${g.concepto && g.proveedor ? `<small>${esc(g.concepto)}</small>` : ''}</span>
    <span class="dcha"><b>${eur2(g.total ?? g.base)}</b>${g.foto ? `<button class="mini" data-vertiq="${esc(g.foto)}">Tique</button>` : ''}${g.enlace ? `<a class="mini" href="${esc(g.enlace)}" target="_blank" rel="noopener">PDF</a>` : ''}</span></div>`;
}
function vistaGasto(obraId) {
  return `<p><a href="${obraId ? '#ob/' + obraId : '#administracion'}">← Volver</a></p><h2>Apuntar gasto</h2>
  <form id="f-gasto" class="card form">
    <label class="btn line full fotobtn">📷 Foto del tique o factura<input type="file" id="ga-f" accept="image/*" capture="environment" hidden></label>
    <p class="muted" id="ga-nf" style="margin:0;font-size:14px"></p>
    <div class="dos"><div><label for="ga-fe">Fecha</label><input type="date" id="ga-fe" value="${esc(hoyDia())}"></div><div><label for="ga-t">Total pagado (con IVA)</label><input type="number" id="ga-t" required inputmode="decimal" step="0.01" min="0"></div></div>
    <label for="ga-p">Dónde (tienda o proveedor)</label><input type="text" id="ga-p" placeholder="Leroy Merlin, Bricomart…">
    <label for="ga-c">Qué es</label><input type="text" id="ga-c" placeholder="Azulejo, cola, tornillería…">
    <div class="dos"><div><label for="ga-cat">Tipo</label><select id="ga-cat">${Object.keys(CAT_G).map((k) => `<option value="${k}">${CAT_G[k]}</option>`).join('')}</select></div>
    <div><label for="ga-o">Obra</label><select id="ga-o"><option value="">Sin obra</option>${S.obras.filter((o) => o.estado !== 'cancelada').map((o) => `<option value="${o.id}" ${o.id === obraId ? 'selected' : ''}>${esc(o.titulo)} · ${esc(o.cliente || '')}</option>`).join('')}</select></div></div>
    <button class="btn terra full" type="submit">Guardar gasto</button></form>`;
}
async function guardarGasto(form) {
  const v = (k) => form.querySelector('#' + k).value.trim();
  const b = form.querySelector('button[type=submit]'); b.disabled = true;
  try {
    const f = form.querySelector('#ga-f').files;
    const fotos = f && f.length ? await subirFotos('tiquets', v('ga-fe').slice(0, 7), f) : [];
    const total = Number(v('ga-t'));
    const { error } = await sb.from('gastos').insert({ fecha: v('ga-fe'), total, proveedor: v('ga-p') || null, concepto: v('ga-c') || null, categoria: v('ga-cat'), obra_id: v('ga-o') ? Number(v('ga-o')) : null, foto: fotos[0] || null });
    if (error) throw error;
    toast('Gasto guardado'); await cargar(); location.hash = v('ga-o') ? 'ob/' + v('ga-o') : 'administracion';
  } catch (e) { toast('Error: ' + e.message); } finally { b.disabled = false; }
}

// ---------------------------------------------------------------- Admin
function vistaAdmin() {
  const v = S.avista;
  const seg = `<div class="seg g2" role="group" aria-label="Vista"><button data-av="pres" aria-pressed="${v === 'pres'}">Presupuestos</button><button data-av="cob" aria-pressed="${v === 'cob'}">Cobros</button><button data-av="gas" aria-pressed="${v === 'gas'}">Gastos</button><button data-av="num" aria-pressed="${v === 'num'}">Números</button></div>`;
  let c = '';
  if (v === 'pres') {
    c = S.pres.length ? `<div class="lista">${S.pres.map(filaPres).join('')}</div>` : '<div class="vacio">Aún no hay presupuestos. Se hacen desde la ficha de un cliente (Clientes → cliente → Hacer presupuesto) o aquí.</div>';
    c += `<a class="btn terra full iabtn" href="#pr/ia" style="margin-top:14px">✨ Presupuesto con IA</a><a class="btn line full" href="#pr/nuevo" style="margin-top:8px">+ Presupuesto a mano</a>`;
  } else if (v === 'cob') {
    const pend = S.cobros.filter((x) => !x.cobrado_at).sort((a, b) => (a.vence || '9999').localeCompare(b.vence || '9999'));
    const fila = (x) => { const ob = S.obras.find((o) => o.id === x.obra_id) || {}; const tarde = x.vence && x.vence < hoyDia();
      return `<div class="fila"><span><b>${esc(ob.cliente || ob.titulo || '')} · ${esc(x.concepto)}</b><small class="${tarde ? 'tarde' : ''}">${eur2(x.importe)}${x.vence ? ' · vence ' + esc(diaCorto(x.vence)) : ''}</small></span><button class="mini ok" data-cobrar="${x.id}">Cobrado</button></div>`; };
    c = `<p class="muted">Pendiente de cobrar: <b>${eur2(pend.reduce((s, x) => s + Number(x.importe), 0))}</b></p>` + (pend.length ? `<div class="lista">${pend.map(fila).join('')}</div>` : '<div class="vacio">Todo cobrado 👌</div>');
  } else if (v === 'gas') {
    c = `<a class="btn terra full" href="#gasto/nuevo" style="margin-bottom:12px">+ Apuntar gasto con foto</a>` + (S.gastos.length ? `<div class="lista">${S.gastos.slice(0, 200).map(filaGasto).join('')}</div>` : '<div class="vacio">Sin gastos todavía. Las facturas que lleguen al correo se apuntan solas.</div>');
  } else {
    const meses = {}; const m = (d) => (d || '').slice(0, 7);
    S.cobros.filter((x) => x.cobrado_at).forEach((x) => { (meses[m(x.cobrado_at)] ||= { cob: 0, gas: 0 }).cob += Number(x.importe); });
    S.gastos.forEach((x) => { (meses[m(x.fecha)] ||= { cob: 0, gas: 0 }).gas += Number(x.total ?? x.base ?? 0); });
    const ks = Object.keys(meses).sort().reverse().slice(0, 12);
    const nomM = (k) => new Date(k + '-15').toLocaleDateString('es-ES', { month: 'short', year: 'numeric' });
    const tabla = ks.length ? `<table class="tabla"><thead><tr><th>Mes</th><th>Cobrado</th><th>Gastos</th><th>Queda</th></tr></thead><tbody>${ks.map((k) => `<tr><td>${esc(nomM(k))}</td><td>${eur2(meses[k].cob)}</td><td>${eur2(meses[k].gas)}</td><td><b>${eur2(meses[k].cob - meses[k].gas)}</b></td></tr>`).join('')}</tbody></table>` : '<div class="vacio">Aún no hay movimientos.</div>';
    const obrasM = S.obras.filter((o) => o.estado !== 'cancelada').map((o) => ({ o, n: numerosObra(o) }));
    const comis = S.obras.filter((o) => o.estado === 'terminada' && !o.comision_pagada).map((o) => { const op = S.ops.find((x) => x.id === o.oportunidad_id); const ct = op && op.contacto_id ? S.contactos.find((c) => c.id === op.contacto_id) : null; return ct && ct.comision_pct ? { o, ct, imp: r2(Number(o.importe || 0) * ct.comision_pct / 100) } : null; }).filter(Boolean);
    c = `<h3>Por mes (con IVA)</h3>${tabla}
      <h3>Margen por obra (sin IVA)</h3>${obrasM.length ? `<div class="lista">${obrasM.map(({ o, n }) => `<a class="fila" href="#ob/${o.id}"><span><b>${esc(o.titulo)}</b><small>${esc(o.cliente || '')} · gastos ${eur2(n.gastos)}</small></span><b>${eur2(n.margen)}</b></a>`).join('')}</div>` : '<div class="vacio">Sin obras todavía.</div>'}
      <h3>Comisiones por pagar</h3>${comis.length ? `<div class="lista">${comis.map((x) => `<div class="fila"><span><b>${esc(x.ct.nombre)}</b><small>${esc(x.o.titulo)} · ${x.ct.comision_pct} %</small></span><button class="mini ok" data-compag="${x.o.id}">Pagada ${eur2(x.imp)}</button></div>`).join('')}</div>` : '<p class="muted">Ninguna. Se calculan al terminar una obra que os pasó un colaborador con comisión (se pone en su ficha).</p>'}
      <p class="muted" style="font-size:13px">Las facturas oficiales se hacen con un programa de facturación homologado cuando tengáis NIF; esto es vuestro control del día a día.</p>`;
  }
  return `<h2>Administración</h2>${seg}${c}`;
}

// ---------------------------------------------------------------- Tasques entre socis
const tareasPend = () => S.tareas.filter((t) => t.estado === 'pendiente').sort((a, b) => (a.fecha || '9999').localeCompare(b.fecha || '9999') || b.id - a.id);
function filaTarea(t) {
  const tarde = t.fecha && t.fecha < hoyISO() && t.estado === 'pendiente';
  const nc = S.tcom.filter((c) => c.tarea_id === t.id).length;
  return `<div class="fila tarea"><button class="check ${t.estado === 'hecha' ? 'on' : ''}" data-hecha="${t.id}" data-tes="${t.estado}" aria-label="${t.estado === 'hecha' ? 'Marcar como pendiente' : 'Marcar como hecha'}">✓</button>
    <a href="#ta/${t.id}"><b class="${t.estado === 'hecha' ? 'tachada' : ''}">${esc(t.titulo)}</b><small class="${tarde ? 'tarde' : ''}">${esc(t.owner || 'Sin asignar')}${t.fecha ? ' · ' + esc(diaCorto(t.fecha)) : ''}${nc ? ' · 💬 ' + nc : ''}${t.origen === 'correo' ? ' · del correo' : ''}</small></a></div>`;
}
function bloqueTareas() {
  const mias = tareasPend().filter((t) => t.owner === S.nombre || !t.owner);
  const otro = tareasPend().filter((t) => t.owner && t.owner !== S.nombre);
  return `<h3>Tareas</h3>
    ${mias.length ? `<div class="lista">${mias.slice(0, 8).map(filaTarea).join('')}</div>` : '<div class="vacio">No tienes tareas pendientes.</div>'}
    ${otro.length ? `<p class="muted" style="margin:10px 0 6px">De ${esc(otro[0].owner)}${new Set(otro.map((t) => t.owner)).size > 1 ? ' y otros' : ''} (${otro.length})</p><div class="lista">${otro.slice(0, 5).map(filaTarea).join('')}</div>` : ''}
    <div class="dos" style="margin-top:10px"><a class="btn terra" href="#ta/nueva">+ Tarea</a><a class="btn line" href="#tareas">Ver todas</a></div>`;
}
function vistaTareas() {
  const v = S.tvista;
  const l = v === 'hechas' ? S.tareas.filter((t) => t.estado === 'hecha').sort((a, b) => (b.hecha_at || '').localeCompare(a.hecha_at || ''))
    : tareasPend().filter((t) => v === 'todas' || (v === 'mias' ? t.owner === S.nombre : t.owner !== S.nombre));
  return `<p><a href="#inicio">← Inicio</a></p><h2>Tareas</h2>
    <div class="seg g2" role="group" aria-label="Filtro"><button data-tv="mias" aria-pressed="${v === 'mias'}">Mías</button><button data-tv="otros" aria-pressed="${v === 'otros'}">Del resto</button><button data-tv="todas" aria-pressed="${v === 'todas'}">Todas pendientes</button><button data-tv="hechas" aria-pressed="${v === 'hechas'}">Hechas</button></div>
    ${l.length ? `<div class="lista">${l.slice(0, 300).map(filaTarea).join('')}</div>` : '<div class="vacio">Nada por aquí.</div>'}
    <a class="btn terra full" href="#ta/nueva" style="margin-top:14px">+ Tarea nueva</a>`;
}
function formTarea(t = {}) {
  const def = t.id ? t.owner : S.miembros.find((m) => m.nombre !== S.nombre)?.nombre;
  return `<form id="f-tarea" class="form" data-id="${t.id || ''}">
    <label for="ta-t">Qué hay que hacer</label><input type="text" id="ta-t" required maxlength="200" value="${esc(t.titulo || '')}" placeholder="Ej.: subir el anuncio a Wallapop">
    <label for="ta-d">Detalles (opcional)</label><textarea id="ta-d">${esc(t.detalle || '')}</textarea>
    <label>Quién lo hace</label>
    <div class="seg">${S.miembros.map((m) => `<label><input type="radio" name="owner" value="${esc(m.nombre)}" ${def === m.nombre ? 'checked' : ''}><span>${esc(m.nombre)}${m.nombre === S.nombre ? ' (yo)' : ''}</span></label>`).join('')}<label><input type="radio" name="owner" value="" ${def ? '' : 'checked'}><span>Sin asignar</span></label></div>
    <label for="ta-f">Para cuándo (opcional)</label><input type="date" id="ta-f" value="${esc(t.fecha || '')}">
    <button class="btn terra full" type="submit">${t.id ? 'Guardar' : 'Crear tarea'}</button>
    ${t.id ? '' : '<p class="muted" style="margin:6px 0 0;font-size:14px">Si se la pones a tu socio, le llega un aviso al móvil.</p>'}</form>`;
}
function vistaTarea(id) {
  const t = S.tareas.find((x) => x.id === id);
  if (!t) return S.cargado ? '<p><a href="#tareas">← Tareas</a></p><div class="vacio">Esta tarea ya no existe.</div>' : '';
  const com = S.tcom.filter((c) => c.tarea_id === id);
  return `<p><a href="#tareas">← Tareas</a></p>
  <article class="card">
    <div class="meta"><span class="tag ${t.estado === 'hecha' ? 'ob-terminada' : 'pr-enviado'}">${t.estado === 'hecha' ? 'Hecha' : 'Pendiente'}</span><span>${esc(t.owner || 'Sin asignar')}${t.fecha ? ' · ' + esc(diaCorto(t.fecha)) : ''}</span></div>
    <h4>${esc(t.titulo)}</h4>
    ${t.detalle ? `<div class="comentario">${esc(t.detalle).replace(/\n/g, '<br>').replace(/(https:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')}</div>` : ''}
    <p class="muted" style="font-size:13px;margin:8px 0 0">La creó ${esc(t.autor || '—')} · ${esc(fecha(t.created_at))}</p>
    <button class="btn ${t.estado === 'hecha' ? 'line' : 'ok'} full" style="margin-top:12px" data-hecha="${t.id}" data-tes="${t.estado}">${t.estado === 'hecha' ? 'Volver a abrir' : '✓ Hecha'}</button>
  </article>
  <h3>Conversación</h3>
  ${com.length ? `<div class="chat">${com.map((c) => `<div class="msg ${c.autor === S.nombre ? 'yo' : ''}"><b>${esc(c.autor || '')}</b>${esc(c.texto).replace(/\n/g, '<br>')}<small>${esc(fecha(c.created_at))}</small></div>`).join('')}</div>` : '<p class="muted">Aún no hay mensajes.</p>'}
  <form id="f-tcom" class="card form" data-id="${t.id}"><textarea id="tc-t" required placeholder="Escribe a tu socio…"></textarea><button class="btn terra full" type="submit">Enviar</button></form>
  <details class="card" style="margin-top:16px"><summary><b>Editar tarea</b></summary>${formTarea(t)}</details>
  <button class="btn no full" style="margin-top:12px" data-borrartarea="${t.id}">Borrar tarea</button>`;
}
async function guardarTarea(form) {
  const id = form.dataset.id ? Number(form.dataset.id) : null, v = (k) => form.querySelector('#' + k).value.trim();
  const fila = { titulo: v('ta-t'), detalle: v('ta-d') || null, owner: form.querySelector('input[name=owner]:checked')?.value || null, fecha: v('ta-f') || null };
  const r = id ? await sb.from('tareas').update(fila).eq('id', id).select().single() : await sb.from('tareas').insert(fila).select().single();
  if (r.error) return toast('Error: ' + r.error.message);
  toast(id ? 'Guardado' : (fila.owner && fila.owner !== S.nombre ? 'Tarea creada. Le llega el aviso a ' + fila.owner : 'Tarea creada'));
  await cargar(); location.hash = 'ta/' + r.data.id; pintar();
}

// ---------------------------------------------------------------- Agenda (app + calendari de Google)
async function cargarGoogle() {
  if (S.gcal !== null) return;
  S.gcal = [];
  const { data, error } = await sb.functions.invoke('calendario?google=1', { method: 'GET' }).catch((e) => ({ error: e }));
  S.gcal = !error && data && data.eventos ? data.eventos : [];
  S.gcalOk = !!(data && data.configurado);
  if (ruta() === 'operaciones' && S.ovista === 'cal' && !editando()) pintar();
}
function agendaDia(d) {
  const it = [];
  S.ops.filter((o) => o.visita_fecha && o.visita_fecha.slice(0, 10) === d && o.estado !== 'perdido').forEach((o) => it.push({ h: new Date(o.visita_fecha).toTimeString().slice(0, 5), html: `<a href="#op/${o.id}">Visita: ${esc(o.nombre)}<small>${esc([o.servicio, o.municipio, o.responsable].filter(Boolean).join(' · '))}</small></a>` }));
  S.dias.filter((x) => x.fecha === d).forEach((x) => { const ob = S.obras.find((o) => o.id === x.obra_id); if (ob) it.push({ h: '', html: `<a href="#ob/${ob.id}">Obra: ${esc(ob.titulo)}<small>${esc((x.quien || []).join(' y ') || 'Sin asignar')}${x.nota ? ' · ' + esc(x.nota) : ''}</small></a>` }); });
  S.obras.filter((o) => o.fecha_fin_prevista === d && !['terminada', 'cancelada'].includes(o.estado)).forEach((o) => it.push({ h: '', html: `<a href="#ob/${o.id}">Entrega: ${esc(o.titulo)}<small>${esc(o.cliente || '')}</small></a>` }));
  S.tareas.filter((t) => t.fecha === d && t.estado === 'pendiente').forEach((t) => it.push({ h: '', html: `<a href="#ta/${t.id}">Tarea: ${esc(t.titulo)}<small>${esc(t.owner || 'Sin asignar')}</small></a>` }));
  (S.gcal || []).filter((e) => (e.dia || (e.inicio && new Date(e.inicio).toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' }))) === d).forEach((e) => it.push({ h: e.inicio ? new Date(e.inicio).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' }) : '', html: `<span class="gcal">${esc(e.titulo)}<small>Google Calendar${e.lugar ? ' · ' + esc(e.lugar) : ''}</small></span>` }));
  return it.sort((a, b) => (a.h || '00').localeCompare(b.h || '00'));
}
function vistaAgenda() {
  cargarGoogle();
  const dias = []; for (let i = 0; i < 21; i++) dias.push(sumaDias(hoyDia(), i));
  const filas = dias.map((d) => {
    const it = agendaDia(d), finde = [0, 6].includes(new Date(d + 'T12:00').getDay());
    if (!it.length && finde) return '';
    return `<div class="dia ${d === hoyDia() ? 'hoy' : ''}"><b>${esc(d === hoyDia() ? 'Hoy' : diaCorto(d))}</b><div>${it.length ? it.map((x) => `<div class="ev">${x.h ? `<i>${esc(x.h)}</i>` : ''}${x.html}</div>`).join('') : '<span class="muted">Libre</span>'}</div></div>`;
  }).join('');
  return `<div class="card cal">${filas}</div>
    <p class="muted" style="font-size:14px">Visitas, días de obra, entregas y tareas${S.gcalOk ? ', más el calendario de Google «Mans a l\'obra»' : ''}. Para verlo también en el calendario del móvil: <a href="#ajustes">Ajustes → Calendario</a>.</p>`;
}

function ruta() { return (location.hash || '#inicio').slice(1); }

function pintar() {
  const r = ruta();
  const area = r.startsWith('p/') ? null : (r.startsWith('ct/') || r.startsWith('op/')) ? 'clientes' : (r.startsWith('ta/') || r === 'tareas') ? 'inicio' : (r.startsWith('ob/') || r.startsWith('pr/ia')) ? 'operaciones' : (r.startsWith('pr/') || r.startsWith('gasto/')) ? 'administracion' : r.startsWith('material') ? 'marketing' : r;
  let cuerpo;
  if (r.startsWith('p/')) cuerpo = vistaPropuesta(r.slice(2));
  else if (r === 'ct/nuevo') cuerpo = vistaNuevoCt();
  else if (r === 'operaciones') cuerpo = vistaObras();
  else if (r === 'tareas') cuerpo = vistaTareas();
  else if (r === 'ta/nueva') cuerpo = `<p><a href="#tareas">← Tareas</a></p><h2>Tarea nueva</h2><div class="card">${formTarea()}</div>`;
  else if (r.startsWith('ta/')) cuerpo = vistaTarea(Number(r.slice(3)));
  else if (r === 'administracion') cuerpo = vistaAdmin();
  else if (r === 'ob/nueva') cuerpo = `<p><a href="#operaciones">← Obras</a></p><h2>Obra nueva</h2><div class="card">${formObra()}</div>`;
  else if (r.startsWith('ob/')) cuerpo = vistaObra(Number(r.slice(3)));
  else if (r === 'pr/ia') cuerpo = vistaIA(null);
  else if (r.startsWith('pr/ia/')) cuerpo = vistaIA(Number(r.slice(6)));
  else if (r === 'pr/nuevo') cuerpo = vistaPres(null, null);
  else if (r.startsWith('pr/nuevo/')) cuerpo = vistaPres(null, Number(r.slice(9)));
  else if (r.startsWith('pr/')) cuerpo = vistaPres(Number(r.slice(3)));
  else if (r.startsWith('gasto/nuevo')) cuerpo = vistaGasto(r.split('/')[2] ? Number(r.split('/')[2]) : null);
  else if (r === 'op/nuevo') cuerpo = `<p><a href="#clientes">← Clientes</a></p><h2>Nuevo cliente</h2>${bloqueCaptura()}<div class="card">${S.cap.res ? '<p style="margin-top:0"><b>✨ Rellenado con IA:</b> revísalo y pulsa «Añadir cliente».</p>' : '<p class="muted" style="margin-top:0">O a mano: alguien que os ha llamado, escrito o que os han recomendado.</p>'}${formOp(S.cap.res || {})}</div>`;
  else if (r.startsWith('op/')) cuerpo = vistaOp(Number(r.slice(3)));
  else if (r.startsWith('ct/')) cuerpo = vistaContacto(Number(r.slice(3)));
  else if (r === 'clientes') cuerpo = vistaClientes();
  else if (r === 'marketing') cuerpo = vistaMarketing();
  else if (r === 'material') cuerpo = vistaMaterial();
  else if (r === 'material/nueva') cuerpo = vistaMaterialNueva();
  else if (/^material\/\d+\/\d+$/.test(r)) cuerpo = vistaMaterialItem(Number(r.split('/')[1]), Number(r.split('/')[2]));
  else if (r.startsWith('material/')) cuerpo = vistaMaterialObra(Number(r.split('/')[1]));
  else if (r === 'ajustes') cuerpo = vistaAjustes();
  else cuerpo = vistaInicio();
  const n = (a) => { const k = pendientes(a).length + (a === 'clientes' ? S.ops.filter((o) => o.estado === 'nuevo').length : 0); return k ? `<span class="n">${k}</span>` : ''; };
  const tab = (id) => `<a href="#${id}" ${(area || 'inicio') === id ? 'aria-current="page"' : ''}><svg aria-hidden="true"><use href="#i-${id}"/></svg>${AREAS[id].nom}${id === 'inicio' ? '' : n(id)}</a>`;
  $root.innerHTML = `<header class="top"><svg aria-hidden="true"><use href="#logo"/></svg><h1>Mans a l'Obra</h1>
    <button id="b-aj" aria-label="Ajustes">Ajustes</button></header>
    <main>${cuerpo}</main>
    <nav class="tabs" aria-label="Secciones">${Object.keys(AREAS).map(tab).join('')}</nav>`;
  if (r === 'op/nuevo') setTimeout(montarCaptura, 0);
  if (r.startsWith('pr/ia')) setTimeout(montarIA, 0); else if (r.startsWith('pr/')) setTimeout(montarIAPres, 0);
  if ('setAppBadge' in navigator) { const k = pendientes().length; k ? navigator.setAppBadge(k).catch(() => {}) : navigator.clearAppBadge().catch(() => {}); }
}

// ---------------------------------------------------------------- accions
function fechaLarga(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }) + ' a las ' + d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

function localISO(d) { const z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; }

// Sugerencias: a las 9:00 y a las 19:30, que es cuando más gente mira Instagram
function sugerencias() {
  const out = [], ahora = new Date();
  for (let dia = 0; dia < 4 && out.length < 4; dia++) for (const [h, m] of [[9, 0], [19, 30]]) {
    const d = new Date(ahora); d.setDate(d.getDate() + dia); d.setHours(h, m, 0, 0);
    if (d - ahora > 15 * 60000 && out.length < 4) out.push(d);
  }
  return out;
}

function pedirFecha(actual) {
  return new Promise((res) => {
    const d = document.createElement('dialog');
    d.style.cssText = 'border:0;border-radius:16px;padding:18px;width:min(92vw,480px)';
    const ini = actual ? new Date(actual) : sugerencias()[0];
    const hoy = new Date(); const corto = (x) => { const m = new Date(hoy); m.setDate(m.getDate() + 1);
      const dia = x.toDateString() === hoy.toDateString() ? 'Hoy' : x.toDateString() === m.toDateString() ? 'Mañana' : x.toLocaleDateString('es-ES', { weekday: 'long' });
      return dia.charAt(0).toUpperCase() + dia.slice(1) + ' ' + x.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); };
    d.innerHTML = `<form method="dialog"><h4 style="font:800 19px B;margin:0 0 6px">¿Cuándo se publica?</h4>
      <p class="muted" style="margin:0 0 10px;font-size:14px">Se publica sola en Instagram y Facebook a esa hora (con unos minutos de margen).</p>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">${sugerencias().map((x) => `<button type="button" class="btn line" style="flex:1 1 45%" data-fh="${localISO(x)}">${esc(corto(x))}</button>`).join('')}</div>
      <label style="font-size:14px">O elige día y hora<input type="datetime-local" id="f" value="${localISO(ini)}" min="${localISO(new Date(Date.now() + 5 * 60000))}" style="width:100%;margin-top:4px"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px">
      <button class="btn line" value="no">Cancelar</button><button class="btn terra" value="si">Programar</button></div></form>`;
    document.body.appendChild(d); d.showModal();
    d.querySelectorAll("[data-fh]").forEach((b) => b.addEventListener('click', () => { d.querySelector('#f').value = b.dataset.fh; d.querySelectorAll("[data-fh]").forEach((x) => { x.classList.toggle('terra', x === b); x.classList.toggle('line', x !== b); }); }));
    d.addEventListener('close', () => {
      const v = d.querySelector('#f').value; d.remove();
      if (d.returnValue !== 'si' || !v) return res(null);
      res(new Date(v));
    });
  });
}

async function programar(id, actual) {
  const f = await pedirFecha(actual);
  if (!f) return;
  const { error } = await sb.rpc('programar_propuesta', { p_id: id, p_cuando: f.toISOString() });
  if (error) toast(error.message.includes('FECHA_PASADA') ? 'Esa hora ya ha pasado' : error.message.includes('FECHA_LEJANA') ? 'Como mucho, 60 días vista' : error.message.includes('YA_DECIDIDA') ? 'Ya estaba decidida' : 'Error: ' + error.message);
  else toast('Programada: ' + fechaLarga(f.toISOString()));
  await cargar(); pintar();
}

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
  if (b.dataset.prog) return programar(b.dataset.prog, b.dataset.cuando);
  if (b.dataset.desprog) return accion(() => sb.rpc('desprogramar_propuesta', { p_id: b.dataset.desprog }), 'Vuelve a estar pendiente');
  if (b.dataset.f) { S.filtroMk = b.dataset.f; return pintar(); }
  if (b.dataset.est !== undefined) { S.cf.estado = b.dataset.est; return pintar(); }
  if (b.dataset.of !== undefined) { S.of = b.dataset.of; return pintar(); }
  if (b.dataset.cv) { S.cvista = b.dataset.cv; return pintar(); }
  if (b.dataset.ov) { S.ovista = b.dataset.ov; return pintar(); }
  if (b.dataset.tv) { S.tvista = b.dataset.tv; return pintar(); }
  if (b.dataset.hecha) { const h = b.dataset.tes !== 'hecha'; return accion(() => sb.from('tareas').update({ estado: h ? 'hecha' : 'pendiente', hecha_at: h ? new Date().toISOString() : null }).eq('id', b.dataset.hecha), h ? 'Hecha ✓' : 'Vuelve a estar pendiente'); }
  if (b.dataset.borrartarea) { if (b.dataset.seguro !== '1') { b.dataset.seguro = '1'; b.textContent = 'Pulsa otra vez para borrarla'; return; } return (async () => { const { error } = await sb.from('tareas').delete().eq('id', b.dataset.borrartarea); if (error) return toast('Error: ' + error.message); toast('Tarea borrada'); await cargar(); location.hash = 'tareas'; })(); }
  if (b.id === 'b-cal-copiar') return (async () => { try { await navigator.clipboard.writeText(S.enlaceCal); toast('Enlace copiado'); } catch (_) { toast('Mantén pulsado el enlace para copiarlo'); } })();
  if (b.dataset.av) { S.avista = b.dataset.av; return pintar(); }
  if (b.dataset.obest) return accion(() => sb.from('obras').update({ estado: b.dataset.obest, ...(b.dataset.obest === 'terminada' ? { fecha_fin_real: hoyISO() } : {}) }).eq('id', b.dataset.id), 'Estado cambiado');
  if (b.dataset.deldia) return accion(() => sb.from('obra_dias').delete().eq('id', b.dataset.deldia), 'Día quitado');
  if (b.dataset.apx) return accion(() => sb.from('obra_extras').update({ aprobado: true, aprobado_at: new Date().toISOString() }).eq('id', b.dataset.apx), 'Extra aprobado', Number(b.dataset.ob));
  if (b.dataset.mat) { const sig = { pendiente: 'pedido', pedido: 'recibido', recibido: 'pendiente' }[b.dataset.mes]; return accion(() => sb.from('obra_materiales').update({ estado: sig }).eq('id', b.dataset.mat), null, Number(b.dataset.ob)); }
  if (b.dataset.cobrar) return accion(() => sb.from('cobros').update({ cobrado_at: hoyISO() }).eq('id', b.dataset.cobrar), 'Cobro apuntado');
  if (b.dataset.compag) return accion(() => sb.from('obras').update({ comision_pagada: true }).eq('id', b.dataset.compag), 'Comisión pagada');
  if (b.dataset.delpa !== undefined) { b.closest('.partida').remove(); return totalesPres(); }
  if (b.id === 'b-addpa') { const d = document.createElement('div'); d.className = 'partida'; d.innerHTML = `<input type="text" class="pa-c" placeholder="Concepto" aria-label="Concepto"><div class="tres"><input type="number" class="pa-q" value="1" step="0.01" aria-label="Cantidad"><input type="text" class="pa-u" value="ud" aria-label="Unidad"><input type="number" class="pa-p" value="0" step="0.01" aria-label="Precio unidad sin IVA"></div><button type="button" class="mini" data-delpa aria-label="Quitar partida">✕</button>`; document.getElementById('partidas').appendChild(d); d.querySelector('input').focus(); return; }
  if (b.id === 'b-plan') { const f = document.getElementById('f-pres'); const plan = planPagos(totalDe(leerPres(f))); document.getElementById('pagos').innerHTML = plan.map((x, i) => `<div class="dos pago" data-i="${i}"><input type="text" class="pg-c" value="${esc(x.concepto)}" aria-label="Cuándo"><input type="number" class="pg-p" value="${x.pct}" min="0" max="100" aria-label="Porcentaje"></div>`).join(''); return totalesPres(); }
  if (b.dataset.enviarpr) return enviarPres(Number(b.dataset.enviarpr));
  if (b.dataset.matetapa) return matEtapa(Number(b.dataset.id), b.dataset.matetapa);
  if (b.dataset.matborrar) return matBorrar(Number(b.dataset.matborrar), !!b.dataset.ok);
  if (b.dataset.wacol) return enviarWaCol(Number(b.dataset.wacol), b.dataset.tel, !!b.dataset.rec, !!b.dataset.otra);
  if (b.dataset.wares) return respuestaCol(Number(b.dataset.ct), b.dataset.wares);
  if (b.dataset.cmsg) return enviarContacto(Number(b.dataset.op), b.dataset.cmsg);
  if (b.dataset.cmail) return enviarContacto(Number(b.dataset.cmail), 'email');
  if (b.dataset.mlang) { S.msgLang = b.dataset.mlang; return pintar(); }
  if (b.dataset.aceptarpr) return accion(async () => { const r = await sb.from('presupuestos').update({ estado: 'aceptado', aceptado_at: new Date().toISOString(), aceptado_nombre: 'Aceptado de palabra' }).eq('id', b.dataset.aceptarpr); const pr = S.pres.find((p) => p.id === Number(b.dataset.aceptarpr)); if (pr && pr.oportunidad_id) await sb.from('oportunidades').update({ estado: 'aceptado' }).eq('id', pr.oportunidad_id); return r; }, 'Aceptado');
  if (b.dataset.rechazarpr) return accion(() => sb.from('presupuestos').update({ estado: 'rechazado' }).eq('id', b.dataset.rechazarpr), 'Marcado como no aceptado');
  if (b.dataset.crearobra) return (async () => { const { data, error } = await sb.rpc('crear_obra_desde_presupuesto', { p_id: Number(b.dataset.crearobra) }); if (error) return toast('Error: ' + error.message); toast('Obra creada'); await cargar(); location.hash = 'ob/' + data; })();
  if (b.dataset.vertiq) return (async () => { await firmar('tiquets', [b.dataset.vertiq]); window.open(urlFoto['tiquets:' + b.dataset.vertiq], '_blank'); })();
  if (b.id === 'b-push' || b.id === 'b-push2') return activarPush();
  if (b.id === 'b-prueba') return prueba();
  if (b.id === 'b-aj') { location.hash = 'ajustes'; return; }
  if (b.id === 'b-salir') return sb.auth.signOut().then(() => { localStorage.removeItem('mao-push'); pintarLogin(); });
});
$root.addEventListener('submit', (e) => {
  if (e.target.id === 'f-encargo') { e.preventDefault(); encargar(e.target); }
  if (e.target.id === 'f-matobra') { e.preventDefault(); guardarMatObra(); }
  if (e.target.id === 'f-ev') { e.preventDefault(); guardarEvento(e.target); }
  if (e.target.id === 'f-ct') { e.preventDefault(); guardarCt(e.target); }
  if (e.target.id === 'f-opev') { e.preventDefault(); guardarOpEv(e.target); }
  if (e.target.id === 'f-op') { e.preventDefault(); guardarOp(e.target); }
  if (e.target.id === 'f-pres') { e.preventDefault(); guardarPres(e.target); }
  if (e.target.id === 'f-tarea') { e.preventDefault(); guardarTarea(e.target); }
  if (e.target.id === 'f-tcom') { e.preventDefault(); const f = e.target, txt = f.querySelector('#tc-t').value.trim(); if (txt) accion(() => sb.from('tarea_comentarios').insert({ tarea_id: Number(f.dataset.id), texto: txt }), 'Enviado'); }
  if (e.target.id === 'f-gcal') { e.preventDefault(); const u = e.target.querySelector('#gc-u').value.trim(); (async () => { const { error } = await sb.rpc('guardar_calendario_google', { p_url: u }); if (error) return toast(error.message.includes('URL_NO_VALIDA') ? 'Esa dirección no es la «dirección secreta en formato iCal» de Google' : 'Error: ' + error.message); S.gcal = null; S.gcalOk = !!u; toast(u ? 'Calendario de Google conectado' : 'Quitado'); pintar(); })(); }
  if (e.target.id === 'f-gasto') { e.preventDefault(); guardarGasto(e.target); }
  if (e.target.id === 'f-obra') { e.preventDefault(); guardarObra(e.target); }
  if (e.target.id === 'f-obfechas') { e.preventDefault(); const f = e.target; accion(() => sb.from('obras').update({ fecha_inicio: f.querySelector('#ob-ini').value || null, fecha_fin_prevista: f.querySelector('#ob-fin').value || null }).eq('id', f.dataset.id), 'Fechas guardadas'); }
  if (e.target.id === 'f-dia') { e.preventDefault(); const f = e.target; accion(() => sb.from('obra_dias').insert({ obra_id: Number(f.dataset.id), fecha: f.querySelector('#dia-f').value, quien: [...f.querySelectorAll('input[name=quien]:checked')].map((x) => x.value), nota: f.querySelector('#dia-n').value.trim() || null }), 'Día añadido'); }
  if (e.target.id === 'f-diario') { e.preventDefault(); guardarDiario(e.target); }
  if (e.target.id === 'f-extra') { e.preventDefault(); const f = e.target, ap = f.querySelector('#ex-a').checked; accion(() => sb.from('obra_extras').insert({ obra_id: Number(f.dataset.id), descripcion: f.querySelector('#ex-d').value.trim(), importe: Number(f.querySelector('#ex-i').value || 0), aprobado: ap, aprobado_at: ap ? new Date().toISOString() : null, como_aprobo: f.querySelector('#ex-c').value.trim() || null }), 'Extra apuntado', Number(f.dataset.id)); }
  if (e.target.id === 'f-mat') { e.preventDefault(); const f = e.target; accion(() => sb.from('obra_materiales').insert({ obra_id: Number(f.dataset.id), descripcion: f.querySelector('#ma-d').value.trim(), cantidad: f.querySelector('#ma-c').value.trim() || null, proveedor: f.querySelector('#ma-p').value.trim() || null }), 'Material añadido', Number(f.dataset.id)); }
  if (e.target.id === 'f-cobro') { e.preventDefault(); const f = e.target; accion(() => sb.from('cobros').insert({ obra_id: Number(f.dataset.id), concepto: f.querySelector('#co-c').value.trim(), importe: Number(f.querySelector('#co-i').value) }), 'Cobro añadido'); }
});
$root.addEventListener('input', (e) => {
  if (e.target.closest && e.target.closest('#f-pres')) totalesPres();
  if (e.target.id === 'q') { S.cf.q = e.target.value; const l = document.getElementById('lista-ct'); if (l) l.innerHTML = listaCtHTML(); }
});
$root.addEventListener('change', (e) => {
  if (e.target.dataset && 'subir' in e.target.dataset && e.target.files?.length) { encolarSubida([...e.target.files], Number(e.target.dataset.obra), e.target.dataset.subir); e.target.value = ''; return; }
  if (e.target.id === 'f-tipo') { S.cf.tipo = e.target.value; pintar(); }
  if (e.target.id === 'f-muni') { S.cf.muni = e.target.value; pintar(); }
  if (e.target.id === 'ev-est') document.getElementById('ev-cond').hidden = e.target.value !== 'colaboracion';
  if (e.target.id === 'dia-fotos') document.getElementById('dia-nf').textContent = e.target.files.length ? e.target.files.length + ' foto(s) lista(s)' : '';
  if (e.target.id === 'ga-f') document.getElementById('ga-nf').textContent = e.target.files.length ? 'Foto lista' : '';
  if (e.target.id === 'pr-iva') totalesPres();
  if (e.target.dataset && e.target.dataset.ent !== undefined) { const ob = S.obras.find((o) => o.id === Number(e.target.dataset.ob)); const l = (ob.entrega || []).map((x, i) => (i === Number(e.target.dataset.ent) ? { ...x, ok: e.target.checked } : x)); accion(() => sb.from('obras').update({ entrega: l }).eq('id', ob.id), null); }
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
