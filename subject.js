/* صفحة المادة — تبويبات: المنهج / الاختبارات / الملخصات / الفيديوهات */
(function () {
  'use strict';
  var N = SM.num, E = SM.esc;
  var params = new URLSearchParams(location.search);
  var key = params.get('k') || '';
  var wantUnit = params.get('u');
  var cat = null, out = null, subj = null, videos = null;

  function fail(msg) {
    document.getElementById('units').innerHTML =
      '<div class="state"><span class="ico">' + SM.icon('empty') + '</span><b>مش لاقيين المادة</b><p>' + E(msg) + '</p>' +
      '<a class="btn" href="subjects.html">كل المواد</a></div>';
  }
  if (!key) { fail('اللينك مش ناقص مادة.'); return; }

  /* ---------- التبويبات ---------- */
  var tabs = document.getElementById('subj-tabs');
  var PANES = { plan: 'pane-plan', exams: 'pane-exams', notes: 'pane-notes', videos: 'pane-videos' };
  tabs.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tab]');
    if (!b) return;
    var id = b.getAttribute('data-tab');
    Array.prototype.forEach.call(tabs.querySelectorAll('button'), function (x) {
      var on = x === b;
      x.classList.toggle('active', on);
      x.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    Object.keys(PANES).forEach(function (k) {
      document.getElementById(PANES[k]).hidden = k !== id;
    });
    try { b.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (err) {}
    var cta = document.getElementById('subj-cta');
    if (cta) cta.hidden = id !== 'plan';
  });

  /* ---------- المنهج ---------- */
  function planHTML() {
    var n = 0, firstLesson = '';
    return out.units.map(function (u, ui) {
      var rows = u.lessons.map(function (l) {
        n++;
        if (!firstLesson) firstLesson = l.id;
        var meta = [];
        if (l.p) String(l.p).split('—').forEach(function (part) { var t = part.trim(); if (t) meta.push(E(t)); });
        if (l.m) meta.push(N(l.m) + ' دقيقة');
        if (l.q) meta.push(N(l.q) + ' سؤال');
        var hasVid = videos && videos.some(function (v) { return v.lesson_id === l.id; });
        return '<a class="lesson-row' + (hasVid ? ' has-vid' : '') + '" href="lesson.html?k=' + encodeURIComponent(key) + '&l=' + encodeURIComponent(l.id) + '">' +
          '<span class="lesson-num">' + (hasVid ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>' : N(n)) + '</span>' +
          '<span class="lesson-main"><b>' + E(l.t) + '</b>' +
            '<span class="lesson-meta">' + meta.map(function (m) { return '<span>' + m + '</span>'; }).join('') + '</span></span>' +
          '<span class="lesson-actions row-cta">' + SM.icon('next') + '</span>' +
        '</a>';
      }).join('');
      return '<details class="unit"' + (ui === 0 ? ' open' : '') + '>' +
        '<summary class="unit-head">' +
          '<span class="unit-num">' + N(ui + 1) + '</span>' +
          '<span class="unit-title"><b>' + E(u.name) + '</b>' +
            '<span class="tiny">' + N(u.lessons.length) + ' درس' +
            (u.lessons.some(function (l) { return l.q; }) ? ' · أسئلة' : '') + '</span></span>' +
          SM.icon('down', 'caret') +
        '</summary>' +
        '<div class="unit-body"><div class="lesson-list">' + rows + '</div></div>' +
      '</details>';
    }).join('') + '<div id="first-lesson" data-id="' + E(firstLesson) + '" hidden></div>';
  }

  /* ---------- الفيديوهات ---------- */
  function videosHTML() {
    if (!videos) return '<div class="skeleton sk-line w60"></div>';
    if (!videos.length) {
      return '<div class="state"><span class="ico">' + SM.icon('empty') + '</span>' +
        '<b>مفيش فيديوهات للمادة دي لسه</b><p>بنراجع الفيديوهات قبل ما تنزل، والدرس اللي ملهوش فيديو بيفضل مفتوح بأسئلته.</p></div>';
    }
    var byLesson = {}, byUnit = {};
    out.units.forEach(function (u) {
      byUnit[u.uid] = { name: u.name, first: u.lessons.length ? u.lessons[0].id : '' };
      u.lessons.forEach(function (l) { byLesson[l.id] = l.t; });
    });
    return '<div class="xlist">' + videos.map(function (v) {
      var mins = v.duration_s ? Math.round(v.duration_s / 60) : 0;
      var u = v.lesson_id ? null : byUnit[v.unit_id];
      var href = v.lesson_id
        ? 'lesson.html?k=' + encodeURIComponent(key) + '&l=' + encodeURIComponent(v.lesson_id)
        : (u && u.first ? 'lesson.html?k=' + encodeURIComponent(key) + '&l=' + encodeURIComponent(u.first) : '');
      var head = v.lesson_id ? (byLesson[v.lesson_id] || v.title_ar || 'درس') : (v.title_ar || (u ? u.name : 'فيديو الوحدة'));
      var sub = v.lesson_id ? (v.title_ar || '') : ('فيديو الوحدة كاملة · ' + (u ? u.name : ''));
      var inner = '<span class="xthumb" aria-hidden="true">' + SM.icon('play') + '</span>' +
        '<span class="xmain"><b>' + E(head) + '</b>' +
          '<span class="tiny">' + E(sub) + (mins ? ' · ' + N(mins) + ' دقيقة' : '') + '</span></span>';
      return href ? '<a class="xrow" href="' + href + '">' + inner + '</a>' : '<div class="xrow">' + inner + '</div>';
    }).join('') + '</div>';
  }

  /* ---------- الاختبارات ---------- */
  function examsHTML() {
    var count = subj ? subj.quiz : 0;
    if (!SM.signedIn()) {
      return '<div class="state"><span class="ico">' + SM.icon('lock') + '</span>' +
        '<b>' + N(count) + ' اختبار في المادة دي</b>' +
        '<p>الاختبارات بتفتح للطالب المسجّل عشان نتحفظ نتيجتك ونعرف نراجع أخطاءك.</p>' +
        '<a class="btn" href="login.html?next=' + encodeURIComponent(location.pathname + location.search) + '">ادخل عشان تحل</a></div>';
    }
    return '<div id="exams-live"><div class="skeleton sk-line w60"></div><div class="skeleton sk-line w40" style="margin-top:10px"></div></div>';
  }

  function loadExams() {
    var host = document.getElementById('exams-live');
    if (!host) return;
    SMDB.cachedJSON('qz:' + subj.id, 6, function () { return SMDB.rpc('quizzes_for_subject', { p_subject: subj.id }); })
      .then(function (rows) {
        rows = rows || [];
        if (!rows.length) {
          host.innerHTML = '<div class="state"><span class="ico">' + SM.icon('empty') + '</span>' +
            '<b>مفيش اختبارات منشورة للمادة دي</b></div>';
          return;
        }
        var byLesson = {};
        out.units.forEach(function (u) { u.lessons.forEach(function (l) { byLesson[l.id] = l.t; }); });
        host.innerHTML = '<div class="xlist">' + rows.map(function (q) {
          return '<a class="xrow" href="exam.html?id=' + encodeURIComponent(q.id) + '">' +
            '<span class="xthumb quiz" aria-hidden="true">' + SM.icon('quiz') + '</span>' +
            '<span class="xmain"><b>' + E(q.title || 'اختبار') + '</b>' +
            '<span class="tiny">' + E(byLesson[q.lesson_id] || '') +
              ' · ' + N(q.questions || 0) + ' سؤال' + (q.minutes ? ' · ' + N(q.minutes) + ' دقيقة' : '') +
            '</span></span></a>';
        }).join('') + '</div>';
      })
      .catch(function () {
        host.innerHTML = '<div class="state error"><span class="ico">' + SM.icon('error') + '</span>' +
          '<b>مقدرناش نحمّل الاختبارات</b><p>جرّب تحدّث الصفحة.</p></div>';
      });
  }

  /* ---------- الملخصات ---------- */
  function notesHTML() {
    return '<div class="state"><span class="ico">' + SM.icon('note') + '</span>' +
      '<b>الملخصات لسه مش موجودة</b>' +
      '<p>مفيش ملخص واحد منشور للمادة دي لحد دلوقتي. مش هنعرض ملخصات مش من إعدادنا أو مش مراجعة، ولما تنزل هتلاقيها هنا.</p>' +
      '<a class="btn secondary" href="#plan">شوف المنهج</a></div>';
  }

  /* ---------- التشغيل ---------- */
  Promise.all([SMDB.catalog(), SMDB.outline(key)]).then(function (both) {
    cat = both[0]; out = both[1];
    cat.subjects.forEach(function (s) { if (s.k === key) subj = s; });
    if (!subj || !out) { fail('المادة دي مش موجودة.'); return; }

    document.title = subj.name + ' — ستادي ميشن';
    document.getElementById('subj-name').textContent = subj.name;
    document.getElementById('subj-meta').textContent =
      N(subj.units) + ' وحدة · ' + N(subj.lessons) + ' درس · ' + N(subj.quiz) + ' اختبار';
    document.getElementById('foot-sub').textContent = 'ستادي ميشن · ' + subj.name;
    document.getElementById('built').textContent = 'المحتوى محدّث ' + SM.date(cat.built);

    if (!SM.signedIn()) {
      document.getElementById('locknote').innerHTML =
        '<div class="note" style="margin-bottom:14px">' + SM.icon('lock') +
        '<span>المنهج مفتوح للعرض. <a href="login.html?next=' +
        encodeURIComponent(location.pathname + location.search) + '">ادخل</a> عشان الأسئلة وتقدمك يتحفظوا.</span></div>';
    }

    var painted = false;
    function paint() {
      if (painted) return;
      painted = true;
      document.getElementById('units').innerHTML = planHTML();
      document.getElementById('videos').innerHTML = videosHTML();
      document.getElementById('exams').innerHTML = examsHTML();
      document.getElementById('notes').innerHTML = notesHTML();
      var cta = document.getElementById('subj-cta');
      var first = document.getElementById('first-lesson');
      var id = first ? first.getAttribute('data-id') : '';
      if (id) {
        document.getElementById('cta-btn').setAttribute('href',
          'lesson.html?k=' + encodeURIComponent(key) + '&l=' + encodeURIComponent(id));
        document.getElementById('cta-btn').textContent = SM.signedIn() ? 'أكمل من حيث توقفت' : 'ابدأ من أول درس';
        cta.hidden = false;
      }
    }
    /* المنهج ميتعلّقش على طلب الفيديوهات: ٣.٥ ثانية وبيرسم باللي عنده */
    setTimeout(paint, 900);
    setTimeout(function () {
      if (wantUnit !== null && wantUnit !== '') {
        var box = document.querySelectorAll('#units details.unit')[Number(wantUnit)];
        if (box) {
          box.open = true;
          try { box.scrollIntoView({ block: 'center' }); } catch (e) {}
        }
      }
    }, 600);
    /* فلتر دروس المادة — على الدروس المحمّلة، من غير أي طلب جديد */
    var lq = document.getElementById('lesson-q');
    if (lq) lq.addEventListener('input', function () {
      var v = SM.norm(this.value);
      var units = document.querySelectorAll('#units details.unit');
      Array.prototype.forEach.call(units, function (u) {
        var rows = u.querySelectorAll('.lesson-row');
        var shown = 0;
        Array.prototype.forEach.call(rows, function (r) {
          var hit = !v || SM.norm(r.textContent).indexOf(v) > -1;
          r.hidden = !hit;
          if (hit) shown++;
        });
        u.hidden = !!v && !shown;
        if (v) u.open = shown > 0;
      });
    });
    loadExams();
    SMDB.cachedJSON('vsub:' + subj.id, 6, function () { return SMDB.select('videos', 'select=id,lesson_id,unit_id,kind,title_ar,yt_video_id,duration_s&subject_id=eq.' + subj.id +
      '&status=eq.published&order=sort.asc&limit=300'); })
      .then(function (rows) { videos = rows || []; paint(); })
      .catch(function () { videos = []; paint(); });
  }).catch(function () { fail('النت فصل أو الملف مش موجود. جرّب تحدّث الصفحة.'); });
})();
