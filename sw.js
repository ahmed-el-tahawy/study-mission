/* ستادي ميشن — إيقاف مؤقت: بيمسح الكاش القديم ويفصل الـservice worker
   عشان أي زائر عنده نسخة قديمة يشوف صفحة الإيقاف، ومفيش أي حاجة بتتحذف من السيرفر. */
var V = 'sm-offline-1';
self.addEventListener('install', function (e) { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    try {
      var keys = await caches.keys();
      await Promise.all(keys.map(function (k) { return caches.delete(k); }));
    } catch (err) {}
    try { await self.registration.unregister(); } catch (err) {}
    try { var cs = await self.clients.matchAll({ type: 'window' }); cs.forEach(function (c) { c.navigate(c.url); }); } catch (err) {}
  })());
});
/* مفيش fetch handler: كل طلب بيروح للشبكة، فالتحويل لصفحة الإيقاف بيشتغل. */
