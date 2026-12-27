/* ==========================================================================
   STUDY MISSION — المراجعة الذكية
   الطابور = كل سؤال آخر إجابة عليه كانت غلط (من quiz_attempts بتاعته هو)، الأقدم الأول.
   مفيش جدول جديد: بنشتق الطابور من mistake_book وناخد آخر محاولة لكل سؤال.
   المراجعة تمرين محلي — مش بتسجل محاولة جديدة.
   ========================================================================== */
(function () {
  'use strict';
  var D = window.SMDB, E = SM.esc;
  var $ = function (id) { return document.getElementById(id); };
  var S = { queue: [], sub: '', run: null, picked: {} };

  function gate(html) { $('gate').innerHTML = html; $('book').hidden = true; }

  if (!SM.signedIn()) {
    gate('<div class="lock">' + SM.icon('lock') + '<b>المراجعة محتاجة حساب</b>' +
      '<p>الطابور بيتبني من محاولاتك انت بس.</p>' +
      '<a class="btn" href="login.html?next=' + encodeURIComponent('review.html') + '">ادخل على حسابك</a></div>');
    return;
  }

  function opt(r, i) {
    var o = r.options || [];
    if (i == null || i < 0 || i >= o.length) return '—';
    var v = o[i];
    return typeof v === 'string' ? v : (v && (v.text || v.t || v.label)) || String(v);
  }

  function build(rows) {
    var last = {};
    (rows || []).forEach(function (r) {
      var k = r.question_id;
      var t = r.finished_at ? Date.parse(r.finished_at) : 0;
      if (!last[k] || t > last[k].t) last[k] = { r: r, t: t };
    });
    return Object.keys(last).map(function (k) { return last[k]; })
      .sort(function (a, b) { return a.t - b.t; })
      .map(function (x) { return x.r; });
  }

  function render() {
    var rows = S.queue.filter(function (r) { return !S.sub || r.subject_id === S.sub; });
    var subs = {}, order = [];
    S.queue.forEach(function (r) {
      var k = r.subject_id || 'x';
      if (!subs[k]) { subs[k] = { id: r.subject_id, name: r.subject_name || 'بدون مادة', n: 0 }; order.push(k); }
      subs[k].n++;
    });
    $('filter').innerHTML = order.map(function (k) {
      var s = subs[k];
      return '<button class="cap' + ((S.sub || '') === (s.id || '') ? ' active' : '') + '" data-sub="' + E(s.id || '') + '">' + E(s.name) + ' · ' + s.n + '</button>';
    }).join('');
    $('err-sub').textContent = rows.length ? (rows.length + ' سؤال مستني مراجعة') : 'طابور النهاردة فاضي';

    if (!rows.length) {
      $('list').innerHTML = '<div class="empty">' + (S.queue.length ? 'مفيش أسئلة في المادة دي.' :
        'مفيش حاجة للمراجعة دلوقتي — أي سؤال تغلط فيه ويفضل غلط هيدخل الطابور هنا.') + '</div>';
      return;
    }
    $('list').innerHTML = '<div class="stack">' + rows.map(function (r, i) {
      return '<div class="card" style="padding:14px">' +
        '<div class="row-between" style="gap:8px"><span class="tiny muted">' + E(r.lesson_title || r.quiz_title || '') + '</span>' +
        '<span class="tiny muted">' + (i + 1) + ' من ' + rows.length + '</span></div>' +
        '<b style="font-size:14.5px;display:block;line-height:1.5;margin-top:6px">' + E(r.prompt_ar) + '</b>' +
        '<div style="margin-top:8px"><span class="tiny" style="color:var(--red)">إجابتك قبل كده: ' + E(opt(r, r.chosen)) + '</span></div>' +
        '</div>';
    }).join('') + '</div>' +
      '<button class="btn" id="rv-start" style="margin-top:14px">ابدأ المراجعة (' + rows.length + ')</button>';
    $('rv-start').onclick = function () { startRun(rows); };
  }

  function startRun(rows) { S.run = { rows: rows, i: 0 }; S.picked = {}; step(); }

  function step() {
    var r = S.run.rows[S.run.i];
    if (!r) { finish(); return; }
    var o = r.options || [];
    $('list').innerHTML = '<div class="card" style="padding:16px">' +
      '<div class="row-between"><span class="tiny muted">' + (S.run.i + 1) + ' من ' + S.run.rows.length + '</span>' +
      '<button class="btn secondary sm" id="rv-quit">إلغاء</button></div>' +
      '<b style="font-size:15px;display:block;margin:10px 0">' + E(r.prompt_ar) + '</b>' +
      o.map(function (x, i) {
        var t = typeof x === 'string' ? x : (x && (x.text || x.t || x.label)) || String(x);
        return '<button class="ex-opt" data-i="' + i + '">' + (i + 1) + '. ' + E(t) + '</button>';
      }).join('') +
      '<div id="rv-fb" style="margin-top:10px"></div></div>';
    $('rv-quit').onclick = function () { S.run = null; render(); };
    Array.prototype.forEach.call(document.querySelectorAll('.ex-opt'), function (b) {
      b.onclick = function () {
        var pick = Number(b.dataset.i), ok = pick === r.correct;
        S.picked[r.question_id] = pick;
        $('rv-fb').innerHTML = '<div class="note ' + (ok ? '' : 'error') + '">' +
          (ok ? 'صح' : 'لسه غلط — الصح: ' + E(opt(r, r.correct))) + '</div>' +
          '<button class="btn sm" id="rv-next" style="margin-top:8px">' + (S.run.i + 1 === S.run.rows.length ? 'خلّص' : 'التالي') + '</button>';
        $('rv-next').onclick = function () { S.run.i++; step(); };
      };
    });
  }

  function finish() {
    var rows = S.run.rows, right = 0;
    rows.forEach(function (r) { if (S.picked[r.question_id] === r.correct) right++; });
    $('list').innerHTML = '<div class="card" style="padding:16px">' +
      '<b style="font-size:16px">خلّصت المراجعة</b>' +
      '<p class="tiny" style="margin-top:6px">صحّحت ' + right + ' من ' + rows.length + '.</p>' +
      '<p class="tiny muted" style="margin-top:6px">ده تمرين محلي — محاولاتك الأصلية ما اتغيرتش، والطابور بيتحدّث من محاولة الاختبار الجاية.</p>' +
      '<button class="btn" id="rv-done" style="margin-top:12px">رجوع للطابور</button></div>';
    $('rv-done').onclick = function () { S.run = null; render(); };
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.sub !== undefined) { S.sub = b.dataset.sub; render(); }
  });

  D.rpc('mistake_book', { p_subject: null }).then(function (rows) {
    S.queue = build(rows);
    $('book').hidden = false;
    render();
  }).catch(function (e) {
    gate('<div class="lock">' + SM.icon('lock') + '<b>مش قادر أبني الطابور</b><p>' + E((e && e.message) || e) + '</p></div>');
  });
})();
