/* الرئيسية — الأرقام والمواد كلها من catalog.json اللي بيتولد من الجداول الحقيقية */
(function () {
  'use strict';
  var N = SM.num, E = SM.esc;

  function card(s, kindLabel) {
    return '<a class="card hoverable subj-card" href="subject.html?k=' + encodeURIComponent(s.k) + '">' +
      '<div class="subj-top"><b>' + E(s.name) + '</b><span class="pill neutral">' + E(kindLabel) + '</span></div>' +
      '<div class="subj-meta">' +
        '<span>' + N(s.lessons) + ' درس</span>' +
        '<span>' + N(s.units) + ' وحدة</span>' +
        '<span>' + N(s.quiz) + ' اختبار</span>' +
      '</div>' +
      '<span class="subj-cta">افتح المادة' + SM.icon('next') + '</span>' +
    '</a>';
  }

  function group(title, sub, items, kindLabel) {
    if (!items.length) return '';
    return '<div class="grp">' +
      '<div class="grp-head"><h2>' + E(title) + '</h2><span>' + E(sub) + '</span></div>' +
      '<div class="grid c3">' + items.map(function (s) {
        return card(s, typeof kindLabel === 'function' ? kindLabel(s) : kindLabel);
      }).join('') + '</div>' +
    '</div>';
  }

  SMDB.catalog().then(function (cat) {
    var t = cat.totals;
    document.getElementById('stats').innerHTML =
      '<div class="card stat"><b>' + N(t.subjects) + '</b><span>مادة</span></div>' +
      '<div class="card stat"><b>' + N(t.lessons) + '</b><span>درس</span></div>' +
      '<div class="card stat"><b>' + N(t.questions) + '</b><span>سؤال</span></div>';

    document.getElementById('qstats').innerHTML =
      '<div class="stat"><b>' + N(t.questions) + '</b><span>سؤال اختيار</span></div>' +
      '<div class="stat"><b>' + N(t.essays) + '</b><span>سؤال مقالي</span></div>' +
      '<div class="stat"><b>' + N(t.quizzes) + '</b><span>اختبار</span></div>';

    var shared = cat.subjects.filter(function (s) { return s.kind === 'shared'; });
    var special = cat.subjects.filter(function (s) { return s.kind === 'specialty'; });
    var langs = cat.subjects.filter(function (s) { return s.kind === 'language'; });

    document.getElementById('subs-sub').textContent =
      N(shared.length) + ' مواد لكل الطلاب · ' + N(special.length) + ' مواد تخصص · ' + N(langs.length) + ' لغات';

    document.getElementById('groups').innerHTML =
      group('مواد كل الطلاب', 'بتدرسها في أي مسار', shared, 'مشتركة') +
      group('مواد التخصص', 'حسب مسارك', special, function (s) { return s.trackName || 'تخصص'; }) +
      group('اللغة التانية', 'بتختار واحدة', langs, 'لغة');

    document.getElementById('built').textContent = 'المحتوى محدّث ' + SM.date(cat.built);
  }).catch(function () {
    document.getElementById('groups').innerHTML =
      '<div class="state error"><span class="ico">' + SM.icon('error') + '</span>' +
      '<b>مقدرناش نحمّل المواد</b><p>النت فصل. جرّب تحدّث الصفحة.</p></div>';
  });
})();
