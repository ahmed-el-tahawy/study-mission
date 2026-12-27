/* صفحة الدرس — تفاصيل الدرس من o-<key>.json، والأسئلة من قاعدة البيانات نفسها */
(function () {
  'use strict';
  var N = SM.num, E = SM.esc;
  var p = new URLSearchParams(location.search);
  var key = p.get('k') || '';
  var lid = p.get('l') || '';

  function fail(msg) {
    document.getElementById('head').innerHTML = '<h1>مش لاقيين الدرس</h1><p>' + E(msg) + '</p>' +
      '<div class="actions"><a class="btn" href="subjects.html">كل المواد</a></div>';
    document.getElementById('qs').innerHTML = '';
  }

  if (!key || !lid) { fail('اللينك ناقص. افتح الدرس من صفحة المادة.'); return; }

  Promise.all([SMDB.catalog(), SMDB.outline(key)]).then(function (both) {
    var cat = both[0], out = both[1];
    var s = null, i;
    for (i = 0; i < cat.subjects.length; i++) if (cat.subjects[i].k === key) s = cat.subjects[i];
    if (!s || !out) { fail('المادة مش موجودة.'); return; }

    /* flatten so a lesson knows the one before and after it */
    var flat = [];
    out.units.forEach(function (u) {
      u.lessons.forEach(function (l) { flat.push({ l: l, unit: u.name }); });
    });
    var at = -1;
    for (i = 0; i < flat.length; i++) if (flat[i].l.id === lid) at = i;
    if (at < 0) { fail('الدرس ده مش في المادة دي.'); return; }

    var here = flat[at], les = here.l;
    var prev = flat[at - 1], next = flat[at + 1];

    document.title = les.t + ' — ستادي ميشن';
    document.getElementById('foot-sub').textContent = 'ستادي ميشن · ' + s.name;
    document.getElementById('built').textContent = 'المحتوى محدّث ' + SM.date(cat.built);
    document.getElementById('crumbs').innerHTML =
      '<a href="index.html">الرئيسية</a><span>›</span>' +
      '<a href="subjects.html">المواد</a><span>›</span>' +
      '<a href="subject.html?k=' + encodeURIComponent(key) + '">' + E(s.name) + '</a><span>›</span>' +
      '<span>' + N(at + 1) + ' من ' + N(flat.length) + '</span>';

    /* على الموبايل: الصفحة والمدة وعدد الأسئلة. الباقي للشاشات الأوسع. */
    var parts = les.p ? String(les.p).split('—').map(function (x) { return x.trim(); }).filter(Boolean) : [];
    var full = [E(here.unit), N(at + 1) + ' من ' + N(flat.length)];
    parts.forEach(function (t) { full.push(E(t)); });
    var phone = [];
    if (parts.length) phone.push(E(parts[0]));
    if (les.m) { full.push(N(les.m) + ' دقيقة'); phone.push(N(les.m) + ' دقيقة'); }
    if (les.q) full.push(N(les.q) + ' سؤال اختيار');
    if (les.e) full.push(N(les.e) + ' مقالي');
    var total = (les.q || 0) + (les.e || 0);
    if (total) phone.push(N(total) + ' سؤال');
    function line(items) {
      return items.map(function (t, i) { return (i ? '<i class="msep"></i>' : '') + '<span>' + t + '</span>'; }).join('');
    }
    var meta = '<span class="meta-full">' + line(full) + '</span>' +
               '<span class="meta-sm">' + line(phone) + '</span>';

    document.getElementById('head').innerHTML =
      '<a class="back" href="subject.html?k=' + encodeURIComponent(key) + '">' + SM.icon('back') + '<span>' + E(s.name) + '</span></a>' +
      '<h1>' + E(les.t) + '</h1>' +
      '<p class="lesson-meta">' + meta + '</p>';

    if (window.SMV) SMV.render(document.getElementById('vids'), lid);

    document.getElementById('steps').innerHTML =
      (prev
        ? '<a class="btn secondary sm" href="lesson.html?k=' + encodeURIComponent(key) + '&l=' + encodeURIComponent(prev.l.id) + '">' +
          SM.icon('next') + ' الدرس السابق</a>'
        : '<span></span>') +
      (next
        ? '<a class="btn sm" href="lesson.html?k=' + encodeURIComponent(key) + '&l=' + encodeURIComponent(next.l.id) + '">' +
          'الدرس اللي بعده ' + SM.icon('prev') + '</a>'
        : '<a class="btn secondary sm" href="subject.html?k=' + encodeURIComponent(key) + '">آخر درس في المادة</a>');

    var host = document.getElementById('qs');

    if (!SM.signedIn()) {
      host.innerHTML = '<div class="lock">' + SM.icon('lock') +
        '<b>أسئلة الدرس للطلاب المسجّلين</b>' +
        '<p>الدرس نفسه معروض فوق كامل. سجّل دخولك عشان تشوف أسئلة الدرس وتحلّها وتتابع تقدمك.</p>' +
        '<a class="btn" href="login.html?next=' + encodeURIComponent(location.pathname + location.search) + '">ادخل على حسابك</a>' +
        '</div>';
      return;
    }

    host.innerHTML = '<div class="skeleton sk-line w60"></div>';
    SMDB.lessonQuestions(s.id, lid).then(function (res) {
      var g = (res && res.groups && res.groups[0]) || null;
      if (!g || (!g.mcq.length && !g.essay.length)) {
        host.innerHTML = '<div class="state"><span class="ico">' + SM.icon('empty') + '</span>' +
          '<b>الدرس ده لسه مله أسئلة</b><p>الأسئلة بتتضاف مع تحديث المحتوى.</p></div>';
        return;
      }
      var html = '';
      if (g.mcq.length) {
        html += '<h2 class="h2" style="margin-bottom:12px">أسئلة اختيار (' + N(g.mcq.length) + ')</h2>';
        html += g.mcq.map(function (q, i) {
          var opts = (q.options || []).map(function (o, oi) {
            return '<span class="opt"><i>' + N(oi + 1) + '</i><span>' + E(o) + '</span></span>';
          }).join('');
          return '<div class="q-card"><div class="q-num">سؤال ' + N(i + 1) + '</div>' +
            '<div class="q-prompt">' + E(q.prompt) + '</div>' +
            '<div class="opt-row">' + opts + '</div></div>';
        }).join('');
      }
      if (g.essay.length) {
        html += '<h2 class="h2" style="margin:26px 0 12px">أسئلة مقالية (' + N(g.essay.length) + ')</h2>';
        html += g.essay.map(function (q, i) {
          return '<div class="q-card"><div class="q-num">مقالي ' + N(i + 1) + '</div>' +
            '<div class="q-prompt">' + E(q.prompt) + '</div></div>';
        }).join('');
      }
      host.innerHTML = html;
    }).catch(function (err) {
      if (err && (err.status === 401 || /auth_required|jwt|expired/i.test(err.message || ''))) {
        host.innerHTML = '<div class="lock">' + SM.icon('lock') +
          '<b>الجلسة خلصت</b><p>سجّل دخولك تاني عشان تشوف الأسئلة.</p>' +
          '<a class="btn" href="login.html?next=' + encodeURIComponent(location.pathname + location.search) + '">ادخل تاني</a></div>';
        return;
      }
      host.innerHTML = '<div class="state error"><span class="ico">' + SM.icon('error') + '</span>' +
        '<b>مقدرناش نحمّل أسئلة الدرس</b><p>جرّب تحدّث الصفحة.</p></div>';
    });
  }).catch(function () {
    fail('النت فصل أو الملف مش موجود. جرّب تحدّث الصفحة.');
  });
})();
