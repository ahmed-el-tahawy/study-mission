/* الاختبار — سؤال واحد في المرة، بعدين نتيجة ومراجعة */
(function () {
  'use strict';
  var N = SM.num, E = SM.esc;
  var quizId = new URLSearchParams(location.search).get('id') || '';
  var quiz = null, idx = 0, answers = {}, session = null, ends = 0, skew = 0, timer = null, left = 0;

  function render(html) { document.getElementById('ex-main').innerHTML = html; }

  if (!quizId) {
    render('<div class="state"><span class="ico">' + SM.icon('empty') + '</span><b>مفيش اختبار في اللينك</b>' +
      '<a class="btn" href="subjects.html">كل المواد</a></div>');
    return;
  }
  if (!SM.signedIn()) {
    render('<div class="card" style="padding:16px"><b>الاختبار للطلاب المسجّلين</b>' +
      '<p class="tiny" style="margin-top:6px">سجّل دخولك عشان نتحفظ نتيجتك ونعرف نراجع أخطاءك.</p>' +
      '<a class="btn gold block" style="margin-top:12px" href="login.html?next=' +
      encodeURIComponent(location.pathname + location.search) + '">ادخل على حسابك</a></div>');
    return;
  }

  function tick() {
    left = Math.max(0, Math.round((ends - (Date.now() + skew)) / 1000));
    var m = Math.floor(left / 60), s = left % 60;
    document.getElementById('ex-timer').textContent =
      (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    if (left <= 0) { clearInterval(timer); submit(); }
  }

  function showQuestion() {
    var q = quiz.questions[idx];
    document.getElementById('ex-bar').style.width = Math.round((idx / quiz.questions.length) * 100) + '%';
    render('<div class="ex-q">' +
      '<div class="ex-count">سؤال ' + N(idx + 1) + ' من ' + N(quiz.questions.length) + '</div>' +
      '<h2 class="ex-prompt">' + E(q.prompt) + '</h2>' +
      '<div class="ex-opts">' + (q.options || []).map(function (o, i) {
        var on = answers[q.id] === i ? ' on' : '';
        return '<button class="ex-opt' + on + '" type="button" data-i="' + i + '">' +
          '<span class="ex-key">' + N(i + 1) + '</span><span>' + E(o) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="ex-nav">' +
        (idx ? '<button class="btn secondary" type="button" id="ex-prev">السابق</button>' : '<span></span>') +
        (idx < quiz.questions.length - 1
          ? '<button class="btn" type="button" id="ex-next">التالي</button>'
          : '<button class="btn gold" type="button" id="ex-submit">سلّم الاختبار</button>') +
      '</div></div>');
    document.getElementById('ex-main').addEventListener('click', onClick);
  }

  function onClick(e) {
    var opt = e.target.closest('.ex-opt');
    if (opt) {
      var q = quiz.questions[idx];
      answers[q.id] = Number(opt.getAttribute('data-i'));
      Array.prototype.forEach.call(document.querySelectorAll('.ex-opt'), function (x) { x.classList.remove('on'); });
      opt.classList.add('on');
      return;
    }
    if (e.target.id === 'ex-next') { idx++; showQuestion(); }
    if (e.target.id === 'ex-prev') { idx--; showQuestion(); }
    if (e.target.id === 'ex-submit') { submit(); }
  }

  function submit() {
    clearInterval(timer);
    var btn = document.getElementById('ex-submit');
    if (btn) SM.btnState(btn, 'loading');
    var arr = quiz.questions.map(function (q) {
      return { q: q.id, c: answers[q.id] === undefined ? null : answers[q.id] };
    });
    SMDB.rpc('submit_attempt', { p_quiz: quiz.id, p_answers: arr, p_session: session })
      .then(function (r) { result(r); })
      .catch(function (err) {
        var m = String((err && err.message) || '');
        var msg = m.indexOf('time_up') > -1 ? 'الوقت خلص قبل ما التسليم يوصل، فالمحاولة دي مش محسوبة.'
          : m.indexOf('already_submitted') > -1 ? 'المحاولة دي اتسلمت خلاص.'
          : m.indexOf('no_session') > -1 ? 'الجلسة مش موجودة — افتح الاختبار من جديد.'
          : (m || 'جرّب تاني.');
        render('<div class="state error"><span class="ico">' + SM.icon('error') + '</span>' +
          '<b>مقدرناش نسلّم الاختبار</b><p>' + E(msg) + '</p>' +
          '<a class="btn" href="' + E(location.pathname + location.search) + '">افتح الاختبار تاني</a></div>');
      });
  }

  function result(r) {
    document.getElementById('ex-bar').style.width = '100%';
    var pct = r.total ? Math.round((r.score / r.total) * 100) : 0;
    var byQ = {};
    quiz.questions.forEach(function (q) { byQ[q.id] = q; });
    var wrong = (r.detail || []).filter(function (d) { return d.chosen !== d.correct; });
    render('<div class="ex-result">' +
      '<div class="ex-score' + (r.passed ? ' pass' : '') + '">' + N(r.score) + '<span>/' + N(r.total) + '</span></div>' +
      '<p class="tiny">' + (r.passed ? 'نجحت — النجاح من ' + N(r.need) + ' صح' : 'محتاج ' + N(r.need) + ' صح عشان تنجح') +
        (r.lessons_done ? ' · اتسجل ' + N(r.lessons_done) + ' مهمة خلصت' : '') + '</p>' +
      '<div class="dash-bar"><span style="width:' + pct + '%"></span></div>' +
      '<div class="ex-review"><b>مراجعة</b>' + quiz.questions.map(function (q, i) {
        var d = (r.detail || []).filter(function (x) { return x.q === q.id; })[0] || {};
        var ok = d.chosen === d.correct;
        var chosenTxt = d.chosen === null || d.chosen === undefined ? 'ماسخّنتش' : (q.options[d.chosen] || '');
        var correctTxt = q.options[d.correct] || '';
        return '<div class="ex-rev' + (ok ? ' ok' : ' bad') + '">' +
          '<div class="ex-rev-q"><span class="ex-tag ' + (ok ? 'ok' : 'bad') + '">' + (ok ? 'صح' : 'غلط') + '</span>' +
          '<b>' + N(i + 1) + '.</b> ' + E(q.prompt) + '</div>' +
          (ok ? '<div class="ex-rev-a ok">إجابتك صح: ' + E(correctTxt) + '</div>'
              : '<div class="ex-rev-a">إجابتك: ' + E(chosenTxt) + '</div><div class="ex-rev-a ok">الصح: ' + E(correctTxt) + '</div>') +
        '</div>';
      }).join('') + '</div>' +
      '<div class="ex-nav"><a class="btn secondary" href="' + document.getElementById('ex-back').getAttribute('href') + '">رجوع</a>' +
      '<button class="btn" type="button" id="ex-again">جرّب تاني</button></div>' +
      '</div>');
    var again = document.getElementById('ex-again');
    if (again) again.addEventListener('click', function () {
      answers = {}; idx = 0; start();
    });
  }

  function start() {
    clearInterval(timer);
    render('<div class="state"><span class="ico">' + SM.icon('empty') + '</span><b>بنجهز الاختبار…</b></div>');
    SMDB.rpc('start_attempt', { p_quiz: quiz.id }).then(function (s) {
      session = s.session;
      skew = (Date.parse(s.now) || Date.now()) - Date.now();
      ends = Date.parse(s.expires_at);
      left = Math.max(0, Math.round((ends - (Date.now() + skew)) / 1000));
      document.getElementById('ex-timer').hidden = !left;
      if (left) { timer = setInterval(tick, 1000); tick(); }
      showQuestion();
    }).catch(function () {
      render('<div class="state error"><span class="ico">' + SM.icon('error') + '</span>' +
        '<b>مقدرناش نبدأ الاختبار</b><p>حدّث الصفحة وجرّب تاني.</p></div>');
    });
  }

  SMDB.rpc('quiz_for_student', { p_quiz: quizId }).then(function (q) {
    if (!q || !q.questions || !q.questions.length) {
      render('<div class="state"><span class="ico">' + SM.icon('empty') + '</span><b>الاختبار ده مش متاح</b>' +
        '<p>ممكن يكون اتشال أو لسه مش منشور.</p></div>');
      return;
    }
    quiz = q;
    document.getElementById('ex-title').textContent = q.title || 'اختبار';
    document.getElementById('ex-sub').textContent = N(q.questions.length) + ' سؤال' + (q.duration ? ' · ' + N(q.duration) + ' دقيقة' : '');
    if (q.lesson_id) document.getElementById('ex-back').setAttribute('href', 'lesson.html?l=' + encodeURIComponent(q.lesson_id));
    start();
  }).catch(function () {
    render('<div class="state error"><span class="ico">' + SM.icon('error') + '</span><b>مقدرناش نحمّل الاختبار</b></div>');
  });
})();
