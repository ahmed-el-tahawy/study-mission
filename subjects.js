/* المواد — نفس بيانات الرئيسية، مع فلتر وبحث */
(function () {
  'use strict';
  var N = SM.num, E = SM.esc;
  var cat = null;
  var filter = 'all';
  var query = '';

  function card(s) {
    var label = s.kind === 'shared' ? 'مشتركة' : s.kind === 'language' ? 'لغة' : (s.trackName || 'تخصص');
    return '<a class="card hoverable subj-card" href="subject.html?k=' + encodeURIComponent(s.k) + '">' +
      '<div class="subj-top"><b>' + E(s.name) + '</b><span class="pill neutral">' + E(label) + '</span></div>' +
      '<div class="subj-meta"><span>' + N(s.lessons) + ' درس</span><span>' + N(s.units) + ' وحدة</span>' +
      '<span>' + N(s.quiz + s.essay) + ' سؤال</span></div>' +
      '<span class="subj-cta">افتح المادة' + SM.icon('next') + '</span>' +
    '</a>';
  }

  function group(title, sub, items) {
    if (!items.length) return '';
    return '<div class="grp"><div class="grp-head"><h2>' + E(title) + '</h2><span>' + E(sub) + '</span></div>' +
      '<div class="grid c3">' + items.map(card).join('') + '</div></div>';
  }

  function render() {
    var subs = cat.subjects.filter(function (s) {
      if (filter !== 'all' && s.kind !== filter) return false;
      if (query && s.name.indexOf(query) === -1 && s.short.indexOf(query) === -1) return false;
      return true;
    });
    var host = document.getElementById('groups');
    if (!subs.length) {
      host.innerHTML = '<div class="state"><span class="ico">' + SM.icon('empty') + '</span>' +
        '<b>مفيش مادة بالاسم ده</b><p>جرّب كلمة تانية أو ارجع للكل.</p></div>';
      return;
    }
    host.innerHTML =
      group('مواد كل الطلاب', 'بتدرسها في أي مسار', subs.filter(function (s) { return s.kind === 'shared'; })) +
      group('مواد التخصص', 'حسب مسارك', subs.filter(function (s) { return s.kind === 'specialty'; })) +
      group('اللغة التانية', 'بتختار واحدة', subs.filter(function (s) { return s.kind === 'language'; }));
  }

  document.getElementById('filters').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-f]');
    if (!b) return;
    filter = b.getAttribute('data-f');
    Array.prototype.forEach.call(this.querySelectorAll('button'), function (x) {
      var on = x === b;
      x.classList.toggle('active', on);
      x.setAttribute('aria-pressed', on ? 'true' : 'false');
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
      N(c.totals.subjects) + ' مادة · ' + N(c.totals.lessons) + ' درس · ' + N(c.totals.questions) + ' سؤال';
    document.getElementById('built').textContent = 'المحتوى محدّث ' + SM.date(c.built);
    render();
  }).catch(function () {
    document.getElementById('groups').innerHTML =
      '<div class="state error"><span class="ico">' + SM.icon('error') + '</span><b>مقدرناش نحمّل المواد</b>' +
      '<p>النت فصل. جرّب تحدّث الصفحة.</p></div>';
  });
})();
