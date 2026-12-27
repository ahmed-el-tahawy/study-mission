/* الدخول والتسجيل — نفس الخطوات اللي الموقع القديم بيعملها على نفس قاعدة البيانات */
(function () {
  'use strict';
  var E = SM.esc;
  var next = new URLSearchParams(location.search).get('next') || 'index.html';
  if (!/^[a-z0-9._?=&%\/-]+$/i.test(next) || /^[a-z]+:/i.test(next)) next = 'index.html';

  var cat = null;
  var msgEl = document.getElementById('msg');

  function say(text, kind) {
    if (!text) { msgEl.style.display = 'none'; return; }
    msgEl.style.display = 'flex';
    msgEl.style.borderColor = kind === 'ok' ? 'rgba(193,255,17,.45)' : 'rgba(224,126,138,.5)';
    msgEl.innerHTML = '<span>' + E(text) + '</span>';
  }

  function arabicError(m) {
    m = String(m || '');
    if (/bad_phone/.test(m)) return 'رقم الموبايل لازم ١١ رقم ويبدأ بـ 010 أو 011 أو 012 أو 015.';
    if (/Invalid login credentials|invalid_grant|invalid.*password/i.test(m)) return 'الرقم أو كلمة السر مش مظبوطة.';
    if (/User already registered|already been registered|duplicate key|already exists|23505/i.test(m)) return 'الرقم ده مسجل قبل كده. سجّل دخول.';
    if (/at least 6|Password should be|weak_password/i.test(m)) return 'كلمة السر قصيرة. لازم ٦ حروف على الأقل.';
    if (/rate limit|too many|over_email_send_rate/i.test(m)) return 'محاولات كتير. استنى دقيقة وجرّب تاني.';
    if (/bad_specialty/.test(m)) return 'مادة التخصص مش من المسار اللي اخترته.';
    if (/bad_language/.test(m)) return 'اللغة مش مربوطة بالمسار ده.';
    if (/bad_track/.test(m)) return 'المسار مش مظبوط.';
    if (/email_confirmation_on/.test(m)) return 'الحساب اتعمل بس محتاج تأكيد من الإدارة. كلّمنا واتساب.';
    if (/auth_required/.test(m)) return 'محتاج تدخل الأول.';
    if (/Failed to fetch|network|fetch/i.test(m)) return 'النت فصل. اتأكد من الاتصال وجرّب تاني.';
    return 'حصلت مشكلة. جرّب تاني، ولو فضلت كلّمنا واتساب.';
  }

  /* ---- التابات ---- */
  function tab(which) {
    var isIn = which === 'in';
    document.getElementById('tab-in').setAttribute('aria-selected', isIn ? 'true' : 'false');
    document.getElementById('tab-up').setAttribute('aria-selected', isIn ? 'false' : 'true');
    document.getElementById('pane-in').hidden = !isIn;
    document.getElementById('pane-up').hidden = isIn;
    say('');
    if (!isIn) fillSignup();
  }
  document.getElementById('tab-in').addEventListener('click', function () { tab('in'); });
  document.getElementById('tab-up').addEventListener('click', function () { tab('up'); });

  /* ---- الدخول ---- */
  document.getElementById('pane-in').addEventListener('submit', function (e) {
    e.preventDefault();
    var phone = document.getElementById('in-phone').value;
    var pass = document.getElementById('in-pass').value;
    if (!SMDB.validPhone(phone)) { say('رقم الموبايل لازم ١١ رقم ويبدأ بـ 01.'); return; }
    if (!pass) { say('اكتب كلمة السر.'); return; }
    var go = document.getElementById('in-go');
    SM.btnState(go, 'loading');
    SMDB.signIn(phone, pass).then(function () {
      SM.btnState(go, 'done');
      say('دخلت. بنوديك على صفحتك…', 'ok');
      setTimeout(function () { location.href = next; }, 400);
    }).catch(function (err) {
      SM.btnState(go, 'error');
      say(arabicError(err && err.message));
      setTimeout(function () { SM.btnState(go, 'idle'); }, 2200);
    });
  });

  /* ---- التسجيل ---- */
  var tracksDrawn = false;
  function fillSignup() {
    if (tracksDrawn || !cat) return;
    tracksDrawn = true;
    document.getElementById('tracks').innerHTML = cat.tracks.map(function (t, i) {
      return '<label><input type="radio" name="track" value="' + E(t.id) + '"' + (i === 0 ? ' checked' : '') + '>' +
        '<span>' + E(t.name) + '</span></label>';
    }).join('');
    document.getElementById('tracks').addEventListener('change', function () { fillOptions(); });
    fillOptions();
  }

  function pickTrack() {
    var r = document.querySelector('input[name="track"]:checked');
    return r ? r.value : (cat && cat.tracks[0] ? cat.tracks[0].id : '');
  }

  function fillOptions() {
    var track = pickTrack();
    var specs = cat.subjects.filter(function (s) { return s.kind === 'specialty' && s.track === track; });
    var langs = cat.subjects.filter(function (s) { return s.kind === 'language' && s.track === track; });

    var spec = document.getElementById('up-spec');
    spec.innerHTML = '<option value="">اختار مادة التخصص</option>' + specs.map(function (s) {
      return '<option value="' + E(s.id) + '">' + E(s.name) + '</option>';
    }).join('');
    spec.disabled = !specs.length;
    document.getElementById('spec-hint').textContent = specs.length
      ? 'المواد دي خاصة بمسار ' + (cat.tracks.filter(function (t) { return t.id === track; })[0] || {}).name
      : 'مفيش مواد تخصص مربوطة بالمسار ده في البيانات.';

    var lang = document.getElementById('up-lang');
    lang.innerHTML = '<option value="">من غير لغة</option>' + langs.map(function (s) {
      return '<option value="' + E(s.id) + '">' + E(s.name) + '</option>';
    }).join('');
    lang.disabled = !langs.length;
    document.getElementById('lang-hint').textContent = langs.length
      ? 'بتختار لغة واحدة.'
      : 'اللغات مربوطة في البيانات بمسار الآداب والفنون بس دلوقتي.';
  }

  document.getElementById('pane-up').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = document.getElementById('up-name').value.trim();
    var phone = document.getElementById('up-phone').value;
    var pass = document.getElementById('up-pass').value;
    var pass2 = document.getElementById('up-pass2').value;
    var spec = document.getElementById('up-spec').value;
    var lang = document.getElementById('up-lang').value;

    if (!cat) { say('البيانات لسه بتتحمّل. استنى لحظة.'); return; }
    if (name.length < 2) { say('اكتب اسمك.'); return; }
    if (!SMDB.validPhone(phone)) { say('رقم الموبايل لازم ١١ رقم ويبدأ بـ 010 أو 011 أو 012 أو 015.'); return; }
    if (pass.length < 6) { say('كلمة السر قصيرة. لازم ٦ حروف على الأقل.'); return; }
    if (pass !== pass2) { say('كلمتين السر مش زي بعض.'); return; }
    if (!spec) { say('اختار مادة التخصص.'); return; }

    var go = document.getElementById('up-go');
    SM.btnState(go, 'loading');
    SMDB.signUp({
      name: name, phone: phone, password: pass,
      track_id: pickTrack(), specialty_id: spec, language_id: lang || null
    }).then(function () {
      SM.btnState(go, 'done');
      say('الحساب اتعمل. بنوديك على موادك…', 'ok');
      setTimeout(function () { location.href = 'subjects.html'; }, 500);
    }).catch(function (err) {
      SM.btnState(go, 'error');
      if (err && err.message === 'full') {
        var st = (err.data || {});
        say('العدد اكتمل — أول ' + SM.num(st.cap || 100) + ' مقعد بس في المرحلة الأولى. كلّمنا واتساب عشان نضيفك لما يفتح مكان.');
      } else {
        say(arabicError(err && err.message));
      }
      setTimeout(function () { SM.btnState(go, 'idle'); }, 2400);
    });
  });

  /* ---- البيانات ---- */
  if (SM.signedIn()) {
    say('انت داخل بالفعل. تقدر تخرج من هنا أو تكمّل.', 'ok');
  }
  SMDB.catalog().then(function (c) { cat = c; fillSignup(); })
    .catch(function () { say('مقدرناش نحمّل بيانات المسارات. جرّب تحدّث الصفحة.'); });
})();
