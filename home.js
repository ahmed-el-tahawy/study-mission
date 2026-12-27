/* الرئيسية — القائمة الجانبية، الوضع الليلي، والأرقام من catalog.json الحقيقي */
(function () {
  'use strict';
  var N = SM.num, E = SM.esc;

  /* ---- الأرقام الحقيقية ---- */
  SMDB.catalog().then(function (cat) {
    var t = cat.totals;
    document.getElementById('stats').innerHTML =
      '<div class="card stat"><b>' + N(t.subjects) + '</b><span>مادة</span></div>' +
      '<div class="card stat"><b>' + N(t.lessons) + '</b><span>درس</span></div>' +
      '<div class="card stat"><b>' + N(t.questions + t.essays) + '</b><span>سؤال</span></div>';
    document.getElementById('stats-note').textContent =
      'أرقام المنهج الحالية: ' + N(t.subjects) + ' مادة، ' + N(t.lessons) + ' درس، ' + N(t.quizzes) + ' اختبار.';
    document.getElementById('built').textContent = 'المحتوى محدّث ' + SM.date(cat.built);
  }).catch(function () {
    document.getElementById('stats').innerHTML =
      '<div class="state error" style="grid-column:1/-1"><span class="ico">' + SM.icon('error') + '</span>' +
      '<b>مقدرناش نحمّل الأرقام</b><p>النت فصل. جرّب تحدّث الصفحة.</p></div>';
  });
})();
