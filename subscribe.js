/* ==========================================================================
   STUDY MISSION — صفحة الاشتراك
   الشروط من قرارات أحمد المسجلة (٢٤ ديسمبر): ٢٠ جنيه لكل ٣٠ يوم، فودافون كاش بس،
   رقم الاستقبال 01043133649، والتجديد يدوي بموافقته. مفيش فترة تجريبية ولا خطط تانية.
   - الحالة: مشترك لحد تاريخ / مش مشترك، وكم يوم فاضل
   - "أنا حوّلت" → طلب بحالة pending، والإدارة توافق أو ترفض
   - سجل المدفوعات تحت
   ========================================================================== */
(function () {
  'use strict';
  var D = window.SMDB, E = SM.esc, N = SM.num;
  var $ = function (id) { return document.getElementById(id); };
  var PAY_NUMBER = '01043133649';
  var PRICE = 20, DAYS = 30;
  var S = { sub: null, reqs: [], uid: null, open: false };

  function gate(html) { $('gate').innerHTML = html; $('sub').hidden = true; }

  if (!SM.signedIn()) {
    gate('<div class="lock">' + SM.icon('lock') + '<b>الاشتراك محتاج حساب</b>' +
      '<p>سجّل دخولك تشوف حالة اشتراكك.</p>' +
      '<a class="btn" href="login.html?next=' + encodeURIComponent('subscribe.html') + '">ادخل على حسابك</a></div>');
    return;
  }

  var uid = SMDB.me().id;
  var today = new Date().toISOString().slice(0, 10);

  function daysLeft(end) {
    if (!end) return 0;
    var d = Math.ceil((Date.parse(end + 'T23:59:59') - Date.now()) / 86400000);
    return d > 0 ? d : 0;
  }

  function arDate(iso) {
    if (!iso) return '';
    var d = new Date(iso + 'T12:00:00');
    return d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
  }

  function renderStatus() {
    var active = S.sub && S.sub.ends_on && S.sub.ends_on >= today;
    if (active) {
      var left = daysLeft(S.sub.ends_on);
      $('status').innerHTML = '<div class="card" style="padding:16px">' +
        '<div class="row-between"><b style="font-size:16px">اشتراكك شغّال</b><span class="pill">نشط</span></div>' +
        '<p style="margin-top:8px;font-size:14px">مشترك لحد <b>' + arDate(S.sub.ends_on) + '</b> — فاضل <b>' + N(left) + '</b> يوم.</p>' +
        '</div>';
    } else {
      $('status').innerHTML = '<div class="card" style="padding:16px">' +
        '<div class="row-between"><b style="font-size:16px">مش مشترك</b><span class="pill neutral">موقوف</span></div>' +
        '<p style="margin-top:8px;font-size:14px">فعّل اشتراكك بـ' + N(PRICE) + ' جنيه لكل ' + N(DAYS) + ' يوم.</p>' +
        '</div>';
    }
  }

  function renderPayInfo() {
    var pending = S.reqs.filter(function (r) { return r.status === 'pending'; });
    $('payinfo').innerHTML = '<div class="card" style="padding:16px;margin-top:14px">' +
      '<b style="font-size:15px">إزاي تدفع</b>' +
      '<div class="stack" style="margin-top:10px">' +
        '<div class="list-row" style="padding:10px 12px"><span style="flex:1">المبلغ</span><b>' + N(PRICE) + ' جنيه / ' + N(DAYS) + ' يوم</b></div>' +
        '<div class="list-row" style="padding:10px 12px"><span style="flex:1">الطريقة</span><b>فودافون كاش</b></div>' +
        '<div class="list-row" style="padding:10px 12px"><span style="flex:1">رقم الاستقبال</span><b dir="ltr"><a href="tel:' + PAY_NUMBER + '">' + PAY_NUMBER + '</a></b></div>' +
      '</div>' +
      '<p class="tiny muted" style="margin-top:10px">حوّل المبلغ على الرقم، وبعدها اضغط «أنا حوّلت» وابعت بيانات التحويل. التجديد يدوي — الاشتراك بيتفعّل بعد المراجعة.</p>' +
      (pending.length ? '<div class="note" style="margin-top:10px">عندك ' + N(pending.length) + ' طلب مستني المراجعة.</div>' : '') +
      '<button class="btn" id="go-pay" style="margin-top:12px">أنا حوّلت</button>' +
      '</div>';
    $('go-pay').onclick = function () { S.open = true; renderForm(); };
  }

  function renderForm() {
    if (!S.open) { $('form-slot').innerHTML = ''; return; }
    $('form-slot').innerHTML = '<div class="card" style="padding:16px;margin-top:14px">' +
      '<div class="row-between"><b style="font-size:15px">بيانات التحويل</b>' +
      '<button class="btn secondary sm" id="cancel-pay">إلغاء</button></div>' +
      '<label class="field"><span>المبلغ اللي حوّلته (جنيه)</span><input class="input" id="p-amount" type="number" min="1" max="5000" value="' + PRICE + '"></label>' +
      '<label class="field"><span>الرقم اللي حوّلت منه</span><input class="input" id="p-phone" type="tel" dir="ltr" placeholder="01xxxxxxxxx"></label>' +
      '<label class="field"><span>رقم العملية / مرجع التحويل</span><input class="input" id="p-ref" type="text" dir="ltr" placeholder="من رسالة فودافون كاش"></label>' +
      '<button class="btn" id="p-send">ابعت الطلب</button>' +
      '<div id="p-out" style="margin-top:10px"></div></div>';
    $('cancel-pay').onclick = function () { S.open = false; renderForm(); };
    $('p-send').onclick = function () {
      var amount = parseInt($('p-amount').value, 10) || 0;
      var phone = ($('p-phone').value || '').replace(/\D/g, '');
      var ref = ($('p-ref').value || '').trim();
      var out = $('p-out');
      if (amount < 1) return out.innerHTML = '<div class="note error">اكتب المبلغ.</div>';
      if (!/^01[0125]\d{8}$/.test(phone)) return out.innerHTML = '<div class="note error">الرقم اللي حوّلت منه مش مظبوط (١١ رقم يبدأ ب٠١).</div>';
      if (ref.length < 4) return out.innerHTML = '<div class="note error">اكتب رقم العملية من رسالة فودافون كاش.</div>';
      $('p-send').disabled = true;
      D.request('/rest/v1/payment_requests', {
        method: 'POST', headers: { Prefer: 'return=minimal' },
        body: { user_id: uid, amount_egp: amount, method: 'vodafone_cash', txn_ref: ref, sender_phone: phone, status: 'pending' }
      }).then(function () {
        S.open = false;
        return load().then(function () {
          $('p-out').innerHTML = '';
          var el = document.getElementById('payinfo');
          if (el) el.insertAdjacentHTML('afterbegin', '<div class="note" style="margin-bottom:12px">وصل طلبك — بيتأكد وبيتفعّل بعد المراجعة.</div>');
        });
      }).catch(function (e) {
        $('p-send').disabled = false;
        out.innerHTML = '<div class="note error">ماحصلش إرسال: ' + E((e && e.message) || e) + '</div>';
      });
    };
  }

  function renderHistory() {
    if (!S.reqs.length) { $('history').innerHTML = ''; return; }
    var st = { pending: 'مستني المراجعة', approved: 'مقبول', rejected: 'مرفوض' };
    var cls = { pending: 'neutral', approved: '', rejected: 'neutral' };
    $('history').innerHTML = '<div class="sec" style="margin-top:18px">' +
      '<b style="font-size:15px">سجل المدفوعات</b>' +
      '<div class="stack" style="margin-top:8px">' + S.reqs.map(function (r) {
        return '<div class="list-row" style="padding:12px">' +
          '<span style="flex:1"><b style="font-size:14px;display:block">' + N(r.amount_egp) + ' جنيه</b>' +
          '<span class="tiny muted">' + arDate((r.submitted_at || '').slice(0, 10)) +
          (r.txn_ref ? ' · عملية ' + E(r.txn_ref) : '') +
          (r.reject_reason ? ' · ' + E(r.reject_reason) : '') + '</span></span>' +
          '<span class="pill ' + (cls[r.status] || 'neutral') + '">' + (st[r.status] || r.status) + '</span>' +
          '</div>';
      }).join('') + '</div></div>';
  }

  function load() {
    return Promise.all([
      D.select('subscriptions', 'select=id,starts_on,ends_on,status&user_id=eq.' + uid + '&status=eq.active&order=ends_on.desc&limit=1').catch(function () { return []; }),
      D.select('payment_requests', 'select=id,amount_egp,status,txn_ref,submitted_at,reject_reason&user_id=eq.' + uid + '&order=submitted_at.desc&limit=20').catch(function () { return []; })
    ]).then(function (res) {
      S.sub = (res[0] || [])[0] || null;
      S.reqs = res[1] || [];
    });
  }

  load().then(function () {
    $('sub').hidden = false;
    renderStatus(); renderPayInfo(); renderForm(); renderHistory();
  }).catch(function (e) {
    gate('<div class="lock">' + SM.icon('lock') + '<b>مش قادر أقرا الاشتراك</b><p>' + E((e && e.message) || e) + '</p></div>');
  });
})();
