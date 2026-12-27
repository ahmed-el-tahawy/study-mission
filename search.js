/* البحث العام — مادة/وحدة من فهرس صغير، والدروس بتتفلتر جوه صفحة المادة */
(function () {
  'use strict';
  var E = SM.esc;
  var index = null;
  var input = document.getElementById('sq');
  var host = document.getElementById('results');
  var pre = new URLSearchParams(location.search).get('q') || '';
  if (pre) input.value = pre;

  /* تطبيع عربي: نشيل التشكيل ونوحّد الحروف عشان «الاحياء» تلاقي «الأحياء» */
  function norm(s) {
    return String(s || '')
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function render(q) {
    if (!index) return;
    var nq = norm(q);
    if (nq.length < 2) {
      host.innerHTML = '<div class="state"><span class="ico">' + SM.icon('search') + '</span>' +
        '<b>اكتب حرفين على الأقل</b><p>مادة، وحدة، أو درس.</p></div>';
      return;
    }
    var subs = [], units = [], lessons = [];
    index.items.forEach(function (it) {
      var t = norm(it[2]);
      if (t.indexOf(nq) === -1) return;
      var rank = t.indexOf(nq) === 0 ? 0 : 1;
      if (it[0] === 's') subs.push({ it: it, rank: rank });
      else if (it[0] === 'l') lessons.push({ it: it, rank: rank });
      else units.push({ it: it, rank: rank });
    });
    lessons.sort(function (a, b) { return a.rank - b.rank; });
    units.sort(function (a, b) { return a.rank - b.rank; });
    if (!subs.length && !units.length && !lessons.length) {
      host.innerHTML = '<div class="state"><span class="ico">' + SM.icon('empty') + '</span>' +
        '<b>مفيش نتيجة بـ«' + E(q) + '»</b><p>جرّب كلمة أقصر، أو اسم المادة.</p>' +
        '<a class="btn sm ghost" href="subjects.html">تصفّح كل المواد</a></div>';
      return;
    }
    var out = '';
    if (subs.length) {
      out += '<div class="sec"><div><h2>مواد</h2></div></div>';
      out += subs.map(function (r) {
        var k = r.it[1], name = r.it[2];
        return '<a class="list-row" href="subject.html?k=' + encodeURIComponent(k) + '">' +
          '<span class="xthumb quiz">' + SM.icon('grid') + '</span>' +
          '<span class="grow"><b>' + E(name) + '</b><span>المادة كاملة — المنهج والاختبارات</span></span>' +
          '<span class="row-cta">' + SM.icon('next') + '</span></a>';
      }).join('');
    }
    if (lessons.length) {
      out += '<div class="sec"><div><h2>دروس</h2><p class="sub">' + lessons.length + ' نتيجة</p></div></div>';
      out += lessons.slice(0, 40).map(function (r) {
        var k = r.it[1], title = r.it[2], lid = r.it[3];
        var sname = (index.subjects && index.subjects[k]) || '';
        return '<a class="list-row" href="lesson.html?k=' + encodeURIComponent(k) + '&l=' +
          encodeURIComponent(lid) + '">' +
          '<span class="xthumb">' + SM.icon('play') + '</span>' +
          '<span class="grow"><b>' + E(title) + '</b><span>' + E(sname) + '</span></span>' +
          '<span class="row-cta">' + SM.icon('next') + '</span></a>';
      }).join('');
    }
    if (units.length) {
      out += '<div class="sec"><div><h2>وحدات</h2><p class="sub">' +
        units.length + ' نتيجة</p></div></div>';
      out += units.slice(0, 40).map(function (r) {
        var k = String(r.it[1]).split('|')[0];
        var n = r.it[3];
        return '<a class="list-row" href="subject.html?k=' + encodeURIComponent(k) + '&u=' +
          encodeURIComponent(String(r.it[1]).split('|')[1]) + '">' +
          '<span class="grow"><b>' + E(r.it[2]) + '</b><span>' +
          (n ? n + ' درس' : 'وحدة') + '</span></span>' +
          '<span class="row-cta">' + SM.icon('next') + '</span></a>';
      }).join('');
    }
    host.innerHTML = out;
  }

  var timer = null;
  input.addEventListener('input', function () {
    var v = this.value;
    clearTimeout(timer);
    timer = setTimeout(function () { render(v); }, 90);
  });

  function stale(d) { return !d || !d.subjects || !d.items || !d.items.length; }

  SMDB.fileJSON('search.json', 12).then(function (data) {
    if (stale(data)) return SMDB.fileJSON('search.json', 12, true);   /* فهرس قديم متخزّن */
    return data;
  }).then(function (data) {
    index = data;
    document.getElementById('built').textContent = 'الفهرس محدّث ' + SM.date(data.built);
    if (input.value.trim().length >= 2) render(input.value);
    else if (pre) render(pre);
  }).catch(function () {
    host.innerHTML = '<div class="state error"><span class="ico">' + SM.icon('error') + '</span>' +
      '<b>مقدرناش نحمّل الفهرس</b><p>النت فصل. جرّب تحدّث الصفحة.</p></div>';
  });
})();
