/* حسابي — بيانات الطالب وحالة الاشتراك */
(function () {
  'use strict';
  var N = SM.num, E = SM.esc;
  var head = document.getElementById('acc-head'), body = document.getElementById('acc-body');

  if (!SM.signedIn()) {
    head.innerHTML = '<div class="card" style="padding:16px"><b>محتاج تسجل دخول</b>' +
      '<a class="btn gold block" style="margin-top:12px" href="login.html?next=' +
      encodeURIComponent(location.pathname) + '">ادخل على حسابك</a></div>';
    return;
  }

  Promise.all([
    SMDB.profile().catch(function () { return {}; }),
    SMDB.rpc('my_access').catch(function () { return null; }),
    SMDB.catalog().catch(function () { return null; })
  ]).then(function (res) {
    var p = res[0] || {}, access = res[1], cat = res[2];
    var name = (p.user && p.user.name) || (p.profile && p.profile.alias) || 'طالب';
    var phone = (p.user && p.user.phone) || '';
    var masked = phone ? phone.replace(/(\d{3})\d{4}(\d{3})/, '$1****$2') : '';
    var trackName = '';
    if (cat && p.profile && p.profile.track_id) {
      (cat.tracks || []).forEach(function (t) { if (t.id === p.profile.track_id) trackName = t.name; });
    }
    var pts = (p.profile && typeof p.profile.points === 'number') ? p.profile.points : 0;

    head.innerHTML = '<div class="card" style="padding:18px;text-align:center">' +
      '<div class="acc-avatar">' + E(String(name).trim().charAt(0)) + '</div>' +
      '<h1 class="h2" style="margin-top:10px">' + E(name) + '</h1>' +
      '<p class="tiny">' + E(masked) + (trackName ? ' · ' + E(trackName) : '') + '</p>' +
      '<div class="dash-stats" style="margin-top:14px"><div><b>' + N(pts) + '</b><span>نقطة</span></div>' +
        '<div><b>' + (access && access.active ? N(access.days_left) : '0') + '</b><span>يوم متبقي</span></div>' +
        '<div><b>' + (access && access.active ? 'مفتوح' : 'موقوف') + '</b><span>الاشتراك</span></div></div>' +
    '</div>';

    body.innerHTML = '<div class="card" style="padding:16px;margin-top:12px">' +
      '<b>الاشتراك</b>' +
      '<p class="tiny" style="margin-top:6px">' +
        (access && access.active
          ? 'حسابك مفتوح' + (access.ends_on ? ' لحد ' + E(access.ends_on) : '') + '.'
          : 'مفيش اشتراك نشط على الحساب ده دلوقتي.') +
      '</p></div>' +
      '<div class="card" style="padding:16px;margin-top:12px"><b>الاسم اللي بيظهر</b>' +
      '<p class="tiny" style="margin-top:6px">ده الاسم اللي بيظهر في لوحة الصدارة.</p>' +
      '<div style="display:flex;gap:8px;margin-top:10px"><input class="input" id="acc-alias" value="' + E(name) + '" maxlength="24">' +
      '<button class="btn" id="acc-save" type="button" data-loading="بنحفظ…" data-done="اتحفظ">حفظ</button></div>' +
      '<p class="tiny" id="acc-note" style="margin-top:8px"></p></div>' +
      '<div class="card" style="padding:16px;margin-top:12px"><b>روابط سريعة</b>' +
      '<div class="acc-links"><a href="dashboard.html">مهامي ونقاطي</a><a href="subjects.html">المواد</a>' +
      '<a href="exam.html">الاختبارات</a></div></div>' +
      '<button class="btn secondary block" id="acc-out" type="button" style="margin-top:16px">تسجيل الخروج</button>';

    var save = document.getElementById('acc-save');
    if (save) save.addEventListener('click', function () {
      var v = document.getElementById('acc-alias').value.trim();
      if (v.length < 3) { document.getElementById('acc-note').textContent = 'الاسم لازم 3 حروف على الأقل.'; return; }
      SM.btnState(save, 'loading');
      SMDB.rpc('set_alias', { p_alias: v }).then(function () {
        SM.btnState(save, 'done');
        document.getElementById('acc-note').textContent = 'اتحفظ.';
      }).catch(function () { SM.btnState(save, 'error'); });
    });
    var out = document.getElementById('acc-out');
    if (out) out.addEventListener('click', function () {
      SMDB.signOut().then(function () { location.href = 'index.html'; });
    });
  });
})();
