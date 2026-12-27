/* ==========================================================================
   STUDY MISSION — بطاقات المراجعة (flash cards)
   - نفس مصدر دفتر الأخطاء: mistake_book (محاولات الطالب نفسه بس)
   - كارت قدامه السؤال، زرار "اقلب" يوري الإجابة الصح + إجابته القديمة
   - "حفظتها" و"لسه" بيرتّبوا الجلسة محلياً بس — مفيش أي كتابة في الداتابيز
   - سوايب يمين/شمال على الموبايل + أسهم، ومؤشر "٣ من ٧"
   ========================================================================== */
(function () {
  'use strict';
  var D = window.SMDB, E = SM.esc;
  var $ = function (id) { return document.getElementById(id); };
  var S = { all: [], deck: [], i: 0, flipped: false, known: {}, sub: '' };

  function gate(html) { $('gate').innerHTML = html; $('deck').hidden = true; }

  if (!SM.signedIn()) {
    gate('<div class="lock">' + SM.icon('lock') + '<b>البطاقات محتاجة حساب</b>' +
      '<p>البطاقات بتتبني من الأسئلة اللي غلطت فيها انت.</p>' +
      '<a class="btn" href="login.html?next=' + encodeURIComponent('cards.html') + '">ادخل على حسابك</a></div>');
    return;
  }

  function opt(r, i) {
    var o = r.options || [];
    if (i == null || i < 0 || i >= o.length) return '—';
    var v = o[i];
    return typeof v === 'string' ? v : (v && (v.text || v.t || v.label)) || String(v);
  }

  function dedupe(rows) {
    var last = {};
    (rows || []).forEach(function (r) {
      var t = r.finished_at ? Date.parse(r.finished_at) : 0;
      if (!last[r.question_id] || t > last[r.question_id].t) last[r.question_id] = { r: r, t: t };
    });
    return Object.keys(last).map(function (k) { return last[k]; })
      .sort(function (a, b) { return a.t - b.t; })
      .map(function (x) { return x.r; });
  }

  function buildDeck() {
    S.deck = S.all.filter(function (r) { return !S.sub || r.subject_id === S.sub; })
      .filter(function (r) { return S.known[r.question_id] !== true; });
    S.i = 0; S.flipped = false;
  }

  function renderFilters() {
    var subs = {}, order = [];
    S.all.forEach(function (r) {
      var k = r.subject_id || 'x';
      if (!subs[k]) { subs[k] = { id: r.subject_id, name: r.subject_name || 'بدون مادة', n: 0 }; order.push(k); }
      subs[k].n++;
    });
    $('filter').innerHTML = order.map(function (k) {
      var s = subs[k];
      return '<button class="cap' + ((S.sub || '') === (s.id || '') ? ' active' : '') + '" data-sub="' + E(s.id || '') + '">' + E(s.name) + ' · ' + s.n + '</button>';
    }).join('');
  }

  function render() {
    renderFilters();
    var total = S.deck.length;
    if (!total) {
      $('card-sub').textContent = S.all.length ? 'خلصت البطاقات في المادة دي' : 'مفيش بطاقات لسه';
      $('stage').innerHTML = '<div class="empty">' + (S.all.length
        ? 'خلصت كل البطاقات — ارجع للمادة تانية أو اعمل اختبار جديد.'
        : 'مفيش بطاقات دلوقتي — أي سؤال تغلط فيه هيتحوّل لكارت هنا.') + '</div>';
      return;
    }
    var r = S.deck[S.i];
    $('card-sub').textContent = (S.i + 1) + ' من ' + total;
    $('stage').innerHTML =
      '<div id="fc" class="card" style="padding:18px;min-height:190px;display:flex;flex-direction:column;justify-content:center;gap:10px">' +
        '<span class="tiny muted">' + E(r.lesson_title || r.quiz_title || '') + '</span>' +
        '<b style="font-size:16px;line-height:1.6">' + E(r.prompt_ar) + '</b>' +
        (S.flipped
          ? '<div class="note" style="margin-top:6px"><b style="color:var(--green)">الصح: ' + E(opt(r, r.correct)) + '</b>' +
            '<div class="tiny muted" style="margin-top:6px">إجابتك قبل كده: ' + E(opt(r, r.chosen)) + '</div></div>'
          : '') +
      '</div>' +
      '<button class="btn" id="fc-flip" style="margin-top:12px">' + (S.flipped ? 'رجّع السؤال' : 'اقلب') + '</button>' +
      '<div class="row-between" style="gap:8px;margin-top:10px">' +
        '<button class="btn secondary sm" id="fc-no" style="flex:1">لسه</button>' +
        '<button class="btn sm" id="fc-yes" style="flex:1">حفظتها</button>' +
      '</div>' +
      '<div class="row-between" style="gap:8px;margin-top:10px">' +
        '<button class="btn secondary sm" id="fc-prev" style="flex:1"' + (S.i === 0 ? ' disabled' : '') + '>‹ السابق</button>' +
        '<button class="btn secondary sm" id="fc-next" style="flex:1"' + (S.i >= total - 1 ? ' disabled' : '') + '>التالي ›</button>' +
      '</div>';
    $('fc-flip').onclick = function () { S.flipped = !S.flipped; render(); };
    $('fc-yes').onclick = function () { S.known[r.question_id] = true; buildDeck(); S.flipped = false; render(); };
    $('fc-no').onclick = function () {
      /* "لسه": يروح آخر الطابور عشان يرجع تاني في نفس الجلسة */
      var moved = S.deck.splice(S.i, 1)[0];
      S.deck.push(moved);
      if (S.i >= S.deck.length) S.i = 0;
      S.flipped = false; render();
    };
    $('fc-prev').onclick = function () { if (S.i > 0) { S.i--; S.flipped = false; render(); } };
    $('fc-next').onclick = function () { if (S.i < S.deck.length - 1) { S.i++; S.flipped = false; render(); } };

    /* سوايب: شمال = التالي، يمين = السابق */
    var card = $('fc'), x0 = null;
    card.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    card.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) < 40) return;
      if (dx < 0 && S.i < S.deck.length - 1) { S.i++; }
      else if (dx > 0 && S.i > 0) { S.i--; }
      S.flipped = false; render();
    }, { passive: true });
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.sub !== undefined) { S.sub = b.dataset.sub; buildDeck(); render(); }
  });

  D.rpc('mistake_book', { p_subject: null }).then(function (rows) {
    S.all = dedupe(rows);
    buildDeck();
    $('deck').hidden = false;
    render();
  }).catch(function (e) {
    gate('<div class="lock">' + SM.icon('lock') + '<b>مش قادر أجهّز البطاقات</b><p>' + E((e && e.message) || e) + '</p></div>');
  });
})();
