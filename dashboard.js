/* لوحة الطالب — كل رقم من الداتابيز: المهام، النقاط، السلسلة، لوحة الصدارة */
(function () {
  'use strict';
  var N = SM.num, E = SM.esc;
  var today = new Date().toISOString().slice(0, 10);

  function gate(html) { document.getElementById('dash-gate').innerHTML = html; }

  if (!SM.signedIn()) {
    var pills = document.querySelector('.dash-pills');
    if (pills) pills.hidden = true;
    gate('<div class="card" style="padding:16px;margin-bottom:14px">' +
      '<b>لوحتك محتاجة حساب</b>' +
      '<p class="tiny" style="margin-top:6px">المهام والنقاط والسلسلة بتتحفظ في حسابك.</p>' +
      '<a class="btn gold block" style="margin-top:12px" href="login.html?next=' +
      encodeURIComponent(location.pathname) + '">ادخل على حسابك</a></div>');
    document.getElementById('today-card').innerHTML = '';
    return;
  }

  var uid = SMDB.me().id;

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
    SMDB.select('student_tasks', 'select=id,status,plan_task_id,completed_at&user_id=eq.' + uid + '&limit=500').catch(function () { return []; }),
    SMDB.select('plan_tasks', 'select=id,lesson_id,scheduled_on,minutes,position&limit=1000').catch(function () { return []; }),
    SMDB.select('lesson_completions', 'select=lesson_id,completed_at&user_id=eq.' + uid + '&limit=1000').catch(function () { return []; })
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
          '<span class="tiny">' + N(doneToday) + ' من ' + N(todays.length) + '</span></div>' +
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
          : '<p class="tiny" style="margin-top:10px">مفيش مهام مجدولة للنهارده. أول ما تنشر خطة مذاكرة هتلاقي مهامك هنا.</p>') +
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
      }).catch(function () { b.disabled = false; SM.toast('مقدرناش نحفظ، جرّب تاني'); });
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

  document.getElementById('built').textContent = '';
})();
