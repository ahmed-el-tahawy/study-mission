/* ==========================================================================
   STUDY MISSION — مشغّل فيديوهات الدرس
   - الفيديوهات من جدول videos (المتاح واللي الإدمبد بتاعه متأكد منه بس)
   - المشاهدة جوّه المنصة بمشغّل يوتيوب الرسمي (بلا كوكيز)
   - آخر نقطة مشاهدة محفوظة في المتصفح، وللطلاب المسجّلين كمان في الداتابيز
   - علامة "اتشاهد" لما يوصل ٩٢٪
   - لو الدرس ملوش فيديو: حالة فاضية صريحة، مش زر ميّت
   ========================================================================== */
(function () {
  'use strict';
  var N = SM.num, E = SM.esc;
  var LS = 'sm.vp.';                 /* آخر نقطة لكل فيديو، للزائر */
  var ytQueue = [], ytReady = false, ytLoading = false;
  var current = null;                /* {id, player, saveTimer} */

  function secs(s) {
    s = Math.max(0, Math.round(s || 0));
    var m = Math.floor(s / 60), r = s % 60;
    return N(m) + ':' + (r < 10 ? '0' : '') + N(r);
  }
  function pct(a, b) { return b ? Math.min(100, Math.round(a / b * 100)) : 0; }

  function localGet(yt) {
    try { return JSON.parse(localStorage.getItem(LS + yt) || 'null'); } catch (e) { return null; }
  }
  function localSet(yt, p, d, done) {
    try { localStorage.setItem(LS + yt, JSON.stringify({ p: Math.round(p), d: Math.round(d || 0), done: !!done, at: Date.now() })); } catch (e) {}
  }

  /* مزامنة مع الداتابيز للطلاب المسجّلين — من غير ما توقف الواجهة لو فشلت */
  function push(id, position, completed) {
    if (!SM.signedIn || !SM.signedIn()) return;
    SMDB.rpc('video_progress_save', { p_video: id, p_position: Math.round(position), p_completed: !!completed })
      .catch(function () {});
  }

  function ensureApi(cb) {
    if (ytReady && window.YT && window.YT.Player) return cb();
    ytQueue.push(cb);
    if (ytLoading) return;
    ytLoading = true;
    var tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
    window.onYouTubeIframeAPIReady = function () {
      ytReady = true;
      var q = ytQueue; ytQueue = [];
      q.forEach(function (f) { try { f(); } catch (e) {} });
    };
  }

  function stopCurrent() {
    if (!current) return;
    clearInterval(current.saveTimer);
    try { var p = current.player.getCurrentTime(); var d = current.player.getDuration();
      localSet(current.yt, p, d, current.done); push(current.id, p, current.done); } catch (e) {}
    try { current.player.destroy(); } catch (e) {}
    current = null;
  }

  function play(v, mount, row) {
    if (current && current.yt === v.yt_video_id) return;
    stopCurrent();
    mount.innerHTML = '<div class="vframe"><div id="yt-' + E(v.yt_video_id) + '"></div></div>';
    row.classList.add('playing');
    var saved = localGet(v.yt_video_id);
    var startAt = saved && saved.p > 8 ? saved.p : 0;

    ensureApi(function () {
      current = { id: v.id, yt: v.yt_video_id, done: !!(saved && saved.done), saveTimer: 0 };
      current.player = new window.YT.Player('yt-' + v.yt_video_id, {
        videoId: v.yt_video_id,
        host: 'https://www.youtube-nocookie.com',
        playerVars: { rel: 0, modestbranding: 1, playsinline: 1, start: startAt, origin: location.origin },
        events: {
          onReady: function (e) {
            var d = e.target.getDuration();
            if (startAt && d && startAt < d - 15) {
              var note = row.querySelector('.vresume');
              if (note) note.innerHTML = SM.icon('play') + '<span>بنكمّل من ' + secs(startAt) + '</span>';
            }
          },
          onStateChange: function (e) {
            var YT = window.YT;
            if (e.data === YT.PlayerState.PLAYING) {
              clearInterval(current.saveTimer);
              current.saveTimer = setInterval(function () { tick(v, row); }, 5000);
            } else {
              clearInterval(current.saveTimer);
              tick(v, row);
            }
            if (e.data === YT.PlayerState.ENDED) tick(v, row, true);
          }
        }
      });
    });
  }

  function tick(v, row, ended) {
    if (!current || !current.player || !current.player.getCurrentTime) return;
    var p = current.player.getCurrentTime(), d = current.player.getDuration() || v.duration_s || 0;
    if (!d) return;
    var done = ended || p / d >= 0.92;
    if (done) current.done = true;
    localSet(v.yt_video_id, p, d, current.done);
    push(v.id, p, current.done);
    var bar = row.querySelector('.vbar i');
    if (bar) bar.style.width = pct(p, d) + '%';
    var lab = row.querySelector('.vpct');
    if (lab) lab.textContent = done ? 'اتشاهد' : 'شاهدت ' + N(pct(p, d)) + '٪';
    if (done) row.classList.add('watched');
  }

  function rowHTML(v, i) {
    var saved = localGet(v.yt_video_id);
    var done = saved && saved.done;
    var watched = saved && saved.d > 0 ? pct(saved.p, saved.d) : 0;
    var teacher = (v.teachers && v.teachers.name_ar) ? v.teachers.name_ar : '';
    var meta = [];
    if (teacher) meta.push('<span>' + E(teacher) + '</span>');
    if (v.duration_s) meta.push('<span>' + secs(v.duration_s) + '</span>');
    return '<div class="vrow' + (done ? ' watched' : '') + '" data-yt="' + E(v.yt_video_id) + '">' +
      '<button class="vhit" type="button" aria-label="تشغيل: ' + E(v.title_ar) + '">' +
        '<span class="vico">' + SM.icon(done ? 'check' : 'play') + '</span>' +
        '<span class="vtext"><b>' + E(v.title_ar) + '</b>' +
          (v.kind === 'unit' ? '<span class="vchip">فيديو الوحدة كاملة</span>' : '') +
          '<span class="vmeta">' + meta.map(function (m, k) { return (k ? '<i class="msep"></i>' : '') + m; }).join('') +
          '<i class="msep"></i><span class="vpct">' + (done ? 'اتشاهد' : (watched ? 'شاهدت ' + N(watched) + '٪' : 'لسه ما اتفرجتش')) + '</span></span>' +
        '</span>' +
      '</button>' +
      '<div class="vbar"><i style="width:' + (done ? 100 : watched) + '%"></i></div>' +
      '<div class="vmount"></div>' +
      '<div class="vresume"></div>' +
      '</div>';
  }

  var painted = '';           /* بصمة اللي مرسوم دلوقتي */
  function sig(rows) {
    return (rows || []).map(function (r) { return (r.title_ar || '') + '|' + (r.yt_video_id || '') + '|' + (r.kind || ''); }).join('#');
  }

  function fetchRows(cacheKey, filter) {
    return SMDB.cachedJSON(cacheKey, 6, function () {
      return SMDB.select('videos', 'select=id,title_ar,yt_video_id,duration_s,sort,kind,teachers(name_ar)' +
        '&' + filter + '&status=eq.published&embeddable=is.true&order=sort.asc');
    });
  }
  function emptyBox(host) {
    host.innerHTML = '<div class="vempty">' + SM.icon('play') +
      '<b>فيديوهات الدرس ده لسه ما اترفعتش</b>' +
      '<p>الفيديوهات بتتضاف من الإدارة بعد مراجعتها. لحد ما تنزل، أسئلة الدرس تحت جاهزة تحلّها.</p>' +
      '<a class="btn secondary sm" href="#qs">حل أسئلة الدرس</a></div>';
  }
  /* الفيديوهات بتتجاب بالدرس؛ ولو الدرس ملوش فيديو بنجيب فيديو الوحدة (kind=unit من غير lesson_id) */
  function render(host, lessonId, seed, unitId) {
    if (seed && seed.length) {
      var seeded = seed.map(function (a) { return { title_ar: a[0], yt_video_id: a[1], duration_s: a[2], kind: a[3] }; });
      painted = sig(seeded);
      paint(host, seeded);
    }
    fetchRows('vles2:' + lessonId, 'lesson_id=eq.' + encodeURIComponent(lessonId))
      .then(function (rows) {
        if (rows && rows.length) {
          if (painted && sig(rows) === painted) return;
          paint(host, rows);
          return;
        }
        if (!unitId) { if (!painted) emptyBox(host); return; }
        return fetchRows('vunit2:' + unitId, 'unit_id=eq.' + encodeURIComponent(unitId) + '&kind=eq.unit')
          .then(function (ur) {
            if (ur && ur.length) {
              if (painted && sig(ur) === painted) return;
              paint(host, ur);
              return;
            }
            if (!painted) emptyBox(host);
          });
      })
      .catch(function () { if (!painted) emptyBox(host); });
  }

  function paint(host, rows) {
        painted = sig(rows);   /* عشان أي رندر أقدم ميطمسش اللي اترسم */
        var hasUnit = false;
        for (var ui = 0; ui < rows.length; ui++) if (rows[ui].kind === 'unit') hasUnit = true;
        host.innerHTML = '<div class="vhead"><h2 class="h2">فيديوهات الدرس</h2>' +
          '<span class="vcount">' + N(rows.length) + (rows.length === 1 ? ' فيديو' : ' فيديو') + '</span></div>' +
          (hasUnit
            ? '<div class="vunit"><span class="vtag">فيديو الوحدة كاملة</span>' +
              '<p>الدرس ده لسه ملوش فيديو بعنوانه. اللي تحت بيشرح <b>الوحدة كاملة</b>، مش الدرس لوحده.</p></div>'
            : '') +
          '<div class="vlist">' + rows.map(rowHTML).join('') + '</div>';

        Array.prototype.forEach.call(host.querySelectorAll('.vrow'), function (row) {
          var v = null;
          for (var i = 0; i < rows.length; i++) if (rows[i].yt_video_id === row.getAttribute('data-yt')) v = rows[i];
          row.querySelector('.vhit').addEventListener('click', function () {
            play(v, row.querySelector('.vmount'), row);
            row.querySelector('.vmount').scrollIntoView({ block: 'center', behavior: 'smooth' });
          });
        });
  }

  window.addEventListener('pagehide', stopCurrent);
  document.addEventListener('visibilitychange', function () { if (document.hidden) stopCurrent(); });

  /* بذرة من الملف الثابت — بترسم بس لو لسه مفيش حاجة مرسومة */
  function seed(host, arr) {
    if (painted || !arr || !arr.length) return;
    var rows = arr.map(function (a) { return { title_ar: a[0], yt_video_id: a[1], duration_s: a[2], kind: a[3] }; });
    painted = sig(rows);
    paint(host, rows);
  }

  window.SMV = { render: render, seed: seed, stop: stopCurrent, secs: secs };
})();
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

    out.units.forEach(function (u) { u.lessons.forEach(function (l) { flat.push({ l: l, unit: u.name, uid: u.uid }); }); });
    for (i = 0; i < flat.length; i++) if (flat[i].l.id === lid) at = i;
    if (flat[at].l.id !== lid) { fail('الدرس ده مش في المادة دي.'); return; }

    les = flat[at].l;
    /* عناوين الفيديوهات جاية مع الاوتلاين الثابت: بنرسم فورًا من غير رحلة للداتابيز */
    if (window.SMV && les.v && les.v.length) SMV.seed(document.getElementById('vids'), les.v);
    if (window.SMV && !(les.v && les.v.length)) SMV.render(document.getElementById('vids'), lid, null, flat[at].uid);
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
