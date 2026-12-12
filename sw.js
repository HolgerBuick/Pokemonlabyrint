// Offline-Speicher: alle Spieldateien liegen nach dem ersten Start auf dem Gerät
const VERSION = '545fc33595';
const FILES = ["./","index.html","game.js","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/apple-touch-icon.png","fonts/baloo-bhaijaan-2-arabic-500-normal.woff2","fonts/baloo-bhaijaan-2-arabic-700-normal.woff2","fonts/baloo-bhaijaan-2-arabic-800-normal.woff2","fonts/baloo-bhaijaan-2-latin-500-normal.woff2","fonts/baloo-bhaijaan-2-latin-700-normal.woff2","fonts/baloo-bhaijaan-2-latin-800-normal.woff2","fonts/baloo-bhaijaan-2-latin-ext-500-normal.woff2","fonts/baloo-bhaijaan-2-latin-ext-700-normal.woff2","fonts/baloo-bhaijaan-2-latin-ext-800-normal.woff2"];
const CACHE = 'harfimon-' + VERSION;
self.addEventListener('install', (e) => {
  // cache: 'reload' umgeht den Browser-Zwischenspeicher, damit nach einem Update wirklich die neuen Dateien kommen
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('harfimon-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.match(r, { ignoreSearch: true }).then((hit) => hit || fetch(r).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); }
    return res;
  }).catch(() => caches.match('index.html'))));
});
