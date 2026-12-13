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
const NOM_TIPO = { blog: 'Artículo del blog', post: 'Post', reel: 'Vídeo', carrusel: 'Carrusel', historia: 'Historia' };
const NOM_ESTADO = { pendiente: 'Pendiente', cambios: 'Cambios pedidos', aprobada: 'Aprobada', ejecutando: 'Publicando…', publicada: 'Publicada', rechazada: 'Descartada', error: 'Error' };
const PROXIMAMENTE = {
  clientes: ['Los presupuestos que pide la gente en la calculadora de la web, con su estado.', 'Las 295 administraciones de fincas del Vallès: a quién has llamado, quién está interesado y cuándo volver a llamar.', 'Recordatorios para no dejar a nadie sin respuesta.'],
  operaciones: ['Las obras en curso, con fechas de inicio y de entrega.', 'Fotos y vídeos de cada obra (antes y después), que luego usa el agente para las redes.', 'Qué toca hacer cada día y quién va.'],
  administracion: ['Presupuestos enviados y aceptados.', 'Facturas emitidas y cobradas, y gastos de material.', 'Avisos de impuestos y plazos.'],
};

const S = { email: null, nombre: null, propuestas: [], avisos: [], filtroMk: 'pendientes', cargado: false };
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
  const [p, a] = await Promise.all([
    sb.from('propuestas').select('*').order('created_at', { ascending: false }).limit(150),
    sb.from('avisos').select('*').order('created_at', { ascending: false }).limit(40),
  ]);
  if (!p.error) S.propuestas = p.data;
  if (!a.error) S.avisos = a.data;
  S.cargado = true;
}

let canal;
function tiempoReal() {
  if (canal) return;
  canal = sb.channel('cambios')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'propuestas' }, async () => { await cargar(); pintar(); })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'avisos' }, async () => { await cargar(); pintar(); })
    .subscribe();
}

const pendientes = (area) => S.propuestas.filter((p) => p.estado === 'pendiente' && (!area || p.area === area));

// ---------------------------------------------------------------- vistes
function tarjeta(p, { completa = false } = {}) {
  const links = (p.enlaces || []).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.texto || 'Abrir')} ↗</a>`).join('');
  const decidible = p.estado === 'pendiente';
  const coment = p.comentario ? `<div class="comentario"><b>${esc(p.decidido_por || '')}:</b> ${esc(p.comentario)}</div>` : '';
  const res = p.resultado && ['publicada', 'error'].includes(p.estado) ? `<div class="comentario">${esc(p.resultado)}</div>` : '';
  const extra = completa && p.contenido && p.contenido.texto ? `<div class="comentario" style="white-space:pre-wrap">${esc(p.contenido.texto)}</div>` : '';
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
    <h3>Últimos avisos</h3>${listaAvisos(S.avisos.slice(0, 12))}`;
}

function vistaMarketing() {
  const todas = S.propuestas.filter((p) => p.area === 'marketing');
  const lista = S.filtroMk === 'pendientes' ? todas.filter((p) => ['pendiente', 'cambios', 'aprobada', 'ejecutando'].includes(p.estado)) : todas;
  return `<h2>Marketing</h2>
    <p class="muted">Blog y redes. Los agentes dejan aquí sus propuestas; solo se publica lo que apruebas.</p>
    <div class="seg" role="group" aria-label="Filtro">
      <button data-f="pendientes" aria-pressed="${S.filtroMk === 'pendientes'}">En curso</button>
      <button data-f="todo" aria-pressed="${S.filtroMk === 'todo'}">Todo</button></div>
    ${lista.length ? lista.map((p) => tarjeta(p)).join('') : '<div class="vacio">No hay propuestas en curso. El agente del blog escribe los martes.</div>'}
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

function ruta() { return (location.hash || '#inicio').slice(1); }

function pintar() {
  const r = ruta();
  const area = r.startsWith('p/') ? null : r;
  let cuerpo;
  if (r.startsWith('p/')) cuerpo = vistaPropuesta(r.slice(2));
  else if (r === 'marketing') cuerpo = vistaMarketing();
  else if (['clientes', 'operaciones', 'administracion'].includes(r)) cuerpo = vistaArea(r);
  else if (r === 'ajustes') cuerpo = vistaAjustes();
  else cuerpo = vistaInicio();
  const n = (a) => { const k = pendientes(a).length; return k ? `<span class="n">${k}</span>` : ''; };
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
  else toast(d === 'aprobada' ? 'Aprobada: se publica en unos minutos' : d === 'cambios' ? 'Pedido al agente' : 'Descartada');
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
  if (b.id === 'b-push' || b.id === 'b-push2') return activarPush();
  if (b.id === 'b-prueba') return prueba();
  if (b.id === 'b-aj') { location.hash = 'ajustes'; return; }
  if (b.id === 'b-salir') return sb.auth.signOut().then(() => { localStorage.removeItem('mao-push'); pintarLogin(); });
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
