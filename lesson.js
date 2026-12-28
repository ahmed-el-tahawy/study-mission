/* صفحة الدرس — مشغّل فوق، وأربع تبويبات: شرح / ملخص / تدريب / ملاحظاتي */
(function () {
  'use strict';
  var N = SM.num, E = SM.esc;
  var p = new URLSearchParams(location.search);
  var key = p.get('k') || '';
  var lid = p.get('l') || '';
  var subj = null, les = null, flat = [], at = 0;

  function fail(msg) {
    document.getElementById('explain').innerHTML =
      '<div class="state"><span class="ico">' + SM.icon('empty') + '</span><b>مش لاقيين الدرس</b><p>' + E(msg) + '</p>' +
      '<a class="btn" href="subjects.html">كل المواد</a></div>';
  }
  if (!key || !lid) { fail('اللينك ناقص. افتح الدرس من صفحة المادة.'); return; }

  /* ---------- التبويبات ---------- */
  var tabs = document.getElementById('les-tabs');
  var PANES = { explain: 'pane-explain', summary: 'pane-summary', practice: 'pane-practice', mine: 'pane-mine' };
  tabs.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tab]');
    if (!b) return;
    var id = b.getAttribute('data-tab');
    Array.prototype.forEach.call(tabs.querySelectorAll('button'), function (x) {
      var on = x === b;
      x.classList.toggle('active', on);
      x.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    Object.keys(PANES).forEach(function (k) { document.getElementById(PANES[k]).hidden = k !== id; });
    try { b.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (err) {}
  });

  /* ---------- إتمام الدرس ---------- */
  function completeHTML(done) {
    if (!SM.signedIn()) {
      return '<div class="note">' + SM.icon('lock') + '<span>سجّل دخولك عشان نتحفظ إنك خلّصت الدرس وتاخد نقاطه. ' +
        '<a href="login.html?next=' + encodeURIComponent(location.pathname + location.search) + '">ادخل</a></span></div>';
    }
    if (done) {
      return '<div class="card" style="padding:14px"><div class="row-between"><b>الدرس ده متسجّل إنك خلّصته</b>' +
        '<span class="pill green">تم</span></div></div>';
    }
    return '<button class="btn" id="btn-complete" type="button" data-loading="بنسجّل…" data-done="اتسجل ✓">أتممت الدرس</button>' +
      '<p class="tiny" style="margin-top:8px" id="complete-note"></p>';
  }

  function wireComplete() {
    var b = document.getElementById('btn-complete');
    if (!b) return;
    b.addEventListener('click', function () {
      SM.btnState(b, 'loading');
      var today = new Date().toISOString().slice(0, 10);
      SMDB.select('student_tasks', 'select=id,status,plan_task_id&user_id=eq.' + SMDB.me().id + '&limit=200')
        .then(function (rows) {
          return SMDB.select('plan_tasks', 'select=id,lesson_id,scheduled_on&lesson_id=eq.' + lid + '&limit=50')
            .then(function (pts) { return { rows: rows || [], pts: pts || [] }; });
        })
        .then(function (both) {
          var ids = {};
          both.pts.forEach(function (t) { ids[t.id] = t; });
          var task = null;
          both.rows.forEach(function (r) { if (ids[r.plan_task_id] && !task) task = r; });
          if (!task) {
            SM.btnState(b, 'idle');
            document.getElementById('complete-note').textContent =
              'الدرس ده مش في خطة مذاكرتك الحالية، فمفيش مهمة تتعلّم عليها. ضيفه من لوحة المهام وهيتسجل من هنا.';
            return;
          }
          SMDB.request('/rest/v1/student_tasks?id=eq.' + task.id, {
            method: 'PATCH', body: { status: 'done', completed_at: new Date().toISOString() }
          }).then(function () {
            SM.btnState(b, 'done');
            SM.toast('اتسجل إنك خلّصت الدرس');
            setTimeout(function () { document.getElementById('complete-wrap').innerHTML = completeHTML(true); }, 1200);
          }).catch(function () {
            SM.btnState(b, 'error');
          });
        })
        .catch(function () { SM.btnState(b, 'error'); });
    });
  }

  /* ---------- التشغيل ---------- */
  /* الفيديوهات بتبدأ تتحمّل من أول لحظة، بالتوازي مع الكتالوج — مش بعد ما يخلصوا */
  if (window.SMV && lid) SMV.render(document.getElementById('vids'), lid);

  Promise.all([SMDB.catalog(), SMDB.outline(key)]).then(function (both) {
    var cat = both[0], out = both[1], i;
    for (i = 0; i < cat.subjects.length; i++) if (cat.subjects[i].k === key) subj = cat.subjects[i];
    if (!subj || !out) { fail('المادة مش موجودة.'); return; }

    out.units.forEach(function (u) { u.lessons.forEach(function (l) { flat.push({ l: l, unit: u.name }); }); });
    for (i = 0; i < flat.length; i++) if (flat[i].l.id === lid) at = i;
    if (flat[at].l.id !== lid) { fail('الدرس ده مش في المادة دي.'); return; }

    les = flat[at].l;
    /* عناوين الفيديوهات جاية مع الاوتلاين الثابت: بنرسم فورًا من غير رحلة للداتابيز */
    if (window.SMV && les.v && les.v.length) SMV.seed(document.getElementById('vids'), les.v);
    var prev = flat[at - 1], next = flat[at + 1];

    document.title = les.t + ' — ستادي ميشن';
    document.getElementById('les-name').textContent = les.t;
    var parts = les.p ? String(les.p).split('—').map(function (x) { return x.trim(); }).filter(Boolean) : [];
    document.getElementById('les-meta').textContent =
      flat[at].unit + ' · ' + N(at + 1) + ' من ' + N(flat.length) + (parts.length ? ' · ' + parts[0] : '');
    document.getElementById('les-back').setAttribute('href', 'subject.html?k=' + encodeURIComponent(key));
    document.getElementById('foot-sub').textContent = 'ستادي ميشن · ' + subj.name;
    document.getElementById('built').textContent = 'المحتوى محدّث ' + SM.date(cat.built);
    document.getElementById('les-bar').style.width = Math.round(((at + 1) / flat.length) * 100) + '%';


    var meta = [];
    if (parts.length) meta.push(E(parts[0]));
    if (les.m) meta.push(N(les.m) + ' دقيقة');
    if (les.q) meta.push(N(les.q) + ' سؤال اختيار');
    if (les.e) meta.push(N(les.e) + ' مقالي');
    document.getElementById('explain').innerHTML =
      '<div class="card" style="padding:14px;margin-top:12px">' +
        '<div class="row-between"><b>' + E(les.t) + '</b><span class="pill neutral">' + E(flat[at].unit) + '</span></div>' +
        '<p class="tiny" style="margin-top:8px">' + meta.join(' · ') + '</p>' +
      '</div>';
    document.getElementById('summary').innerHTML =
      '<div class="state"><span class="ico">' + SM.icon('note') + '</span><b>الملخص لسه مش موجود</b>' +
      '<p>مفيش ملخص مكتوب ومراجع للدرس ده لحد دلوقتي، ومش هنحط ملخص من غير مراجعة.</p></div>';
    document.getElementById('mine').innerHTML =
      '<div class="state"><span class="ico">' + SM.icon('note') + '</span><b>ملاحظاتك لسه مش متاحة</b>' +
      '<p>دفتر الملاحظات جاي في مرحلة جاية. لحد ساعتها استخدم ورقة أو أي تطبيق ملاحظات.</p></div>';
    document.getElementById('complete-wrap').innerHTML = completeHTML(false);
    wireComplete();

    document.getElementById('steps').innerHTML =
      (prev
        ? '<a class="btn secondary sm" href="lesson.html?k=' + encodeURIComponent(key) + '&l=' + encodeURIComponent(prev.l.id) + '">' +
          SM.icon('next') + ' الدرس السابق</a>'
        : '<span></span>') +
      (next
        ? '<a class="btn sm" href="lesson.html?k=' + encodeURIComponent(key) + '&l=' + encodeURIComponent(next.l.id) + '">' +
          'الدرس اللي بعده ' + SM.icon('prev') + '</a>'
        : '<a class="btn secondary sm" href="subject.html?k=' + encodeURIComponent(key) + '">آخر درس في المادة</a>');

    /* ---------- التدريب: أسئلة الدرس من قاعدة البيانات ---------- */
    var host = document.getElementById('qs');
    if (!SM.signedIn()) {
      host.innerHTML = '<div class="lock">' + SM.icon('lock') +
        '<b>أسئلة الدرس للطلاب المسجّلين</b>' +
        '<p>الفيديو معروض كامل. سجّل دخولك عشان تشوف أسئلة الدرس وتحلّها وتتابع تقدمك.</p>' +
        '<a class="btn" href="login.html?next=' + encodeURIComponent(location.pathname + location.search) + '">ادخل على حسابك</a></div>';
      return;
    }
    host.innerHTML = '<div class="skeleton sk-line w60"></div>';
    SMDB.cachedJSON('qs:' + subj.id + ':' + lid, 24, function () { return SMDB.lessonQuestions(subj.id, lid); }).then(function (res) {
      var g = (res && res.groups && res.groups[0]) || null;
      if (!g || (!g.mcq.length && !g.essay.length)) {
        host.innerHTML = '<div class="state"><span class="ico">' + SM.icon('empty') + '</span>' +
          '<b>الدرس ده لسه مله أسئلة</b><p>الأسئلة بتتضاف مع تحديث المحتوى.</p></div>';
        return;
      }
      var html = '';
      if (g.mcq.length) {
        html += '<h2 class="h2" style="margin:12px 0">أسئلة اختيار (' + N(g.mcq.length) + ')</h2>';
        html += g.mcq.map(function (q, i) {
          var opts = (q.options || []).map(function (o, oi) {
            return '<span class="opt"><i>' + N(oi + 1) + '</i><span>' + E(o) + '</span></span>';
          }).join('');
          return '<div class="q-card"><div class="q-num">سؤال ' + N(i + 1) + '</div>' +
            '<div class="q-prompt">' + E(q.prompt) + '</div><div class="opt-row">' + opts + '</div></div>';
        }).join('');
      }
      if (g.essay.length) {
        html += '<h2 class="h2" style="margin:26px 0 12px">أسئلة مقالية (' + N(g.essay.length) + ')</h2>';
        html += g.essay.map(function (q, i) {
          return '<div class="q-card"><div class="q-num">مقالي ' + N(i + 1) + '</div>' +
            '<div class="q-prompt">' + E(q.prompt) + '</div></div>';
        }).join('');
      }
      host.innerHTML = html;
    }).catch(function (err) {
      if (err && (err.status === 401 || /auth_required|jwt|expired/i.test(err.message || ''))) {
        host.innerHTML = '<div class="lock">' + SM.icon('lock') +
          '<b>الجلسة خلصت</b><p>سجّل دخولك تاني عشان تشوف الأسئلة.</p>' +
          '<a class="btn" href="login.html?next=' + encodeURIComponent(location.pathname + location.search) + '">ادخل تاني</a></div>';
        return;
      }
      host.innerHTML = '<div class="state error"><span class="ico">' + SM.icon('error') + '</span>' +
        '<b>مقدرناش نحمّل أسئلة الدرس</b><p>جرّب تحدّث الصفحة.</p></div>';
    });
  }).catch(function () { fail('النت فصل أو الملف مش موجود. جرّب تحدّث الصفحة.'); });
})();
