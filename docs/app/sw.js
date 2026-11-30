/* Offline-Cache für /app/ – kein Server, nur Dateien.
   Netz zuerst, Cache als Rückfall: so kommt jede Änderung sofort an,
   offline funktioniert es trotzdem nach dem ersten Laden. */
const CACHE = 'lt2-v5';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'data.json', 'manifest.webmanifest', 'icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request, { cache: 'no-cache' });
      if (res && res.ok && res.type !== 'opaqueredirect') {
        cache.put(e.request, res.clone()).catch(() => {});
      }
      return res;
    } catch (_) {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      throw _;
    }
  })());
});


