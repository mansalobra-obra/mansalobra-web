// Service worker de l'app de Mans a l'Obra: notificacions push i obrir l'app.
const VERSION = 'mao-app-10';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(['/app/', '/app/app.js', '/app/supabase.js', '/app/icons/icon-192.png'])).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Xarxa primer (l'app sempre fresca); la memòria cau només si no hi ha connexió.
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/app/')) return;
  e.respondWith((async () => {
    try {
      const r = await fetch(e.request);
      if (r.ok) (await caches.open(VERSION)).put(e.request, r.clone());
      return r;
    } catch (_) {
      return (await caches.match(e.request)) || (await caches.match('/app/'));
    }
  })());
});

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: "Mans a l'Obra", body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "Mans a l'Obra", {
    body: d.body || '',
    icon: '/app/icons/icon-192.png',
    badge: '/app/icons/icon-192.png',
    tag: d.tag || undefined,
    renotify: true,
    data: { url: d.url || '/app/' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/app/', location.origin).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if (c.url.includes('/app/')) { await c.focus(); c.postMessage({ abrir: url }); return; }
    }
    await self.clients.openWindow(url);
  })());
});
