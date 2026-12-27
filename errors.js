/* ==========================================================================
   STUDY MISSION — دفتر أخطائي
   - بيقرا من محاولات الطالب نفسه بس (دالة mistake_book بتفلتر على auth.uid())
   - كل سؤال غلط: نصه، إجابته هو، والإجابة الصح
   - فلتر بالمادة + "أعد المحاولة" على نفس الأسئلة (تمرين محلي، مش بيتسجل محاولة جديدة)
   ========================================================================== */
(function () {
  'use strict';
  var D = window.SMDB, E = SM.esc;
  var $ = function (id) { return document.getElementById(id); };
  var S = { rows: [], sub: '', retry: null, picked: {} };

  function gate(html) { $('gate').innerHTML = html; $('book').hidden = true; }

  if (!SM.signedIn()) {
    gate('<div class="lock">' + SM.icon('lock') + '<b>دفتر أخطائي محتاج حساب</b>' +
      '<p>الأسئلة اللي بتغلط فيها بتتجمّع في حسابك انت بس.</p>' +
      '<a class="btn" href="login.html?next=' + encodeURIComponent('errors.html') + '">ادخل على حسابك</a></div>');
    return;
  }

  function opt(q, i) {
    var o = q && q.options ? q.options : [];
    if (i == null || i < 0 || i >= o.length) return '—';
    var v = o[i];
    return typeof v === 'string' ? v : (v && (v.text || v.t || v.label)) || String(v);
  }

  function subjectName(r) { return r.subject_name || 'بدون مادة'; }
  function lessonName(r) { return r.lesson_title || r.quiz_title || 'بدون درس'; }

  function render() {
    var rows = S.rows.filter(function (r) { return !S.sub || r.subject_id === S.sub; });
    var subs = {}, order = [];
    S.rows.forEach(function (r) {
      var k = r.subject_id || 'x';
      if (!subs[k]) { subs[k] = { id: r.subject_id, name: subjectName(r), n: 0 }; order.push(k); }
      subs[k].n++;
    });
    $('filter').innerHTML = order.map(function (k) {
      var s = subs[k];
      return '<button class="cap' + ((S.sub || '') === (s.id || '') ? ' active' : '') + '" data-sub="' + E(s.id || '') + '">' +
        E(s.name) + ' · ' + s.n + '</button>';
    }).join('');
    $('err-sub').textContent = rows.length + ' سؤال غلط في ' + (S.sub ? 1 : order.length) + ' مادة';

    if (!rows.length) {
      $('list').innerHTML = '<div class="empty">' + (S.rows.length
        ? 'مفيش أخطاء في المادة دي.'
        : 'مفيش أخطاء مسجّلة لسه — أي سؤال تغلط فيه في أي اختبار هيتجمّع هنا لوحده.') + '</div>';
      return;
    }
    var byLesson = {}, ord = [];
    rows.forEach(function (r) {
      var k = (r.lesson_id || r.quiz_id) + '';
      if (!byLesson[k]) { byLesson[k] = { id: r.lesson_id, title: lessonName(r), sub: subjectName(r), items: [] }; ord.push(k); }
      byLesson[k].items.push(r);
    });
    $('list').innerHTML = ord.map(function (k) {
      var g = byLesson[k];
      return '<div class="sec" style="margin-top:14px">' +
        '<div class="row-between" style="gap:8px"><b style="font-size:15px">' + E(g.title) + '</b>' +
        '<span class="tiny muted">' + g.items.length + ' غلط</span></div>' +
        '<div class="stack" style="margin-top:8px">' + g.items.map(card).join('') + '</div>' +
        '<button class="btn secondary sm" data-retry="' + E(k) + '" style="margin-top:8px">أعد المحاولة (' + g.items.length + ')</button>' +
        '</div>';
    }).join('');
  }

  function card(r) {
    return '<div class="card" style="padding:14px">' +
      '<b style="font-size:14.5px;display:block;line-height:1.5">' + E(r.prompt_ar) + '</b>' +
      '<div style="margin-top:10px;display:flex;flex-direction:column;gap:6px">' +
        '<span class="tiny" style="color:var(--red)">إجابتك: ' + E(opt(r, r.chosen)) + '</span>' +
        '<span class="tiny" style="color:var(--green)">الصح: ' + E(opt(r, r.correct)) + '</span>' +
      '</div></div>';
  }

  /* ---------- إعادة المحاولة (تمرين محلي) ---------- */
  function startRetry(key) {
    var rows = S.rows.filter(function (r) { return ((r.lesson_id || r.quiz_id) + '') === key; });
    S.retry = { rows: rows, done: false };
    S.picked = {};
    renderRetry();
  }

  function renderRetry() {
    var rows = S.retry.rows;
    $('list').innerHTML = '<div class="card" style="padding:16px">' +
      '<div class="row-between"><b>إعادة المحاولة — ' + rows.length + ' سؤال</b>' +
      '<button class="btn secondary sm" id="rt-close">إلغاء</button></div>' +
      '<div class="stack" style="margin-top:12px">' + rows.map(function (r, qi) {
        var o = r.options || [];
        return '<div class="card" style="padding:12px">' +
          '<b style="font-size:14px;display:block;margin-bottom:8px">' + (qi + 1) + '. ' + E(r.prompt_ar) + '</b>' +
          o.map(function (x, i) {
            var txt = typeof x === 'string' ? x : (x && (x.text || x.t || x.label)) || String(x);
            var cls = 'opt' + (S.picked[r.question_id] === i ? ' on' : '');
            return '<button class="opt-btn ' + cls + '" data-pick="' + E(r.question_id) + '" data-i="' + i + '">' + E(txt) + '</button>';
          }).join('') +
          '</div>';
      }).join('') + '</div>' +
      '<button class="btn" id="rt-check" style="margin-top:12px">صحّح إجاباتي</button>' +
      '<div id="rt-out" style="margin-top:10px"></div>' +
      '</div>';
    $('rt-close').onclick = function () { S.retry = null; render(); };
    $('rt-check').onclick = function () {
      var right = 0;
      S.retry.rows.forEach(function (r) { if (S.picked[r.question_id] === r.correct) right++; });
      var out = $('rt-out');
      out.innerHTML = '<div class="note ' + (right === S.retry.rows.length ? '' : 'error') + '">' +
        'صحّحت ' + right + ' من ' + S.retry.rows.length + '</div>' + S.retry.rows.map(function (r, i) {
          var mine = S.picked[r.question_id];
          var ok = mine === r.correct;
          return '<div class="tiny" style="margin-top:6px;color:' + (ok ? 'var(--green)' : 'var(--red)') + '">' +
            (i + 1) + '. ' + (ok ? 'صح' : 'لسه غلط — الصح: ' + E(opt(r, r.correct))) + '</div>';
        }).join('');
    };
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.sub !== undefined) { S.sub = b.dataset.sub; S.retry = null; render(); return; }
    if (b.dataset.retry) { startRetry(b.dataset.retry); return; }
    if (b.dataset.pick) { S.picked[b.dataset.pick] = Number(b.dataset.i); renderRetry(); return; }
  });

  /* ---------- تحميل ---------- */
  D.rpc('mistake_book', { p_subject: null }).then(function (rows) {
    S.rows = rows || [];
    $('book').hidden = false;
    render();
  }).catch(function (e) {
    var msg = (e && e.message) || String(e);
    var missing = /Could not find the function|does not exist|PGRST202/i.test(msg);
    gate('<div class="lock">' + SM.icon('lock') + '<b>' + (missing ? 'الدفتر مستني تشغيل الدالة' : 'مش قادر أقرأ الدفتر') + '</b>' +
      '<p>' + E(missing ? 'دالة mistake_book لسه مش موجودة في الداتابيز.' : msg) + '</p></div>');
  });
})();
