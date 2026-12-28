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
