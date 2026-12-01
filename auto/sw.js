// Auto-Kalender: Offline-Hülle + Push-Nachrichten. Bei Änderungen VERSION hochzählen.
const VERSION = 'auto-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('auto-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) return; // Sync-Dienst nie zwischenspeichern
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});

// Push: Anfrage, Zusage, Absage, Löschen
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'Auto', body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    await self.registration.showNotification(d.title || '🚗 Auto', {
      body: d.body || '', tag: d.tag || undefined, renotify: true,
      icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: d.url || './' }
    });
    const list = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    list.forEach(c => c.postMessage({ type: 'refresh' }));
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const list = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    const own = list.find(c => c.url.includes('/auto/'));
    if (own) { own.postMessage({ type: 'refresh' }); return own.focus(); }
    return clients.openWindow((e.notification.data && e.notification.data.url) || './');
  })());
});
