/* ==========================================================================
   STUDY MISSION — data layer
   Talks to Supabase over plain fetch. No SDK (the SDK is ~120 KB, which is more
   than a whole page here). Session lives in localStorage and refreshes itself.
   Every call returns a promise and never throws a raw fetch error.
   ========================================================================== */
(function () {
  'use strict';

  var URL = 'https://qygrfsuxzklmegmygorv.supabase.co';
  var KEY = 'sb_publishable_aZHRRo_9-ZnOC206eQug8Q_A7RU0gjo';
  var SESSION_KEY = 'sm.session.v3';
  var LEGACY_KEY = 'study_mission_session_v2';   /* the single-page site's key */
  var EMAIL_DOMAIN = 'phone.study-mission.app';
  var CACHE_PREFIX = 'sm.cache.';

  function readSession() {
    try {
      var own = localStorage.getItem(SESSION_KEY);
      if (own) return JSON.parse(own);
      var old = localStorage.getItem(LEGACY_KEY);   /* a student signed in on the old site */
      if (old) {
        var s = JSON.parse(old);
        if (s && s.access_token && s.user) { localStorage.setItem(SESSION_KEY, old); return s; }
      }
    } catch (e) {}
    return null;
  }
  var session = readSession();

  function normPhone(p) { return String(p || '').replace(/\D/g, '').replace(/^20/, '0'); }
  function phoneEmail(p) { return normPhone(p) + '@' + EMAIL_DOMAIN; }
  function validPhone(p) { return /^01[0125]\d{8}$/.test(normPhone(p)); }

  function save(s) {
    session = s ? {
      access_token: s.access_token,
      refresh_token: s.refresh_token,
      expires_at: Date.now() + ((s.expires_in || 3600) * 1000) - 30000,
      user: { id: s.user.id, email: s.user.email }
    } : null;
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }

  function refresh() {
    if (!session || !session.refresh_token) { save(null); return Promise.reject(new Error('no session')); }
    return fetch(URL + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refresh_token })
    }).then(function (r) {
      if (!r.ok) { save(null); throw new Error('refresh failed'); }
      return r.json();
    }).then(function (s) { save(s); return s; });
  }

  /* كل طلب له مهلة: لو الشبكة علّقت، الصفحة تكمل بحالة خطأ بدل ما تفضل فاضية */
  function send(url, init) {
    if (!window.AbortController) return fetch(url, init);
    var ctrl = new AbortController();
    var t = setTimeout(function () { ctrl.abort(); }, 12000);
    var ii = {};
    for (var k in init) ii[k] = init[k];
    ii.signal = ctrl.signal;
    return fetch(url, ii).then(function (r) { clearTimeout(t); return r; },
      function (e) { clearTimeout(t); throw e; });
  }

  /* طلب واحد لكل مسار: لو الصفحة طلبت نفس الحاجة مرتين في نفس اللحظة، بنعمل طلب واحد */
  var inflight = {};
  function request(path, opts) {
    opts = opts || {};
    if ((opts.method || 'GET') !== 'GET') return rawRequest(path, opts);
    if (inflight[path]) return inflight[path];
    var p = rawRequest(path, opts);
    inflight[path] = p;
    var clr = function () { delete inflight[path]; };
    p.then(clr, clr);
    return p;
  }

  function rawRequest(path, opts) {
    opts = opts || {};
    var headers = { apikey: KEY, 'Content-Type': 'application/json' };
    if (session && session.access_token && !opts.public) headers.Authorization = 'Bearer ' + session.access_token;
    if (opts.headers) for (var k in opts.headers) headers[k] = opts.headers[k];

    var init = { method: opts.method || 'GET', headers: headers };
    if (opts.body !== undefined) init.body = JSON.stringify(opts.body);

    return send(URL + path, init).then(function (r) {
      if (r.status === 401 && session && session.refresh_token && !opts._retried) {
        return refresh().then(function () {
          var again = {}; for (var k2 in opts) again[k2] = opts[k2];
          again._retried = true;
          return request(path, again);
        });
      }
      var ct = r.headers.get('content-type') || '';
      var body = ct.indexOf('json') > -1 ? r.json() : r.text();
      return body.then(function (data) {
        if (!r.ok) {
          var msg = (data && (data.message || data.error_description || data.msg || data.hint || data.error)) || ('HTTP ' + r.status);
          var err = new Error(msg); err.status = r.status; err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  function select(table, query) { return request('/rest/v1/' + table + (query ? '?' + query : '')); }
  function rpc(name, body) { return request('/rest/v1/rpc/' + name, { method: 'POST', body: body || {} }); }

  /* ---- static catalog files, cached in the browser ---- */
  function fileJSON(name, ttlHours, force) {
    var key = CACHE_PREFIX + name;
    var hit = null;
    try { hit = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { hit = null; }
    if (!force && hit && (Date.now() - hit.at) < (ttlHours || 12) * 3600000) return Promise.resolve(hit.value);
    return send(name, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (value) {
      try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), value: value })); } catch (e) {}
      return value;
    }).catch(function (err) {
      if (hit) return hit.value;      /* offline: serve what we have */
      throw err;
    });
  }

  /* محتوى شبه ثابت (فيديوهات، أسئلة، اختبارات): بنعرض المحفوظ فورًا وبنحدّث في الخلفية */
  function cachedJSON(key, ttlHours, producer) {
    var ck = CACHE_PREFIX + 'c:' + key;
    var hit = null;
    try { hit = JSON.parse(localStorage.getItem(ck) || 'null'); } catch (e) { hit = null; }
    var ttl = (ttlHours || 12) * 3600000;
    var fresh = !!(hit && hit.at && (Date.now() - hit.at) < ttl);
    function refresh() {
      producer().then(function (v) {
        try { localStorage.setItem(ck, JSON.stringify({ at: Date.now(), value: v })); } catch (e) {}
      }).catch(function () {});
    }
    if (hit && hit.at) {
      if (!fresh || (Date.now() - hit.at) > ttl / 2) refresh();
      return Promise.resolve(hit.value);
    }
    return producer().then(function (v) {
      try { localStorage.setItem(ck, JSON.stringify({ at: Date.now(), value: v })); } catch (e) {}
      return v;
    });
  }

  function catalog() { return fileJSON('catalog.json', 12); }
  function outline(key) { return fileJSON('o-' + key + '.json', 12); }

  /* ---- auth ---- */
  function signIn(phone, password) {
    if (!validPhone(phone)) return Promise.reject(new Error('bad_phone'));
    return fetch(URL + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: phoneEmail(phone), password: String(password || '') })
    }).then(function (r) {
      return r.json().then(function (d) {
        if (!r.ok) throw new Error(d.error_description || d.msg || 'login_failed');
        save(d);
        return d;
      });
    });
  }

  /* the same five steps the live site runs, in the same order */
  function signUp(data) {
    var p = normPhone(data.phone);
    if (!validPhone(p)) return Promise.reject(new Error('bad_phone'));
    var userId = null;

    return rpc('signup_state').catch(function () { return null; }).then(function (state) {
      if (state && state.full) { var e = new Error('full'); e.data = state; throw e; }
      return fetch(URL + '/auth/v1/signup', {
        method: 'POST',
        headers: { apikey: KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: phoneEmail(p), password: String(data.password) })
      });
    }).then(function (r) {
      return r.json().then(function (d) {
        if (!r.ok) throw new Error(d.msg || d.error_description || d.message || 'signup_failed');
        return d;
      });
    }).then(function (s) {
      if (!s.access_token || !s.user) throw new Error('email_confirmation_on');
      save(s);
      userId = s.user.id;
      return request('/rest/v1/users', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: { id: userId, phone: p, name: String(data.name || '').trim(), role: 'student', status: 'active' }
      });
    }).then(function () {
      return request('/rest/v1/student_profiles', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: {
          user_id: userId,
          track_id: data.track_id,
          specialty_id: data.specialty_id || null,
          language_id: data.language_id || null
        }
      });
    }).then(function () {
      return select('study_plans', 'select=id&track_id=eq.' + encodeURIComponent(data.track_id) + '&status=eq.active&limit=1');
    }).then(function (rows) {
      if (!rows || !rows.length) return null;
      return request('/rest/v1/enrollments', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: { user_id: userId, plan_id: rows[0].id }
      });
    }).then(function () {
      return { user: session.user };
    });
  }

  function signOut() {
    var t = session && session.access_token;
    save(null);
    try {
      localStorage.removeItem(CACHE_PREFIX + 'me');
      localStorage.removeItem(LEGACY_KEY);
    } catch (e) {}
    if (!t) return Promise.resolve();
    return fetch(URL + '/auth/v1/logout', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + t } })
      .catch(function () {});
  }

  function me() { return session && session.user ? session.user : null; }

  /* the signed-in student's own row + profile, cached for the session */
  function profile() {
    if (!session) return Promise.reject(new Error('auth_required'));
    var key = CACHE_PREFIX + 'me';
    var hit = null;
    try { hit = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
    if (hit && hit.at && hit.user_id === session.user.id) return Promise.resolve(hit.value);
    var uid = session.user.id;
    return Promise.all([
      select('users', 'select=id,name,phone,role,status&id=eq.' + uid).catch(function () { return []; }),
      select('student_profiles', 'select=user_id,track_id,alias,points,specialty_id,language_id&user_id=eq.' + uid).catch(function () { return []; })
    ]).then(function (both) {
      var value = { user: (both[0] || [])[0] || null, profile: (both[1] || [])[0] || null };
      try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), user_id: uid, value: value })); } catch (e) {}
      return value;
    });
  }

  /* the questions of one lesson, from the server's own function */
  function lessonQuestions(subjectId, lessonId) {
    return rpc('questions_page', {
      p_subject: subjectId, p_lesson: lessonId, p_kind: null, p_search: null, p_limit: 200, p_offset: 0
    });
  }

  window.SMDB = {
    request: request, select: select, rpc: rpc, catalog: catalog, outline: outline, fileJSON: fileJSON, cachedJSON: cachedJSON,
    signIn: signIn, signUp: signUp, signOut: signOut, me: me, profile: profile,
    lessonQuestions: lessonQuestions,
    validPhone: validPhone, normPhone: normPhone, phoneEmail: phoneEmail
  };
})();
/* ==========================================================================
   STUDY MISSION — shell
   Nav, mobile tab bar, page head, states, toast, buttons.
   A page that is not built yet renders as a quiet "قريبًا" item, never as a
   link that goes nowhere.
   ========================================================================== */
(function () {
  'use strict';

  var NAV = [
    { id: 'home',      label: 'الرئيسية',    href: 'index.html',         icon: 'home',  tab: 1 },
    { id: 'subjects',  label: 'المواد',      href: 'subjects.html',      icon: 'grid',  tab: 1 },
    { id: 'search',    label: 'بحث',        href: 'search.html',        icon: 'search', tab: 1 },
    { id: 'teachers',  label: 'المدرسون',    href: 'teachers.html',      icon: 'user',  soon: 1 },
    { id: 'lessons',   label: 'الدروس',      href: 'lessons.html',       icon: 'play',  soon: 1 },
    { id: 'quizzes',   label: 'الاختبارات',  href: 'quizzes.html',       icon: 'quiz',  soon: 1, tab: 1 },
    { id: 'bank',      label: 'بنك الأسئلة', href: 'question-bank.html', icon: 'bank',  soon: 1 },
    { id: 'notes',     label: 'ملاحظاتي',    href: 'notes.html',         icon: 'note',  soon: 1 },
    { id: 'favorites', label: 'المفضلة',     href: 'favorites.html',     icon: 'star',  soon: 1 },
    { id: 'schedule',  label: 'الجدول',      href: 'schedule.html',      icon: 'cal',   soon: 1 },
    { id: 'tasks',     label: 'المهام',      href: 'dashboard.html',     icon: 'check', tab: 1 },
    { id: 'account',   label: 'حسابي',       href: 'account.html',       icon: 'user',  tab: 1 },
    { id: 'progress',  label: 'تقدمي',       href: 'progress.html',      icon: 'chart', soon: 1 },
    { id: 'alerts',    label: 'الإشعارات',   href: 'notifications.html', icon: 'bell',  soon: 1 }
  ];

  var ICON = {
    home:  '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/>',
    grid:  '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
    user:  '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5c1.4-3.6 4.2-5.4 7.5-5.4s6.1 1.8 7.5 5.4"/>',
    cal:   '<rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    chart: '<path d="M4 20V9M10 20V4M16 20v-7M22 20H2"/>',
    back:  '<path d="M9 6l6 6-6 6"/>',
    empty: '<path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
    error: '<path d="M12 3.5 21 20H3z"/><path d="M12 9.5v4.5M12 17h.01"/>',
    offline:'<path d="M3 3l18 18"/><path d="M8.5 15.5a5 5 0 0 1 7 0"/><path d="M5 12a10 10 0 0 1 4-2.4M19 12a10 10 0 0 0-6-2.9"/><path d="M12 19h.01"/>',
    play:  '<path d="M8 5.5v13l11-6.5z"/>',
    quiz:  '<path d="M9 9.5a3 3 0 1 1 4.2 2.7c-.8.4-1.2 1-1.2 1.8v.5"/><path d="M12 18h.01"/><rect x="3.5" y="3.5" width="17" height="17" rx="4"/>',
    bank:  '<path d="M4 8.5 12 4l8 4.5"/><path d="M6.5 8.5v9M12 8.5v9M17.5 8.5v9"/><path d="M4 20.5h16"/>',
    note:  '<path d="M5 4.5h9l5 5V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19z"/><path d="M14 4.5V10h5"/>',
    star:  '<path d="M12 3.5l2.6 5.3 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.6l5.9-.8z"/>',
    check: '<path d="M4 12.5 9.5 18 20 6.5"/>',
    bell:  '<path d="M6.5 9.5a5.5 5.5 0 0 1 11 0c0 4 1.5 5.5 1.5 5.5H5s1.5-1.5 1.5-5.5"/><path d="M10 19a2 2 0 0 0 4 0"/>',
    search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    next:  '<path d="M15 6l-6 6 6 6"/>',
    prev:  '<path d="M9 6l6 6-6 6"/>',
    down:  '<path d="M6 9l6 6 6-6"/>',
    heart: '<path d="M12 20s-7.5-4.4-7.5-9.3A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 3.1C19.5 15.6 12 20 12 20z"/>',
    share: '<circle cx="18" cy="6" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8 15.8 7.2M8.2 13.2l7.6 3.6"/>',
    lock:  '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    eye:   '<path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'
  };



  function svg(name, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICON[name] || '') + '</svg>';
  }
  /* الأرقام غربية (0-9) زي ما أحمد طلب — أي رقم بيتعرض كرقم بيعدي من هنا */
  function num(n) {
    return String(n === null || n === undefined ? '' : n);
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* 2026-12-27 -> ٢٧ ديسمبر ٢٠٢٦ */
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function date(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (!m) return '';
    return num(Number(m[3])) + ' ' + MONTHS[Number(m[2]) - 1] + ' ' + num(m[1]);
  }
  /* تطبيع عربي للبحث: من غير تشكيل، وحروف موحّدة */
  function norm(s) {
    return String(s || '')
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function currentPage() { return document.body.getAttribute('data-page') || ''; }

  function signedIn() {
    try { return !!(window.SMDB && window.SMDB.me()); } catch (e) { return false; }
  }


  /* ---- الوضع الليلي/الفاتح: مصدر واحد، بيتطبّق على كل الصفحات ---- */
  function applyMode(mode) {
    var light = mode === 'light';
    if (light) document.documentElement.setAttribute('data-mode', 'light');
    else document.documentElement.removeAttribute('data-mode');
    try { localStorage.setItem('sm-mode', mode); } catch (e) {}
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', light ? '#F7F3F4' : '#0C0507');
    var MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
    var SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2.5 12h2M19.5 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/></svg>';
    var btns = document.querySelectorAll('[data-mode-btn]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', light ? 'false' : 'true');
      btns[i].setAttribute('aria-label', light ? 'الوضع الفاتح — دوس للتبديل' : 'الوضع الليلي — دوس للتبديل');
      btns[i].innerHTML = light ? SUN : MOON;
    }
    var dt = document.querySelector('#mode-toggle svg');
    if (dt) dt.outerHTML = light ? SUN : MOON;
    var st = document.getElementById('mode-state');
    if (st) st.textContent = light ? 'مقفول' : 'مفعّل';
  }
  function savedMode() {
    try { return localStorage.getItem('sm-mode') === 'light' ? 'light' : 'dark'; } catch (e) { return 'dark'; }
  }
  function wireMode() {
    var btns = document.querySelectorAll('[data-mode-btn]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        applyMode(document.documentElement.getAttribute('data-mode') === 'light' ? 'dark' : 'light');
      });
    }
    applyMode(document.documentElement.getAttribute('data-mode') === 'light' ? 'light' : savedMode());
  }

  /* ---- القائمة الجانبية (٨٠٪) للصفحات العامة ---- */
  function mountDrawer() {
    var host = document.getElementById('drawer-host');
    if (!host) return;
    var page = currentPage();
    function link(id, label, href) {
      return '<a href="' + href + '"' + (id === page ? ' aria-current="page"' : '') + '>' + label + '</a>';
    }
    host.innerHTML =
      '<div class="scrim" id="scrim" hidden></div>' +
      '<aside class="drawer" id="drawer" aria-hidden="true" aria-label="القائمة">' +
        '<div class="drawer-top"><b>STUDY <span>MISSION</span></b>' +
          '<button class="icon-btn" id="drawer-close" type="button" aria-label="اقفل القائمة">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
        '<nav class="drawer-links">' +
          link('home', 'الرئيسية', 'index.html') +
          link('subjects', 'المواد والمنهج', 'subjects.html') +
          link('search', 'بحث', 'search.html') +
          '<a href="dashboard.html">لوحتي</a>' +
          '<a href="errors.html">دفتر أخطائي</a>' +
          '<a href="review.html">المراجعة الذكية</a>' +
          '<a href="cards.html">بطاقات المراجعة</a>' +
          '<a href="index.html#features">المميزات</a>' +
          '<a href="index.html#pricing">الاشتراك</a>' +
          '<a href="index.html#faq">أسئلة شائعة</a>' +
        '</nav>' +
        '<div class="drawer-foot">' +
          '<a class="btn" href="login.html?mode=signup">إنشاء حساب</a>' +
          '<a class="btn ghost" href="login.html">تسجيل الدخول</a>' +
          '<button class="mode-toggle" id="mode-toggle" type="button">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>' +
            '<span>الوضع الليلي</span><em id="mode-state">مفعّل</em></button>' +
        '</div>' +
      '</aside>';

    var drawer = document.getElementById('drawer');
    var scrim = document.getElementById('scrim');
    var btn = document.getElementById('menu-btn');
    var close = document.getElementById('drawer-close');
    function open(o) {
      drawer.classList.toggle('open', o);
      drawer.setAttribute('aria-hidden', o ? 'false' : 'true');
      if (scrim) scrim.hidden = !o;
      if (btn) btn.setAttribute('aria-expanded', o ? 'true' : 'false');
      document.body.classList.toggle('no-scroll', o);
      if (o && close) close.focus();
    }
    if (btn) btn.addEventListener('click', function () { open(true); });
    if (close) close.addEventListener('click', function () { open(false); });
    if (scrim) scrim.addEventListener('click', function () { open(false); });
    drawer.addEventListener('click', function (e) { if (e.target.closest('a')) open(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawer.classList.contains('open')) open(false);
    });
    var mt = document.getElementById('mode-toggle');
    if (mt) mt.addEventListener('click', function () {
      applyMode(document.documentElement.getAttribute('data-mode') === 'light' ? 'dark' : 'light');
    });
    applyMode(document.documentElement.getAttribute('data-mode') === 'light' ? 'light' : savedMode());
  }

  /* ---- الأفاتار: أول حرف من الاسم، أو أيقونة داخل ---- */
  function mountAvatar() {
    var av = document.getElementById('me-avatar');
    if (!av || !window.SMDB) return;
    if (!signedIn()) { av.setAttribute('href', 'login.html'); av.innerHTML = svg('user'); return; }
    av.setAttribute('href', 'account.html');
    window.SMDB.profile().then(function (p) {
      var name = (p.user && p.user.name) || (p.profile && p.profile.alias) || '';
      if (name) { av.textContent = name.trim().charAt(0); av.setAttribute('aria-label', name); }
    }).catch(function () {});
  }

  /* ---- تثبيت التطبيق (PWA) ---- */
  var installEvt = null;
  function wireInstall() {
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      installEvt = e;
      var b = document.getElementById('install-btn');
      var s = document.getElementById('install-signup');
      if (b) { b.hidden = false; if (s) s.hidden = true; }
    });
    var b = document.getElementById('install-btn');
    if (b) b.addEventListener('click', function () {
      if (!installEvt) return;
      installEvt.prompt();
      installEvt.userChoice.then(function () { installEvt = null; b.hidden = true; });
    });
    window.addEventListener('appinstalled', function () {
      var bb = document.getElementById('install-btn');
      if (bb) bb.hidden = true;
      toast('تم التثبيت — افتحها من شاشتك');
    });
  }

  function mountTabbar() {
    if (document.body.classList.contains('landing') || document.getElementById('pubhead')) return;
    if (!document.getElementById('tabbar-host')) {
      var d = document.createElement('div');
      d.id = 'tabbar-host';
      document.body.appendChild(d);
    }
    var host = document.getElementById('tabbar-host');
    var page = currentPage();
    host.className = 'tabbar';
    host.setAttribute('role', 'navigation');
    host.setAttribute('aria-label', 'التنقل');
    host.innerHTML = NAV.filter(function (n) { return n.tab && !n.soon; }).map(function (n) {
      if (n.soon) return '<span class="tab is-soon" title="لسه مش جاهزة">' + svg(n.icon) + '<span>' + n.label + '</span></span>';
      var on = n.id === page ? ' aria-current="page"' : '';
      return '<a class="tab" href="' + n.href + '"' + on + '>' + svg(n.icon) + '<span>' + n.label + '</span></a>';
    }).join('');
    document.body.classList.add('has-tabbar');
  }

  function pageHead(host, o) {
    o = o || {};
    var el = typeof host === 'string' ? document.querySelector(host) : host;
    if (!el) return;
    var html = '';
    if (o.back) html += '<a class="back" href="' + o.back.href + '">' + svg('back') + '<span>' + (o.back.label || 'رجوع') + '</span></a>';
    if (o.title) html += '<h1>' + o.title + '</h1>';
    if (o.sub) html += '<p>' + o.sub + '</p>';
    if (o.actions && o.actions.length) {
      html += '<div class="actions">' + o.actions.map(function (a) {
        return '<a class="btn ' + (a.kind || '') + '" href="' + (a.href || '#') + '">' + a.label + '</a>';
      }).join('') + '</div>';
    }
    el.className = 'page-head';
    el.innerHTML = html;
  }

  function state(host, kind, o) {
    o = o || {};
    var el = typeof host === 'string' ? document.querySelector(host) : host;
    if (!el) return;
    if (kind === 'loading') { el.innerHTML = skeleton(o.rows || 3); return; }
    var icon = kind === 'error' ? 'error' : kind === 'offline' ? 'offline' : 'empty';
    var title = o.title || (kind === 'error' ? 'حصلت مشكلة' : kind === 'offline' ? 'النت فصل' : 'مفيش حاجة هنا لسه');
    var text = o.text || (kind === 'error' ? 'جرّب تحدّث الصفحة، ولو المشكلة فضلت كلّمنا واتساب.' :
      kind === 'offline' ? 'اتأكد من الاتصال وجرّب تاني — الصفحات المحفوظة هتشتغل عادي.' : '');
    el.innerHTML = '<div class="state ' + (kind === 'error' ? 'error' : '') + '">' +
        '<span class="ico">' + svg(icon) + '</span>' +
        '<b>' + title + '</b>' + (text ? '<p>' + text + '</p>' : '') +
        (o.action ? '<a class="btn ' + (o.action.kind || '') + '" href="' + (o.action.href || '#') + '">' + o.action.label + '</a>' : '') +
      '</div>';
  }

  function skeleton(rows) {
    var out = '';
    for (var i = 0; i < (rows || 3); i++) {
      out += '<div class="card flat" style="margin-bottom:12px">' +
        '<div class="skeleton sk-line w60"></div><div class="skeleton sk-line w40"></div></div>';
    }
    return out;
  }

  var toastTimer = null;
  function toast(msg, ms) {
    var el = document.getElementById('sm-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sm-toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 2400);
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }

  /* ---- buttons: ripple, press, loading / done / error ---- */
  function btnState(el, kind) {
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el) return;
    if (!el.getAttribute('data-orig')) el.setAttribute('data-orig', el.innerHTML);
    el.classList.remove('is-loading', 'is-done', 'is-error');
    el.removeAttribute('aria-busy');
    if (!kind || kind === 'idle') { el.innerHTML = el.getAttribute('data-orig'); return; }
    if (kind === 'loading') {
      el.classList.add('is-loading'); el.setAttribute('aria-busy', 'true');
      el.innerHTML = '<span class="spin"></span>' + (el.getAttribute('data-loading') || 'لحظة…');
    } else if (kind === 'done') {
      el.classList.add('is-done');
      el.innerHTML = '\u2713 ' + (el.getAttribute('data-done') || 'تم');
    } else if (kind === 'error') {
      el.classList.add('is-error');
      el.innerHTML = '\u2715 ' + (el.getAttribute('data-error') || 'حصلت مشكلة، جرّب تاني');
    }
  }

  function wireButtons() {
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.addEventListener('pointerdown', function (e) {
      var b = e.target.closest ? e.target.closest('.btn') : null;
      if (!b || reduce || b.disabled || b.classList.contains('is-disabled') || b.classList.contains('is-loading')) return;
      var r = b.getBoundingClientRect();
      var d = Math.max(r.width, r.height);
      var s = document.createElement('span');
      s.className = 'ripple';
      s.style.width = s.style.height = d + 'px';
      s.style.left = (e.clientX - r.left - d / 2) + 'px';
      s.style.top = (e.clientY - r.top - d / 2) + 'px';
      b.appendChild(s);
      setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 580);
    }, { passive: true });
  }

  function init() {
    wireMode();
    mountDrawer();
    mountTabbar();
    mountAvatar();
    wireButtons();
    wireInstall();
    registerSW();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.SM = {
    nav: NAV, icon: svg, num: num, esc: esc, date: date, signedIn: signedIn,
    pageHead: pageHead, state: state, skeleton: skeleton, toast: toast,
    btnState: btnState, wireButtons: wireButtons, applyMode: applyMode, toast: toast, norm: norm
  };
})();
