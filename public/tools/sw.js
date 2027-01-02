/* Keeps the toolbox working with no signal. The first visit stores every file; later visits read the
   stored copy first and fetch a new one only when VERSION changes. `node stamp.js` sets VERSION from
   the file contents, so run it after any edit or visitors keep the old copy. */
var VERSION = '15e8a3ef0c';
var FILES = ['./', 'index.html', 'tools.css', 'calc.js', 'shop.js', 'work.js', 'deep.js', 'checks.js', 'pics.js', 'tools.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
var CACHE = 'toolbox-' + VERSION, FONTS = 'toolbox-fonts';

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('toolbox-') === 0 && k !== CACHE && k !== FONTS; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open(FONTS).then(function (c) {
      return c.match(e.request).then(function (hit) {
        return hit || fetch(e.request).then(function (r) { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; });
      });
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(e.request, { ignoreSearch: true }).then(function (hit) { return hit || fetch(e.request); });
  }));
});
