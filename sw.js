// Keeps the app working without a connection and shows alerts sent to this device.
const CACHE = 'nbt-3', FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', ...['app', 'views', 'charts', 'html', 'rules', 'store', 'sample', 'malawi', 'config'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('nbt-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(e.request, c))); } return r; }, async () => await caches.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch { /* shown as a plain alert */ } e.waitUntil(self.registration.showNotification(d.title || 'New alert', { body: d.body || 'Open the tracker to read it.', tag: d.key, data: { link: d.link || 'alerts' }, icon: 'icon-192.png', badge: 'icon-192.png' })); });
self.addEventListener('notificationclick', e => { e.notification.close(); const link = String(e.notification.data?.link || 'alerts').replace(/[^\w-]/g, ''), url = new URL('./#' + link, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async cs => { const c = cs[0]; if (c) { await c.navigate(url).catch(() => {}); return c.focus(); } return self.clients.openWindow(url); })); });
