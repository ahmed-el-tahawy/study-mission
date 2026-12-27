/* صفحة المادة — الوحدات والدروس من o-<key>.json */
(function () {
  'use strict';
  var N = SM.num, E = SM.esc;
  var key = new URLSearchParams(location.search).get('k') || '';

  function fail(msg) {
    document.getElementById('head').innerHTML = '<h1>مش لاقيين المادة</h1><p>' + E(msg) + '</p>' +
      '<div class="actions"><a class="btn" href="subjects.html">كل المواد</a></div>';
    document.getElementById('units').innerHTML = '';
  }

  if (!key) { fail('اللينك مش ناقص مادة. اختار مادة من القايمة.'); return; }

  Promise.all([SMDB.catalog(), SMDB.outline(key)]).then(function (both) {
    var cat = both[0], out = both[1];
    var s = null;
    for (var i = 0; i < cat.subjects.length; i++) if (cat.subjects[i].k === key) s = cat.subjects[i];
    if (!s || !out) { fail('المادة دي مش موجودة.'); return; }

    document.title = s.name + ' — ستادي ميشن';
    document.getElementById('crumb').textContent = s.name;
    document.getElementById('foot-sub').textContent = 'ستادي ميشن · ' + s.name;
    document.getElementById('built').textContent = 'المحتوى محدّث ' + SM.date(cat.built);

    var label = s.kind === 'shared' ? 'مشتركة' : s.kind === 'language' ? 'لغة تانية' : (s.trackName || 'تخصص');
    document.getElementById('head').innerHTML =
      '<a class="back" href="subjects.html">' + SM.icon('back') + '<span>المواد</span></a>' +
      '<h1>' + E(s.name) + '</h1>' +
      '<p>' + N(s.units) + ' وحدة · ' + N(s.lessons) + ' درس · ' + N(s.quiz + s.essay) + ' سؤال · <span class="pill neutral">' + E(label) + '</span></p>';

    if (!SM.signedIn()) {
      document.getElementById('locknote').innerHTML =
        '<div class="note" style="margin-bottom:18px">' + SM.icon('lock') +
        '<span>الدروس كلها مفتوحة للعرض. لو عندك حساب، <a href="login.html?next=' +
        encodeURIComponent(location.pathname + location.search) + '" style="color:var(--go-2)">ادخل</a> عشان الأسئلة وتقدمك يتحفظوا.</span></div>';
    }

    var first = out.units[0] && out.units[0].lessons[0] ? out.units[0].lessons[0].id : '';
    var n = 0;
    document.getElementById('units').innerHTML = out.units.map(function (u, ui) {
      var rows = u.lessons.map(function (l) {
        n++;
        var meta = [];
        if (l.p) String(l.p).split('—').forEach(function (part) { var t = part.trim(); if (t) meta.push(E(t)); });
        if (l.m) meta.push(N(l.m) + ' دقيقة');
        if (l.q) meta.push(N(l.q) + ' سؤال');
        if (l.e) meta.push(N(l.e) + ' مقالي');
        return '<a class="lesson-row" href="lesson.html?k=' + encodeURIComponent(key) + '&l=' + encodeURIComponent(l.id) + '">' +
          '<span class="lesson-num">' + N(n) + '</span>' +
          '<span class="lesson-main"><b>' + E(l.t) + '</b>' +
            '<span class="lesson-meta">' + meta.map(function (m) { return '<span>' + m + '</span>'; }).join('') + '</span></span>' +
          '<span class="lesson-actions row-cta">' + SM.icon('next') + '</span>' +
        '</a>';
      }).join('');
      return '<details class="unit"' + (ui === 0 ? ' open' : '') + '>' +
        '<summary class="unit-head"><b>' + E(u.name) + '</b>' +
          '<span class="tiny">' + N(u.lessons.length) + ' درس</span>' + SM.icon('down', 'caret') + '</summary>' +
        '<div class="unit-body"><div class="lesson-list">' + rows + '</div></div>' +
      '</details>';
    }).join('');
  }).catch(function () {
    fail('النت فصل أو الملف مش موجود. جرّب تحدّث الصفحة.');
  });
})();
