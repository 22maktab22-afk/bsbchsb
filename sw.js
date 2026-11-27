/* Oflayn ishlash uchun: barcha fayllar birinchi ochilishda keshlanadi.
   Yangi versiya chiqarilganda VERSION ni o'zgartiring. */
const VERSION = 'bsb-chsb-v4.8.9';
const FILES = [
  './', 'index.html', 'style.css', 'app.js', 'core.js', 'geo.js', 'auth.js', 'xls.js', 'reports.js', 'guide.js', 'game.js', 'qrscan.js', 'teacher.js', 'testcheck.js',
  'jspdf.umd.min.js', 'jspdf.plugin.autotable.min.js', 'pdfgen.js',
  'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin || /\/(api|admin)\//.test(u.pathname)) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('index.html')))
  );
});
