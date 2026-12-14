// Service worker: abre la app sin conexión (último contenido visto) y muestra los avisos.
const CACHE = 'app-personal-v2';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
// Páginas: primero la red (para tener siempre la última versión) y si no hay, la copia guardada.
// Archivos con huella (assets/*): primero la copia guardada. Supabase y otros sitios: no se tocan.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const conHuella = url.pathname.includes('/assets/');
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (conHuella) {
      const c = await cache.match(e.request);
      if (c) return c;
    }
    try {
      const r = await fetch(e.request);
      if (r.ok) cache.put(e.request, r.clone());
      return r;
    } catch (err) {
      const c = await cache.match(e.request, { ignoreSearch: true });
      if (c) return c;
      if (e.request.mode === 'navigate') return (await cache.match('inicio.html')) || Response.error();
      throw err;
    }
  })());
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { titulo: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'App personal', {
    body: d.cuerpo || '', icon: 'icono-192.png', badge: 'icono-192.png', tag: d.clave || undefined, data: { url: d.url || 'inicio.html' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || 'inicio.html', self.registration.scope).href;
  e.waitUntil((async () => {
    const ws = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of ws) if ('focus' in w) { await w.navigate(url).catch(() => { }); return w.focus(); }
    return self.clients.openWindow(url);
  })());
});
