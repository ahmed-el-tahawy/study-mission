/* ستادي ميشن — service worker
   HTML: الشبكة الأول (عشان المحتوى ميتأخرش)، ولو النت فصل بنعرض آخر نسخة.
   CSS/JS/JSON: بنعرض المحفوظ فورًا وبنحدّثه في الخلفية. */
var V = 'sm-v1';
var SHELL = ['app.css', 'app.js', 'catalog.json', 'offline.html'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;          /* Supabase goes straight to the network */

  var isDoc = req.mode === 'navigate' || /\.html$/.test(url.pathname);
  if (isDoc) {
    e.respondWith(fetch(req).then(function (r) {
      var copy = r.clone();
      caches.open(V).then(function (c) { c.put(req, copy); });
      return r;
    }).catch(function () {
      return caches.match(req).then(function (hit) { return hit || caches.match('offline.html'); });
    }));
    return;
  }

  e.respondWith(caches.match(req).then(function (hit) {
    var net = fetch(req).then(function (r) {
      if (r && r.ok) { var copy = r.clone(); caches.open(V).then(function (c) { c.put(req, copy); }); }
      return r;
    }).catch(function () { return hit; });
    return hit || net;
  }));
});
