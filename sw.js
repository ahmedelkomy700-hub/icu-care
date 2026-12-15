const CACHE = 'icu-v108';
const FILES = ['./index.html', 'manifest.webmanifest', 'icon.svg', 'apple-touch-icon.png', 'icu-pwa-192.png', 'icu-pwa-512.png', 'bg_phone.jpg', 'bg_wide.jpg'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let same = false;
  try { same = new URL(req.url).origin === self.location.origin; } catch (err) { same = false; }
  // Supabase API and storage calls always go to the network; never cached.
  if (!same) return;
  if (req.mode === 'navigate') {
    // v98: show the saved page at once and refresh it in the background
    const fresh = fetch(new Request(req, { cache: 'no-store' })).then((res) => {
      if (res && res.ok) { caches.open(CACHE).then((c) => c.put('./index.html', res.clone())); }
      return res;
    }).catch(() => null);
    e.waitUntil(fresh);
    e.respondWith((async () => {
      const hit = await caches.match('./index.html');
      if (hit) return hit;
      const res = await fresh;
      return res || Response.error();
    })());
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
      return res;
    }))
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    for (const c of cs) { if ('focus' in c) return c.focus(); }
    if (self.clients.openWindow) return self.clients.openWindow('./index.html');
  }));
});
