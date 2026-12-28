/* المواد — تصفّح من غير حساب: كبسولات المسارات + شبكة كروت ملوّنة */
(function () {
  'use strict';
  var N = SM.num, E = SM.esc;
  var cat = null;
  var filter = 'all';
  var query = '';

  function hue(s) { return s.hue || '#C9A86A'; }

  function card(s) {
    var label = s.kind === 'shared' ? 'مشتركة' : s.kind === 'language' ? 'لغة' : (s.trackName || 'تخصص');
    return '<a class="card hoverable scard" href="subject.html?k=' + encodeURIComponent(s.k) + '" style="--hue:' + E(hue(s)) + '">' +
      '<span class="scard-ico" aria-hidden="true">' + E(s.short ? s.short.charAt(0) : s.name.charAt(0)) + '</span>' +
      '<b>' + E(s.name) + '</b>' +
      '<span class="scard-kind">' + E(label) + '</span>' +
      '<span class="scard-meta">' + N(s.lessons) + ' درس · ' + N(s.quiz) + ' اختبار</span>' +
    '</a>';
  }

  function group(title, sub, items) {
    if (!items.length) return '';
    return '<div class="grp"><div class="grp-head"><h2>' + E(title) + '</h2><span>' + E(sub) + '</span></div>' +
      '<div class="sgrid">' + items.map(card).join('') + '</div></div>';
  }

  function match(s) {
    if (query && s.name.indexOf(query) === -1 && s.short.indexOf(query) === -1) return false;
    if (filter === 'all') return true;
    if (filter === 'shared') return s.kind === 'shared';
    if (filter === 'language') return s.kind === 'language';
    return s.kind === 'specialty' && s.track === filter;
  }

  var firstPaint = true;      /* أول رسم: المحتوى جاي جاهز من الـHTML، فمفيش داعي نلمسه */
  function render() {
    var subs = cat.subjects.filter(match);
    var host = document.getElementById('groups');
    if (!subs.length) {
      host.innerHTML = '<div class="state"><span class="ico">' + SM.icon('empty') + '</span>' +
        '<b>مفيش مادة بالاسم ده</b><p>جرّب كلمة تانية أو ارجع للكل.</p></div>';
      return;
    }
    var html = filter === 'all'
      ? group('مواد كل الطلاب', 'بتدرسها في أي مسار', subs.filter(function (s) { return s.kind === 'shared'; })) +
        group('مواد التخصص', 'بتتحدد حسب مسارك', subs.filter(function (s) { return s.kind === 'specialty'; })) +
        group('اللغة التانية', 'بتختار واحدة', subs.filter(function (s) { return s.kind === 'language'; }))
      : '<div class="sgrid">' + subs.map(card).join('') + '</div>';
    if (firstPaint && host.innerHTML === html) { firstPaint = false; return; }
    firstPaint = false;
    host.innerHTML = html;
  }

  document.getElementById('caps').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-f]');
    if (!b) return;
    filter = b.getAttribute('data-f');
    Array.prototype.forEach.call(this.querySelectorAll('button'), function (x) {
      var on = x === b;
      x.classList.toggle('active', on);
      x.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on && x.scrollIntoView) { try { x.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (err) {} }
    });
    render();
  });

  document.getElementById('q').addEventListener('input', function () {
    query = this.value.trim();
    render();
  });

  SMDB.catalog().then(function (c) {
    cat = c;
    document.getElementById('head-sub').textContent =
      N(c.totals.subjects) + ' مادة · ' + N(c.totals.lessons) + ' درس · ' + N(c.totals.quizzes) + ' اختبار';
    document.getElementById('built').textContent = 'المحتوى محدّث ' + SM.date(c.built);
    if (!SM.signedIn()) {
      var n = document.getElementById('guest-note');
      n.hidden = false;
      document.getElementById('guest-cta').setAttribute('href', 'login.html?mode=signup&next=' + encodeURIComponent(location.pathname + location.search));
    }
    render();
  }).catch(function () {
    document.getElementById('groups').innerHTML =
      '<div class="state error"><span class="ico">' + SM.icon('error') + '</span>' +
      '<b>مقدرناش نحمّل المواد</b><p>النت فصل. جرّب تحدّث الصفحة.</p></div>';
  });
})();
