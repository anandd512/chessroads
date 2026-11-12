// Road to 2000 service worker.
// - The page (index.html) is network-first, so a new deploy shows up on the next load; the cached copy is used offline.
// - Icons, the manifest and Google Fonts are cache-first.
// - Nothing else is cached, so the cache can't grow without limit.
const C = 'road2000-v3';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(CORE)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isPage = req.mode === 'navigate' || (sameOrigin && (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html')));

  if (isPage) {
    e.respondWith(
      fetch(req)
        .then(r => {
          if (r && r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put('index.html', cp)); }
          return r;
        })
        .catch(() => caches.match(req).then(hit => hit || caches.match('index.html')))
    );
    return;
  }

  if (sameOrigin || FONT_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(r => {
        if (r && (r.ok || r.type === 'opaque')) { const cp = r.clone(); caches.open(C).then(c => c.put(req, cp)); }
        return r;
      }))
    );
  }
  // Everything else goes straight to the network.
});
