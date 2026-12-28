/* ستادي ميشن — service worker (نسخة ٤، ٢٨ ديسمبر ٢٠٢٦)
   نسخة ٤: JSON بقى stale-while-revalidate — بيعرض المحفوظ في نفس اللحظة
   وبينزّل التحديث في الخلفية، فمفيش أي انتظار للشبكة في الكتالوج والبحث.
   HTML لسه الشبكة الأول عشان التحديثات تظهر فورًا.
   CSS/JS/الخطوط: بنعرض المحفوظ فورًا وبنحدّثه في الخلفية (سريع على ١.٣KB/s). */
var V = 'sm-v12';
var SHELL = ['app.css', 'app.js', 'offline'];   /* 'offline' مش 'offline.html' — Pages بيعمل 308 للنسخة النضيفة، والرد المُحوَّل مينفعش يترجّع لملاحة */

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function put(req, r) { if (r && r.ok) { var copy = r.clone(); caches.open(V).then(function (c) { c.put(req, copy); }); } return r; }

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;          /* Supabase goes straight to the network */

  var isDoc = req.mode === 'navigate' || /\.html$/.test(url.pathname);
  var isJson = /\.json$/.test(url.pathname) || (req.headers.get('accept') || '').indexOf('application/json') > -1;

  /* JSON ثابت (الكتالوج، البحث، ملفات المواد): المحفوظ فورًا + تحديث في الخلفية */
  if (isJson && !isDoc) {
    e.respondWith(caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (r) { return put(req, r); }).catch(function () { return hit; });
      return hit || net;
    }));
    return;
  }

  /* HTML: الشبكة الأول — عشان التحديثات تظهر فورًا */
  if (isDoc) {
    e.respondWith(fetch(req).then(function (r) { return put(req, r); }).catch(function () {
      return caches.match(req).then(function (hit) {
        return hit || (isDoc ? caches.match('offline') : new Response('{"error":"offline"}', { status: 503, headers: { 'Content-Type': 'application/json' } }));
      });
    }));
    return;
  }

  /* الباقي: المحفوظ فورًا + تحديث في الخلفية */
  e.respondWith(caches.match(req).then(function (hit) {
    var net = fetch(req).then(function (r) { return put(req, r); }).catch(function () { return hit; });
    return hit || net;
  }));
});
