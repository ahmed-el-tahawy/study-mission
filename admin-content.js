/* ==========================================================================
   STUDY MISSION — إدارة المنهج (مواد / وحدات / دروس)
   - الشجرة بتتقرا من ملفات المنهج العامة (catalog.json + o-<k>.json): أسماء المواد
     والوحدات والدروس وأرقامها الحقيقية، عشان الشاشة تفتح لأي حد بقراءة بس.
   - لو الحساب إدارة (جدول admins) وأعمدة الترتيب/الإخفاء متاحة، بنقرا من الداتابيز
     ونفعّل التعديل والترتيب والإخفاء.
   - مفيش حذف خالص: الإخفاء بدل الحذف.
   - كل تغيير بيتسجل في audit_logs (action, entity, entity_id, meta).
   ========================================================================== */
(function () {
  'use strict';
  var D = window.SMDB, E = SM.esc;
  var $ = function (id) { return document.getElementById(id); };
  var SIGNED = SM.signedIn();
  var S = { cat: null, tree: [], cur: null, admin: false, why: '', rows: {} };

  function note(t, kind) {
    $('banner').innerHTML += '<div class="note ' + (kind || '') + '" style="margin-bottom:12px">' + t + '</div>';
  }
  function esc(s) { return E(s == null ? '' : String(s)); }

  /* ---------- قراءة ---------- */
  function loadTree() {
    return D.catalog().then(function (cat) {
      S.cat = cat;
      var subs = cat.subjects || [];
      return Promise.all(subs.map(function (s) {
        return D.outline(s.k).then(function (o) { return { sub: s, outline: o }; },
          function () { return { sub: s, outline: { units: [] } }; });
      }));
    }).then(function (list) {
      S.tree = list.map(function (it) {
        return {
          sub: it.sub,
          units: (it.outline.units || []).map(function (u) {
            return { name: u.name, lessons: (u.lessons || []).slice() };
          })
        };
      });
      if (!S.cur && S.tree.length) S.cur = S.tree[0].sub.k;
    });
  }

  /* الترتيب والإخفاء الحقيقيين من الداتابيز — بس للحساب المسجّل */
  function loadDbFacts() {
    if (!SIGNED) return Promise.resolve();
    return D.select('lessons', 'select=id,sort,hidden&limit=2000').then(function (rows) {
      (rows || []).forEach(function (r) { S.rows[r.id] = r; });
    }).catch(function () {});
  }

  function checkAdmin() {
    if (!SIGNED) { S.why = 'مش مسجل دخول — الشاشة بقراءة بس. سجّل دخولك بحساب الإدارة عشان تعدّل.'; return Promise.resolve(); }
    return D.select('admins', 'select=user_id&limit=1').then(function (rows) {
      S.admin = !!(rows && rows.length);
      if (!S.admin) S.why = 'الحساب ده مش في جدول الإدارة.';
    }, function () {
      S.why = 'جدول admins لسه مش موجود في الداتابيز (محتاج موافقة على الـSQL).';
    });
  }

  /* ---------- كتابة + تسجيل ---------- */
  function patch(table, id, body) {
    return D.request('/rest/v1/' + table + '?id=eq.' + id, { method: 'PATCH', body: body, headers: { Prefer: 'return=minimal' } });
  }
  function commit(pr, action, entity, id, meta) {
    return pr.then(function () {
      return D.request('/rest/v1/audit_logs', {
        method: 'POST', headers: { Prefer: 'return=minimal' },
        body: { action: action, entity: entity, entity_id: String(id), meta: meta || {} }
      }).catch(function () { note('التغيير اتحفظ، بس سطر السجل ما اتكتبش — صلاحية الكتابة في audit_logs لسه مقفولة.', 'error'); });
    }).then(function () { return loadDbFacts().then(render); })
      .catch(function (e) { note('ماحصلش تغيير: ' + esc(e && e.message ? e.message : e), 'error'); });
  }

  /* ---------- عرض ---------- */
  function curNode() {
    for (var i = 0; i < S.tree.length; i++) if (S.tree[i].sub.k === S.cur) return S.tree[i];
    return null;
  }
  function dbOf(id) { return S.rows[id] || null; }

  function render() {
    $('tabs').innerHTML = S.tree.map(function (n) {
      return '<button class="cap' + (n.sub.k === S.cur ? ' active' : '') + '" data-sub="' + esc(n.sub.k) + '">' + esc(n.sub.short || n.sub.name) + '</button>';
    }).join('');
    var node = curNode();
    if (!node) { $('tree').innerHTML = '<div class="empty">مفيش مواد.</div>'; return; }
    var out = '', total = 0;
    node.units.forEach(function (u, ui) {
      /* الترتيب الحقيقي من الداتابيز لو موجود، وإلا ترتيب الملف */
      u.lessons.sort(function (a, b) {
        var da = dbOf(a.id), db = dbOf(b.id);
        var sa = da && da.sort != null ? da.sort : 9999;
        var sb = db && db.sort != null ? db.sort : 9999;
        return sa - sb;
      });
      total += u.lessons.length;
      out += '<div class="sec" style="margin-top:14px">' +
        '<div class="row-between" style="gap:8px"><b style="font-size:15px">' + esc(u.name) + '</b>' +
        '<span class="tiny muted">' + u.lessons.length + ' درس</span></div>' +
        '<div class="stack" style="margin-top:8px">' + u.lessons.map(function (l, li) { return rowLesson(l, ui, li); }).join('') + '</div>' +
        '</div>';
    });
    out = '<div class="note" style="margin-bottom:6px">' + esc(node.sub.name) + ' — ' + node.units.length + ' وحدة، ' + total + ' درس.</div>' + out;
    if (!node.units.length) out += '<div class="empty">الوحدات لسه مش متاحة في ملفات المنهج للمادة دي.</div>';
    $('tree').innerHTML = out;
  }

  function rowLesson(l, ui, li) {
    var d = dbOf(l.id);
    var hidden = d && d.hidden;
    var dis = S.admin ? '' : ' disabled title="محتاج صلاحية إدارة"';
    return '<div class="list-row" style="display:flex;align-items:center;gap:8px;padding:10px 12px">' +
      '<span style="flex:1;min-width:0">' +
        '<b style="font-size:14px;display:block">' + esc(l.t) + '</b>' +
        '<span class="tiny muted">' + esc(l.p || '') + (l.m ? ' · ' + l.m + ' د' : '') + ' · ترتيب ' + (d && d.sort != null ? d.sort : (ui * 100 + li)) + '</span>' +
      '</span>' +
      (hidden ? '<span class="pill neutral">مخفي</span>' : '') +
      '<span style="display:flex;gap:4px">' +
        '<button class="btn secondary sm" data-edit="' + esc(l.id) + '"' + dis + '>تعديل</button>' +
        '<button class="btn secondary sm" data-hide="' + esc(l.id) + '" data-val="' + (hidden ? 'false' : 'true') + '"' + dis + '>' + (hidden ? 'أظهر' : 'أخف') + '</button>' +
        '<button class="btn secondary sm" data-move="-1" data-id="' + esc(l.id) + '" data-ui="' + ui + '" data-li="' + li + '"' + dis + '>↑</button>' +
        '<button class="btn secondary sm" data-move="1" data-id="' + esc(l.id) + '" data-ui="' + ui + '" data-li="' + li + '"' + dis + '>↓</button>' +
      '</span></div>';
  }

  function lessonById(id) {
    var hit = null;
    S.tree.forEach(function (n) { n.units.forEach(function (u) { u.lessons.forEach(function (l) { if (l.id === id) hit = { node: n, unit: u, lesson: l }; }); }); });
    return hit;
  }

  function editor(id) {
    var hit = lessonById(id); if (!hit) return;
    var l = hit.lesson, d = dbOf(id) || {};
    var dis = S.admin ? '' : ' disabled';
    $('editor').innerHTML = '<div class="card" style="padding:16px;margin-top:14px">' +
      '<div class="row-between"><b>تعديل الدرس</b><button class="btn secondary sm" id="ed-close">إغلاق</button></div>' +
      '<label class="field"><span>عنوان الدرس</span><input class="input" id="ed-name" value="' + esc(l.t) + '"' + dis + '></label>' +
      '<label class="field"><span>مرجع الصفحة</span><input class="input" id="ed-page" value="' + esc(l.p || '') + '"' + dis + '></label>' +
      '<label class="field"><span>الدقايق</span><input class="input" id="ed-min" type="number" min="1" max="600" value="' + (l.m || 45) + '"' + dis + '></label>' +
      '<label class="field"><span>الترتيب</span><input class="input" id="ed-sort" type="number" value="' + (d.sort != null ? d.sort : 0) + '"' + dis + '></label>' +
      '<button class="btn" id="ed-save"' + dis + '>حفظ التعديل</button>' +
      (S.admin ? '' : '<p class="tiny muted" style="margin-top:8px">' + esc(S.why) + '</p>') +
      '</div>';
    $('ed-close').onclick = function () { $('editor').innerHTML = ''; };
    $('ed-save').onclick = function () {
      var body = { title_ar: $('ed-name').value.trim(), page_ref: $('ed-page').value.trim(), minutes: parseInt($('ed-min').value, 10) || 45, sort: parseInt($('ed-sort').value, 10) || 0 };
      if (!body.title_ar) return note('العنوان فاضي — ماحفظتش.', 'error');
      commit(patch('lessons', id, body), 'update', 'lesson', id, body);
    };
  }

  /* ---------- تفاعل ---------- */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.sub) { S.cur = b.dataset.sub; $('editor').innerHTML = ''; render(); return; }
    if (b.dataset.edit) { editor(b.dataset.edit); return; }
    if (b.dataset.hide) {
      var v = b.dataset.val === 'true';
      commit(patch('lessons', b.dataset.hide, { hidden: v }), v ? 'hide' : 'unhide', 'lesson', b.dataset.hide, { hidden: v });
      return;
    }
    if (b.dataset.move) {
      var hit = lessonById(b.dataset.id); if (!hit) return;
      var i = hit.unit.lessons.indexOf(hit.lesson);
      var j = i + parseInt(b.dataset.move, 10);
      if (j < 0 || j >= hit.unit.lessons.length) return note('مفيش درس تاني في الاتجاه ده.', '');
      var other = hit.unit.lessons[j];
      var a = (dbOf(hit.lesson.id) || {}).sort, c = (dbOf(other.id) || {}).sort;
      if (a == null) a = i; if (c == null) c = j;
      commit(patch('lessons', hit.lesson.id, { sort: c }).then(function () { return patch('lessons', other.id, { sort: a }); }),
        'reorder', 'lesson', hit.lesson.id, { from: a, to: c });
      return;
    }
  });

  /* ---------- طلبات الاشتراك ---------- */
  function renderPayments() {
    var box = document.getElementById('payments');
    if (!box) return;
    if (!S.admin) { box.innerHTML = ''; return; }
    D.select('payment_requests', 'select=id,amount_egp,txn_ref,sender_phone,status,submitted_at&order=submitted_at.desc&limit=50')
      .then(function (rows) {
        rows = rows || [];
        if (!rows.length) { box.innerHTML = '<div class="sec" style="margin-top:18px"><b style="font-size:15px">طلبات الاشتراك</b><div class="empty">مفيش طلبات لسه.</div></div>'; return; }
        var st = { pending: 'مستني', approved: 'مقبول', rejected: 'مرفوض' };
        box.innerHTML = '<div class="sec" style="margin-top:18px"><b style="font-size:15px">طلبات الاشتراك (' + rows.length + ')</b>' +
          '<div class="stack" style="margin-top:8px">' + rows.map(function (r) {
            return '<div class="list-row" style="padding:12px;display:block">' +
              '<div class="row-between"><b style="font-size:14px">' + r.amount_egp + ' جنيه</b>' +
              '<span class="pill ' + (r.status === 'pending' ? 'neutral' : '') + '">' + (st[r.status] || r.status) + '</span></div>' +
              '<div class="tiny muted" style="margin-top:4px" dir="ltr">' + (r.sender_phone || '') + ' · ' + (r.txn_ref || '') + '</div>' +
              (r.status === 'pending' ? '<div style="display:flex;gap:8px;margin-top:8px">' +
                '<button class="btn sm" data-approve="' + r.id + '">موافقة</button>' +
                '<button class="btn secondary sm" data-reject="' + r.id + '">رفض</button></div>' : '') +
              '</div>';
          }).join('') + '</div></div>';
      }).catch(function (e) { box.innerHTML = '<div class="note error">' + E((e && e.message) || e) + '</div>'; });
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.approve) {
      D.rpc('approve_payment', { p_id: b.dataset.approve }).then(renderPayments)
        .catch(function (e) { note('الموافقة ماحصلتش: ' + E((e && e.message) || e), 'error'); });
    }
    if (b.dataset.reject) {
      D.rpc('reject_payment', { p_id: b.dataset.reject, p_reason: 'اترفض من الإدارة' }).then(renderPayments)
        .catch(function (e) { note('الرفض ماحصلش: ' + E((e && e.message) || e), 'error'); });
    }
  });

  /* ---------- بدء ---------- */
  checkAdmin().then(loadTree).then(loadDbFacts).then(function () {
    if (!S.admin) {
      note('<b>قراءة بس.</b> ' + esc(S.why), 'error');
    }
    if (!SIGNED) note('سجّل دخولك من <a href="login.html?next=admin-content.html">صفحة الدخول</a> عشان أزرار التعديل تتفتح.');
    $('panel').hidden = false;
    render();
    renderPayments();
  }).then(function(){ $('panel').hidden = false; }).catch(function (e) {
    $('gate').innerHTML = '<div class="lock"><b>مش قادر أقرأ المنهج</b><p>' + esc(e && e.message ? e.message : e) + '</p></div>';
  });
})();
