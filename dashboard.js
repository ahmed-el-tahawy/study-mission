/* لوحة الطالب — كل رقم من الداتابيز: المهام، النقاط، السلسلة، لوحة الصدارة */
(function () {
  'use strict';
  var N = SM.num, E = SM.esc;
  var today = new Date().toISOString().slice(0, 10);

  function gate(html) { document.getElementById('dash-gate').innerHTML = html; }

  if (!SM.signedIn()) {
    var pills = document.querySelector('.dash-pills');
    if (pills) pills.style.display = 'none';
    var gn = document.getElementById('greet-name');
    if (gn) gn.textContent = 'لوحتي';
    var gt = document.getElementById('greet-time');
    if (gt) gt.textContent = 'مهمتك الدراسية';
    gate('<div class="card" style="padding:16px;margin-bottom:14px">' +
      '<b>لوحتك محتاجة حساب</b>' +
      '<p class="tiny" style="margin-top:6px">المهام والنقاط والسلسلة بتتحفظ في حسابك.</p>' +
      '<a class="btn block" style="margin-top:12px" href="login.html?next=' +
      encodeURIComponent(location.pathname) + '">ادخل على حسابك</a></div>');
    document.getElementById('today-card').innerHTML = '';
    return;
  }

  var uid = SMDB.me().id;

  /* حالة تحميل واضحة بدل شاشة فاضية */
  (function () {
    var tc = document.getElementById('today-card');
    if (tc) tc.innerHTML = '<div class="card" style="padding:16px"><div class="skeleton sk-line w60"></div>' +
      '<div class="skeleton sk-line w40" style="margin-top:10px"></div></div>';
  })();

  /* ---------- كارت المراجعة ---------- */
  (function () {
    var box = document.getElementById('review-card');
    if (!box) return;
    SMDB.cachedJSON('mb', 1, function () { return SMDB.rpc('mistake_book', { p_subject: null }); }).then(function (rows) {
      var last = {};
      (rows || []).forEach(function (r) {
        var t = r.finished_at ? Date.parse(r.finished_at) : 0;
        if (!last[r.question_id] || t > last[r.question_id]) last[r.question_id] = t;
      });
      var n = Object.keys(last).length;
      if (!n) { box.innerHTML = ''; return; }
      box.innerHTML = '<a class="card" href="review.html" style="display:flex;align-items:center;gap:12px;padding:14px;margin-bottom:14px;text-decoration:none">' +
        '<span class="ico" style="flex:0 0 auto">' + SM.icon('check') + '</span>' +
        '<span style="flex:1;min-width:0"><b style="font-size:14.5px;display:block">عندك ' + N(n) + ' سؤال للمراجعة</b>' +
        '<span class="tiny muted">اسئلة غلطت فيها ولسه محتاجة مراجعة</span></span>' +
        '<span class="tiny" style="color:var(--gold)">افتح ›</span></a>';
    }).catch(function () { box.innerHTML = ''; });
  })();

  /* ---------- الترحيب ---------- */
  SMDB.profile().then(function (p) {
    var name = (p.user && p.user.name) || (p.profile && p.profile.alias) || '';
    document.getElementById('greet-name').textContent = name ? ('أهلاً ' + name) : 'أهلاً بيك';
    var h = new Date().getHours();
    document.getElementById('greet-time').textContent = h < 12 ? 'صباح الخير' : h < 18 ? 'مساء الخير' : 'مساء الخير';
    if (p.profile && typeof p.profile.points === 'number') {
      document.getElementById('pill-points').textContent = N(p.profile.points) + ' نقطة';
    }
  }).catch(function () {});

  /* ---------- المهام + السلسلة ---------- */
  Promise.all([
    SMDB.cachedJSON('tasks:' + uid, 0.25, function () { return SMDB.select('student_tasks', 'select=id,status,plan_task_id,completed_at&user_id=eq.' + uid + '&limit=500'); }).catch(function () { return []; }),
    SMDB.cachedJSON('ptasks', 1, function () { return SMDB.select('plan_tasks', 'select=id,lesson_id,scheduled_on,minutes,position&limit=1000'); }).catch(function () { return []; }),
    SMDB.cachedJSON('done:' + uid, 0.25, function () { return SMDB.select('lesson_completions', 'select=lesson_id,completed_at&user_id=eq.' + uid + '&limit=1000'); }).catch(function () { return []; })
  ]).then(function (res) {
    var tasks = res[0] || [], pts = res[1] || [], done = res[2] || [];
    var ptMap = {};
    pts.forEach(function (t) { ptMap[t.id] = t; });

    var mine = tasks.filter(function (t) { return ptMap[t.plan_task_id]; });
    var todays = mine.filter(function (t) { return ptMap[t.plan_task_id].scheduled_on === today; });

    /* السلسلة: أيام متتالية فيها إتمام درس */
    var days = {};
    done.forEach(function (d) { if (d.completed_at) days[String(d.completed_at).slice(0, 10)] = 1; });
    var streak = 0, cur = new Date();
    for (;;) {
      var k = cur.toISOString().slice(0, 10);
      if (days[k]) { streak++; cur.setDate(cur.getDate() - 1); }
      else if (k === today) { cur.setDate(cur.getDate() - 1); }
      else break;
    }
    document.getElementById('pill-streak').textContent = N(streak) + ' يوم';

    var doneToday = todays.filter(function (t) { return t.status === 'done'; }).length;
    var pct = todays.length ? Math.round((doneToday / todays.length) * 100) : 0;

    document.getElementById('today-card').innerHTML =
      '<div class="card" style="padding:16px">' +
        '<div class="row-between"><b>مهام النهارده</b>' +
          (todays.length ? '<span class="tiny">' + N(doneToday) + ' من ' + N(todays.length) + '</span>' : '') + '</div>' +
        '<div class="dash-bar"><span style="width:' + pct + '%"></span></div>' +
        (todays.length
          ? '<div class="task-list">' + todays.map(function (t) {
              var pt = ptMap[t.plan_task_id];
              var isDone = t.status === 'done';
              return '<button class="task-row' + (isDone ? ' done' : '') + '" type="button" data-task="' + E(t.id) + '" data-on="' + (isDone ? '1' : '0') + '">' +
                '<span class="task-tick" aria-hidden="true">' + (isDone ? '✓' : '') + '</span>' +
                '<span class="task-main"><b>' + (pt.minutes ? N(pt.minutes) + ' دقيقة مذاكرة' : 'مهمة') + '</b>' +
                '<span class="tiny">' + E(pt.scheduled_on || '') + '</span></span></button>';
            }).join('') + '</div>'
          : '<p class="small" style="margin-top:10px;color:var(--muted)">لسه مفيش خطة مذاكرة. حدّد موادك ووقت المذاكرة وهنجهزلك خطة يومية.</p>') +
      '</div>';

    /* ---------- التقدم ---------- */
    SMDB.catalog().then(function (cat) {
      var total = cat.totals.lessons, doneCount = done.length;
      document.getElementById('progress-card').innerHTML =
        '<div class="card" style="padding:16px">' +
          '<div class="row-between"><b>تقدمك في المنهج</b>' +
            '<span class="tiny">' + N(doneCount) + ' من ' + N(total) + ' درس</span></div>' +
          '<div class="dash-bar"><span style="width:' + Math.round((doneCount / total) * 100) + '%"></span></div>' +
          '<div class="dash-stats">' +
            '<div><b>' + N(doneCount) + '</b><span>درس خلصته</span></div>' +
            '<div><b>' + N(total - doneCount) + '</b><span>درس فاضل</span></div>' +
            '<div><b>' + N(streak) + '</b><span>يوم متواصل</span></div>' +
          '</div>' +
        '</div>';
      renderDuel(cat);
    });

    /* ضغطة على مهمة */
    document.getElementById('today-card').addEventListener('click', function (e) {
      var b = e.target.closest('.task-row');
      if (!b) return;
      var id = b.getAttribute('data-task');
      var on = b.getAttribute('data-on') === '1';
      b.disabled = true;
      SMDB.request('/rest/v1/student_tasks?id=eq.' + id, {
        method: 'PATCH',
        body: { status: on ? 'pending' : 'done', completed_at: on ? null : new Date().toISOString() }
      }).then(function () {
        SM.toast(on ? 'رجعت المهمة لليوم' : 'تمام، اتسجلت +20 نقطة');
        setTimeout(function () { location.reload(); }, 700);
      }).catch(function (err) {
        b.disabled = false;
        try { console.warn('task done failed', err); } catch (e) {}
        SM.toast('المهمة دي مربوطة باختبار — لازم تنجح فيه (60%) عشان تتقفل', 4200);
      });
    });
  });

  /* ---------- أكمل مشاهدة ---------- */
  SMDB.rpc('my_video_progress').then(function (rows) {
    var list = (rows || []).filter(function (r) { return !r.completed && r.position_s > 10; }).slice(0, 3);
    if (!list.length) return;
    document.getElementById('continue-card').innerHTML =
      '<div class="card" style="padding:16px"><b>أكمل من حيث وقفت</b>' +
      list.map(function (r) {
        return '<a class="xrow" href="lesson.html?l=' + encodeURIComponent(r.lesson_id) + '&k=' + encodeURIComponent(r.subject_key || '') + '">' +
          '<span class="xthumb" aria-hidden="true">' + SM.icon('play') + '</span>' +
          '<span class="xmain"><b>' + E(r.title_ar || 'درس') + '</b>' +
          '<span class="tiny">وقفت عند ' + N(Math.round(r.position_s / 60)) + ' دقيقة</span></span></a>';
      }).join('') + '</div>';
  }).catch(function () {});

  /* ---------- لوحة الصدارة ---------- */
  SMDB.rpc('leaderboard').then(function (rows) {
    var list = (rows || []).slice(0, 10);
    var mineRow = (rows || []).filter(function (r) { return r.me; })[0];
    if (mineRow && typeof mineRow.points === 'number') {
      var pill = document.getElementById('pill-points');
      if (pill) pill.textContent = N(mineRow.points) + ' نقطة';
    }
    if (!list.length) {
      document.getElementById('board-card').innerHTML =
        '<div class="card" style="padding:16px"><b>لوحة الصدارة</b>' +
        '<p class="tiny" style="margin-top:6px">بتظهر لما يكون فيه طلاب على نفس مسارك. لسه مفيش غيرك.</p></div>';
      return;
    }
    document.getElementById('board-card').innerHTML =
      '<div class="card" style="padding:16px"><b>لوحة الصدارة الأسبوعية</b>' +
      '<div class="board">' + list.map(function (r) {
        var medal = r.rank === 1 ? ' gold' : r.rank === 2 ? ' silver' : r.rank === 3 ? ' bronze' : '';
        return '<div class="board-row' + (r.me ? ' me' : '') + '">' +
          '<span class="board-rank' + medal + '">' + N(r.rank) + '</span>' +
          '<span class="board-name">' + E(r.name || 'طالب') + (r.me ? ' (إنت)' : '') + '</span>' +
          '<span class="board-pts">' + N(r.points) + '</span></div>';
      }).join('') + '</div></div>';
  }).catch(function () {
    document.getElementById('board-card').innerHTML =
      '<div class="card" style="padding:16px"><b>لوحة الصدارة</b>' +
      '<p class="tiny" style="margin-top:6px">مقدرناش نحمّلها دلوقتي.</p></div>';
  });


  /* ---------- المنافسة: تحدي طالب ضد طالب ---------- */
  function renderDuel(cat) {
    try {
      var host = document.getElementById('board-card');
      if (!host || document.getElementById('duel-card')) return;
      var sec = document.createElement('section');
      sec.id = 'duel-card';
      host.parentNode.insertBefore(sec, host);
      var picker = '<select class="input" id="duel-subject" style="margin-top:12px">' +
        cat.subjects.map(function (s) { return '<option value="' + E(s.id) + '">' + E(s.name) + '</option>'; }).join('') +
        '</select><button class="btn gold block" id="duel-start" type="button" data-loading="بنجهّز…" data-done="جاهز">ابدأ تحدّي</button>' +
        '<p class="tiny" id="duel-note" style="margin-top:8px"></p>';
      sec.innerHTML = '<div class="card" style="padding:16px"><b>تحدّي طالب ضد طالب</b>' +
        '<p class="tiny" style="margin-top:6px">اختار مادة، والمنصة تجهّز 8 أسئلة وتطلع كود تحدّي تبعته لصاحبك. اللي يجيب درجة أعلى ياخد النقاط.</p>' + picker + '</div>';
      var b = document.getElementById('duel-start');
      if (b) b.addEventListener('click', function () {
        var sid = document.getElementById('duel-subject').value;
        SM.btnState(b, 'loading');
        SMDB.rpc('create_duel', { p_subject: sid }).then(function (r) {
          SM.btnState(b, 'done');
          document.getElementById('duel-note').textContent = 'الكود: ' + ((r && r.code) || '') + ' — ابعته لصاحبك.';
        }).catch(function (err) {
          SM.btnState(b, 'idle');
          document.getElementById('duel-note').textContent =
            /no_questions/.test((err && err.message) || '') ? 'المادة دي ملهاش أسئلة كافية للتحدي.' : 'مقدرناش نبدأ التحدي دلوقتي.';
        });
      });
      SMDB.rpc('my_duels').then(function (list) {
        var open = (list || []).filter(function (d) { return d.status === 'open' || d.status === 'active'; })[0];
        if (!open) return;
        sec.innerHTML = '<div class="card" style="padding:16px">' +
          '<div class="row-between"><b>تحدّي شغال</b><span class="pill gold">' + E(open.code || '') + '</span></div>' +
          '<p class="tiny" style="margin-top:8px">' + E(open.subject || '') + ' · ' + E(open.quiz || '') + '</p>' +
          '<div class="duel-scores">' +
            '<div><b>' + N(open.my_score || 0) + '</b><span>إنت</span></div>' +
            '<div class="duel-vs">ضد</div>' +
            '<div><b>' + N(open.their_score || 0) + '</b><span>الخصم</span></div></div></div>';
      }).catch(function () {});
    } catch (e) {}
  }

  document.getElementById('built').textContent = '';
})();
