/* ==========================================================================
   STUDY MISSION — إدارة المنهج (مواد / وحدات / دروس)
   - قراءة من الداتابيز نفسها (مش من catalog.json) عشان الترتيب والإخفاء يبانوا فورًا
   - تعديل / إضافة / ترتيب / إخفاء. مفيش حذف خالص: الإخفاء بدل الحذف.
   - كل تغيير بيتسجل في audit_logs (action, entity, entity_id, meta)
   - الصلاحية: لازم يكون في جدول admins. لو الجدول مش موجود أو الحساب مش إدارة،
     الصفحة بتفتح في وضع معاينة (قراءة بس) وكل زر تعديل مقفول ومكتوب السبب.
   ========================================================================== */
(function () {
  'use strict';
  var D = window.SMDB, E = SM.esc;
  var $ = function (id) { return document.getElementById(id); };
  var S = { subs: [], units: [], lessons: [], admin: false, why: '', cur: null, hideSub: false, hideUnit: false };

  function gate(html) { $('gate').innerHTML = html; $('panel').hidden = true; }

  /* من غير تسجيل دخول: بنعرض الشاشة بقراءة بس (البيانات نفسها عامة) وكل زر مقفول */
  var SIGNED = SM.signedIn();

  function fail(e) { return '<div class="note warn" style="margin:10px 0">' + E(e && e.message ? e.message : String(e)) + '</div>'; }

  /* ---------- تحميل ---------- */
  function load() {
    return D.select('subjects', 'select=id,track_id,name_ar,short_ar,sort,kind&order=sort.asc')
      .then(function (s) { S.subs = s || []; })
      .then(function () {
        return D.select('units', 'select=id,subject_id,name_ar,sort&order=sort.asc').then(function (u) { S.units = u || []; });
      })
      .then(function () {
        return D.select('lessons', 'select=id,unit_id,subject_id,title_ar,page_ref,minutes,sort,hidden&order=sort.asc&limit=2000')
          .then(function (l) { S.lessons = l || []; });
      })
      /* عمود hidden على المواد والوحدات بيتضاف بميجريشن موافق عليها؛ لغاية ساعتها بنقرأ من غيره */
      .then(function () {
        return D.select('subjects', 'select=id,hidden&limit=1').then(function () { S.hideSub = true; }, function () { S.hideSub = false; });
      })
      .then(function () {
        return D.select('units', 'select=id,hidden&limit=1').then(function () { S.hideUnit = true; }, function () { S.hideUnit = false; });
      });
  }

  function checkAdmin() {
    if (!SIGNED) { S.admin = false; S.why = 'مش مسجل دخول — سجّل دخولك بحساب الإدارة الأول.'; return Promise.resolve(); }
    return D.select('admins', 'select=user_id&limit=1').then(function (rows) {
      S.admin = !!(rows && rows.length);
      S.why = S.admin ? '' : 'الحساب ده مش في جدول الإدارة.';
    }, function () {
      S.admin = false;
      S.why = 'جدول admins لسه مش موجود في الداتابيز (محتاج موافقة على الـSQL).';
    });
  }

  /* ---------- كتابة + تسجيل ---------- */
  function patch(table, id, body) {
    return D.request('/rest/v1/' + table + '?id=eq.' + id, { method: 'PATCH', body: body, headers: { Prefer: 'return=minimal' } });
  }
  function insert(table, body) {
    return D.request('/rest/v1/' + table, { method: 'POST', body: body, headers: { Prefer: 'return=representation' } });
  }
  function log(action, entity, id, meta) {
    return D.request('/rest/v1/audit_logs', { method: 'POST', body: { action: action, entity: entity, entity_id: String(id), meta: meta || {} }, headers: { Prefer: 'return=minimal' } })
      .catch(function () { note('التغيير اتحفظ، بس السجل (audit_logs) ما اتكتبش — صلاحيات السجل لسه مفتوحة.'); });
  }
  function note(t, kind) {
    var el = $('banner');
    el.innerHTML = '<div class="note ' + (kind || '') + '" style="margin-bottom:12px">' + E(t) + '</div>' + el.innerHTML;
  }
  function commit(pr, action, entity, id, meta) {
    return pr.then(function (r) {
      return log(action, entity, id || (r && r[0] && r[0].id), meta).then(function () { return load().then(render); });
    }).catch(function (e) {
      note('ماحصلش تغيير: ' + (e && e.message ? e.message : String(e)), 'error');
    });
  }

  /* ---------- عرض ---------- */
  function unitsOf(subId) { return S.units.filter(function (u) { return u.subject_id === subId; }); }
  function lessonsOf(unitId) { return S.lessons.filter(function (l) { return l.unit_id === unitId; }); }

  function render() {
    if (!S.cur && S.subs.length) S.cur = S.subs[0].id;
    $('tabs').innerHTML = S.subs.map(function (s) {
      return '<button class="cap' + (s.id === S.cur ? ' active' : '') + '" data-sub="' + E(s.id) + '">' + E(s.short_ar || s.name_ar) + '</button>';
    }).join('');

    var out = '';
    unitsOf(S.cur).forEach(function (u) {
      var ls = lessonsOf(u.id);
      out += '<div class="sec" style="margin-top:14px">' +
        '<div class="row-between" style="gap:8px"><b style="font-size:15px">' + E(u.name_ar) + '</b>' +
        '<span class="row" style="gap:6px;display:flex">' + ctrl('unit', u, ls.length) + '</span></div>' +
        '<div class="stack" style="margin-top:8px">' + ls.map(function (l) { return rowLesson(l); }).join('') + '</div>' +
        '<button class="btn secondary sm" data-add="lesson" data-unit="' + E(u.id) + '" style="margin-top:8px">+ درس في الوحدة دي</button>' +
        '</div>';
    });
    if (!unitsOf(S.cur).length) out = '<div class="empty">مفيش وحدات في المادة دي لسه.</div>';
    out += '<button class="btn sm" data-add="unit" style="margin-top:16px">+ وحدة جديدة</button>';
    $('tree').innerHTML = out;
  }

  function rowLesson(l) {
    return '<div class="list-row" style="display:flex;align-items:center;gap:8px;padding:10px 12px">' +
      '<span style="flex:1;min-width:0">' +
        '<b style="font-size:14px;display:block">' + E(l.title_ar) + '</b>' +
        '<span class="tiny muted">' + E(l.page_ref || '') + (l.minutes ? ' · ' + l.minutes + ' د' : '') + ' · ترتيب ' + l.sort + '</span>' +
      '</span>' +
      (l.hidden ? '<span class="pill neutral">مخفي</span>' : '') +
      '<span style="display:flex;gap:4px">' + ctrl('lesson', l, 0) + '</span>' +
      '</div>';
  }

  function ctrl(kind, row, extra) {
    var dis = S.admin ? '' : ' disabled';
    var title = S.admin ? '' : ' title="محتاج صلاحية إدارة"';
    var hideable = kind === 'lesson' || (kind === 'unit' ? S.hideUnit : S.hideSub);
    var h = '';
    if (hideable) h = '<button class="btn secondary sm" data-hide="' + kind + '" data-id="' + E(row.id) + '" data-val="' + (!row.hidden) + '"' + dis + title + '>' +
      (row.hidden ? 'أظهر' : 'أخف') + '</button>';
    return h +
      '<button class="btn secondary sm" data-move="up" data-kind="' + kind + '" data-id="' + E(row.id) + '"' + dis + title + '>↑</button>' +
      '<button class="btn secondary sm" data-move="down" data-kind="' + kind + '" data-id="' + E(row.id) + '"' + dis + title + '>↓</button>' +
      '<button class="btn secondary sm" data-edit="' + kind + '" data-id="' + E(row.id) + '"' + dis + title + '>تعديل</button>';
  }

  function find(kind, id) {
    var arr = kind === 'subject' ? S.subs : kind === 'unit' ? S.units : S.lessons;
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
    return null;
  }

  function editor(kind, row) {
    var dis = S.admin ? '' : ' disabled';
    var t = kind === 'lesson' ? row.title_ar : row.name_ar;
    var f = '<div class="card" style="padding:16px;margin-top:14px">' +
      '<div class="row-between"><b>تعديل ' + (kind === 'lesson' ? 'درس' : kind === 'unit' ? 'وحدة' : 'مادة') + '</b>' +
      '<button class="btn secondary sm" id="ed-close">إغلاق</button></div>' +
      '<label class="field"><span>الاسم</span><input class="input" id="ed-name" value="' + E(t || '') + '"' + dis + '></label>';
    if (kind === 'lesson') {
      f += '<label class="field"><span>مرجع الصفحة</span><input class="input" id="ed-page" value="' + E(row.page_ref || '') + '"' + dis + '></label>' +
        '<label class="field"><span>الدقايق</span><input class="input" id="ed-min" type="number" min="1" max="600" value="' + (row.minutes || 45) + '"' + dis + '></label>';
    }
    f += '<label class="field"><span>الترتيب</span><input class="input" id="ed-sort" type="number" value="' + (row.sort || 0) + '"' + dis + '></label>' +
      '<button class="btn" id="ed-save"' + dis + '>حفظ التعديل</button>' +
      (S.admin ? '' : '<p class="tiny muted" style="margin-top:8px">' + E(S.why) + '</p>') +
      '</div>';
    $('editor').innerHTML = f;
    $('ed-close').onclick = function () { $('editor').innerHTML = ''; };
    $('ed-save').onclick = function () {
      var body = kind === 'lesson'
        ? { title_ar: $('ed-name').value.trim(), page_ref: $('ed-page').value.trim(), minutes: parseInt($('ed-min').value, 10) || 45, sort: parseInt($('ed-sort').value, 10) || 0 }
        : { name_ar: $('ed-name').value.trim(), sort: parseInt($('ed-sort').value, 10) || 0 };
      if (!body[kind === 'lesson' ? 'title_ar' : 'name_ar']) return note('الاسم فاضي — ماحفظتش.', 'error');
      commit(patch(kind === 'lesson' ? 'lessons' : kind === 'unit' ? 'units' : 'subjects', row.id, body),
        'update', kind, row.id, body);
    };
  }

  /* ---------- تفاعل ---------- */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.sub) { S.cur = b.dataset.sub; render(); return; }
    if (b.dataset.edit) { var r = find(b.dataset.edit, b.dataset.id); if (r) editor(b.dataset.edit, r); return; }
    if (b.dataset.hide) {
      var kind = b.dataset.hide, row = find(kind, b.dataset.id);
      commit(patch(kind === 'lesson' ? 'lessons' : kind === 'unit' ? 'units' : 'subjects', row.id, { hidden: b.dataset.val === 'true' }),
        b.dataset.val === 'true' ? 'hide' : 'unhide', kind, row.id, {});
      return;
    }
    if (b.dataset.move) {
      var k = b.dataset.kind, cur = find(k, b.dataset.id);
      var sib = k === 'lesson' ? lessonsOf(cur.unit_id)
        : k === 'unit' ? unitsOf(cur.subject_id) : S.subs;
      var i = sib.indexOf(cur), j = b.dataset.move === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= sib.length) return note('مفيش عنصر تاني في الاتجاه ده.', '');
      var other = sib[j];
      var a = cur.sort, c = other.sort;
      var tbl = k === 'lesson' ? 'lessons' : k === 'unit' ? 'units' : 'subjects';
      if (a === c) { c = b.dataset.move === 'up' ? a - 1 : a + 1; }
      commit(patch(tbl, cur.id, { sort: c }).then(function () { return patch(tbl, other.id, { sort: a }); }),
        'reorder', k, cur.id, { from: a, to: c });
      return;
    }
    if (b.dataset.add === 'unit') {
      var sortU = unitsOf(S.cur).length;
      commit(insert('units', { subject_id: S.cur, name_ar: 'وحدة جديدة', sort: sortU }), 'create', 'unit', null, { subject_id: S.cur });
      return;
    }
    if (b.dataset.add === 'lesson') {
      var u = find('unit', b.dataset.unit);
      commit(insert('lessons', { unit_id: u.id, subject_id: u.subject_id, title_ar: 'درس جديد', sort: lessonsOf(u.id).length, hidden: true, minutes: 45 }),
        'create', 'lesson', null, { unit_id: u.id });
      return;
    }
  });

  /* ---------- بدء ---------- */
  checkAdmin().then(load).then(function () {
    $('panel').hidden = false;
    if (!S.admin) {
      $('banner').innerHTML = '<div class="note warn" style="margin-bottom:12px"><b>وضع معاينة — قراءة بس.</b> ' + E(S.why) +
        ' كل أزرار التعديل مقفولة لحد ما الصلاحيات تتفتح على الداتابيز.</div>' +
        (S.hideSub || S.hideUnit ? '' : '<div class="note" style="margin-bottom:12px">الإخفاء للمواد والوحدات محتاج عمود <code>hidden</code> (ميجريشن). الدروس فيها العمود وشغال.</div>');
    }
    render();
  }).catch(function (e) {
    gate('<div class="lock">' + SM.icon('lock') + '<b>مش قادر أقرأ المنهج</b><p>' + E(e && e.message ? e.message : String(e)) + '</p></div>');
  });
})();
