/* ==========================================================================
   STUDY MISSION — إدارة الفيديوهات
   - قايمة الفيديوهات بحالة كل واحد (مسودة / منشور / موقوف)
   - إضافة فيديو: مادة ← درس ← عنوان ← لينك يوتيوب
   - اختبار الإدمبد بمشغّل يوتيوب نفسه (بدون أي مفتاح API في المتصفح):
     لو صاحب الفيديو مانع العرض جوه مواقع تانية، يوتيوب بيرجّع خطأ 101/150
     وبنوقف الفيديو قبل ما ينشر
   ========================================================================== */
(function () {
  'use strict';
  var N = SM.num, E = SM.esc;
  var $ = function (id) { return document.getElementById(id); };
  var cat = null, outl = {}, ytPlayer = null, lastCheck = null;

  function gate(html) { $('gate').innerHTML = html; $('admin').hidden = true; }

  if (!SM.signedIn()) {
    gate('<div class="lock">' + SM.icon('lock') + '<b>الإدارة للطلاب المسجّلين بس</b>' +
      '<p>سجّل دخولك بحساب الإدارة.</p>' +
      '<a class="btn" href="login.html?next=' + encodeURIComponent('admin-videos.html') + '">ادخل على حسابك</a></div>');
    return;
  }

  function ytId(s) {
    s = String(s || '').trim();
    var m = /(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/.exec(s);
    if (m) return m[1];
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    return '';
  }

  function loadApi(cb) {
    if (window.YT && window.YT.Player) return cb();
    var t = document.createElement('script');
    t.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(t);
    window.onYouTubeIframeAPIReady = cb;
  }

  /* اختبار حقيقي: نشغّل المشغّل ونشوف يوتيوب بيقول إيه */
  function testEmbed(id, done) {
    $('a-player').innerHTML = '<div class="vframe" style="margin:14px 0"><div id="yt-test"></div></div>';
    loadApi(function () {
      if (ytPlayer) { try { ytPlayer.destroy(); } catch (e) {} }
      ytPlayer = new window.YT.Player('yt-test', {
        videoId: id, host: 'https://www.youtube-nocookie.com',
        playerVars: { rel: 0, playsinline: 1, origin: location.origin },
        events: {
          onReady: function () { done({ ok: true, note: 'المشغّل اشتغل' }); },
          onError: function (e) {
            var c = e.data;
            done({ ok: false, note: c === 101 || c === 150 ? 'صاحب الفيديو مانع العرض جوه مواقع تانية'
              : c === 100 ? 'الفيديو مش موجود أو خاص' : 'يوتيوب رجّع خطأ ' + c });
          }
        }
      });
    });
  }

  function row(v) {
    var st = v.status === 'published' ? '<span class="pill">منشور</span>'
      : v.status === 'blocked' ? '<span class="pill">موقوف</span>' : '<span class="pill neutral">مسودة</span>';
    return '<div class="vrow" data-id="' + E(v.id) + '" style="display:block">' +
      '<div style="padding:14px">' +
        '<div class="row-between" style="gap:10px"><b style="font-size:14.5px">' + E(v.title) + '</b>' + st + '</div>' +
        '<div class="vmeta" style="margin-top:6px">' +
          '<span>' + E(v.subject || '') + '</span><i class="msep"></i>' +
          '<span>' + E(v.unit || '') + '</span><i class="msep"></i>' +
          '<span>' + E(v.lesson || '') + '</span>' +
          (v.teacher ? '<i class="msep"></i><span>' + E(v.teacher) + '</span>' : '') +
        '</div>' +
        '<div class="row-between" style="gap:8px;margin-top:10px">' +
          '<a class="btn secondary sm" href="https://www.youtube.com/watch?v=' + E(v.yt) + '" target="_blank" rel="noopener">الفيديو على يوتيوب</a>' +
          '<span style="display:flex;gap:8px">' +
            '<button class="btn sm" data-act="pub" data-id="' + E(v.id) + '">' +
              (v.status === 'published' ? 'وقف النشر' : 'انشر') + '</button>' +
            '<button class="btn secondary sm" data-act="del" data-id="' + E(v.id) + '">احذف</button>' +
          '</span>' +
        '</div>' +
      '</div></div>';
  }

  function refresh() {
    $('list').innerHTML = '<div class="skeleton sk-line w60"></div>';
    SMDB.rpc('admin_video_list', {}).then(function (rows) {
      if (!rows || !rows.length) {
        $('list').innerHTML = '<div class="vempty">' + SM.icon('play') + '<b>مفيش فيديوهات لسه</b>' +
          '<p>أول فيديو تضيفه هيظهر هنا، والطلاب هيشوفوه بعد ما تنشره.</p></div>';
        return;
      }
      $('list').innerHTML = '<div class="vhead"><h2 class="h2">الفيديوهات (' + N(rows.length) + ')</h2></div>' +
        '<div class="vlist">' + rows.map(row).join('') + '</div>';
      Array.prototype.forEach.call($('list').querySelectorAll('[data-act]'), function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-id'), act = b.getAttribute('data-act');
          if (act === 'del') {
            if (!confirm('تحذف الفيديو ده؟')) return;
            SMDB.rpc('admin_video_delete', { p_id: id }).then(refresh).catch(function (e) { alert(e.message); });
            return;
          }
          var v = null;
          rows.forEach(function (r) { if (r.id === id) v = r; });
          if (!v) return;
          SMDB.rpc('admin_video_save', {
            p_id: id, p_lesson: v.lesson_id, p_teacher: null, p_title: v.title, p_yt: v.yt,
            p_status: v.status === 'published' ? 'draft' : 'published', p_sort: v.sort || 0
          }).then(refresh).catch(function (e) { alert(e.message); });
        });
      });
    }).catch(function (e) {
      gate('<div class="lock">' + SM.icon('lock') + '<b>الحساب ده مش حساب إدارة</b>' +
        '<p>' + E(e.message || 'not_allowed') + ' — الإدارة محتاجة حساب بدور admin.</p>' +
        '<a class="btn secondary" href="index.html">رجوع للرئيسية</a></div>');
    });
  }

  Promise.all([SMDB.catalog(), SMDB.select('teachers', 'select=id,name_ar&order=sort.asc')])
    .then(function (both) {
      cat = both[0];
      var teachers = both[1] || [];
      $('admin').hidden = false;
      $('a-subj').innerHTML = cat.subjects.map(function (s) {
        return '<option value="' + E(s.k) + '">' + E(s.name) + '</option>';
      }).join('');
      $('a-teacher').innerHTML = '<option value="">— بدون —</option>' + teachers.map(function (t) {
        return '<option value="' + E(t.id) + '">' + E(t.name_ar) + '</option>';
      }).join('');

      function fillLessons() {
        var k = $('a-subj').value;
        var render = function (o) {
          outl[k] = o;
          var html = '';
          o.units.forEach(function (u) {
            u.lessons.forEach(function (l) {
              html += '<option value="' + E(l.id) + '">' + E(u.name) + ' — ' + E(l.t) + '</option>';
            });
          });
          $('a-lesson').innerHTML = html;
        };
        if (outl[k]) return render(outl[k]);
        $('a-lesson').innerHTML = '<option>بيحمّل…</option>';
        SMDB.outline(k).then(render);
      }
      $('a-subj').addEventListener('change', fillLessons);
      fillLessons();
      refresh();
    })
    .catch(function () {
      gate('<div class="state error"><span class="ico">' + SM.icon('error') + '</span>' +
        '<b>مقدرناش نحمّل البيانات</b><p>جرّب تحدّث الصفحة.</p></div>');
    });

  $('a-test').addEventListener('click', function () {
    var id = ytId($('a-yt').value);
    var out = $('a-out');
    out.style.display = 'block';
    if (!id) { out.textContent = 'اللينك مش مظبوط. الصق لينك يوتيوب أو الـID (11 حرف).'; lastCheck = null; return; }
    out.textContent = 'بنجرّب نشغّل الفيديو…';
    testEmbed(id, function (res) {
      lastCheck = res;
      out.textContent = res.ok ? 'تمام: الفيديو بيتعرض جوه المنصة.' : 'مش هينفع ينشر: ' + res.note + '.';
    });
  });

  $('a-save').addEventListener('click', function () {
    var id = ytId($('a-yt').value);
    var out = $('a-out');
    out.style.display = 'block';
    if (!id) { out.textContent = 'اللينك مش مظبوط.'; return; }
    if (!lastCheck) { out.textContent = 'اختبر الإدمبد الأول — مفيش فيديو بيتحفظ قبل الاختبار.'; return; }
    var body = {
      p_id: null, p_lesson: $('a-lesson').value,
      p_teacher: $('a-teacher').value || null,
      p_title: $('a-title').value.trim() || 'فيديو الدرس',
      p_yt: id, p_status: lastCheck.ok ? 'published' : 'blocked', p_sort: 0
    };
    SMDB.rpc('admin_video_save', body).then(function (newId) {
      return SMDB.rpc('admin_video_mark_check', { p_id: newId, p_embeddable: !!lastCheck.ok, p_note: lastCheck.note });
    }).then(function () {
      out.textContent = lastCheck.ok ? 'اتحفظ واتنشر.' : 'اتحفظ كموقوف — الطلاب مش هيشوفوه.';
      $('a-title').value = ''; $('a-yt').value = ''; lastCheck = null;
      $('a-player').innerHTML = '';
      refresh();
    }).catch(function (e) { out.textContent = 'مقدرناش نحفظ: ' + e.message; });
  });
})();
