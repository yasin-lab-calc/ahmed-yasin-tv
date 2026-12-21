/* إدارة القنوات: اختيار القنوات/الأفلام/المسلسلات اللي بتظهر في الشبكة.
   التحديد بيتحفظ في الجهاز (aytv.sel.v1) فبيكمل بعد قفل التطبيق. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl) { location.replace('index.html'); return; }

  var arNum = window.AYShell.arNum;
  var state = { kind: 'live', tab: 'sel', q: '' };
  var LISTS = { live: null, vod: null, series: null };
  var favCh = {};
  try { favCh = JSON.parse(localStorage.getItem('aytv.fav.ch.v1')) || {}; } catch (e) { favCh = {}; }

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[ًٌٍَُِّْـ]/g, '').replace(/\s+/g, ' ').trim();
  }
  function nameOf(it) { return it.name || it.title || ''; }
  function idOf(it) { return String(it.stream_id || it.series_id || it.id || ''); }

  function favSet(kind) {
    var out = {};
    if (kind === 'live') { for (var k in favCh) if (favCh.hasOwnProperty(k) && favCh[k]) out[String(k)] = 1; return out; }
    var list = (window.AYShell && window.AYShell.workFav) ? window.AYShell.workFav.list() : [];
    for (var i = 0; i < list.length; i++) out[String(list[i].id)] = 1;
    return out;
  }

  function rows() {
    var all = LISTS[state.kind] || [];
    var sel = window.AYSel.ids(state.kind);
    var fav = favSet(state.kind);
    var q = norm(state.q);
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var id = idOf(all[i]);
      if (!id) continue;
      if (state.tab === 'sel' && sel.indexOf(id) === -1) continue;
      if (state.tab === 'fav' && !fav[id]) continue;
      if (q && norm(nameOf(all[i])).indexOf(q) === -1) continue;
      out.push(all[i]);
    }
    return out;
  }

  function paintCount() {
    var all = LISTS[state.kind] || [];
    var fav = favSet(state.kind);
    var favN = 0, k;
    for (k in fav) if (fav.hasOwnProperty(k)) favN++;
    /* الأرقام لاتينى زي باقي الشاشات: «٠» العربية الهندية بتتقرى نقطة.
       والأرقام بقت جوه التابات نفسها: السطر اللي كان تحت العنوان كان بيكرّر
       نفس التلات أسماء اللي في شريط التابات، فالشاشة كانت شريطين + سطر
       بيقول نفس الكلام. */
    var n = { fav: favN, sel: window.AYSel.ids(state.kind).length, all: all.length };
    $$('.mg-tab').forEach(function (b) {
      var key = b.getAttribute('data-tab');
      var lbl = b.getAttribute('data-lbl');
      if (!lbl) { lbl = String(b.textContent || '').replace(/\s*\d+\s*$/, '').trim(); b.setAttribute('data-lbl', lbl); }
      b.textContent = lbl + ' ' + (n[key] || 0);
    });
  }

  function paint() {
    var all = LISTS[state.kind] || [];
    var sel = window.AYSel.ids(state.kind);
    var fav = favSet(state.kind);
    paintCount();
    $$('.mg-kind').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-kind') === state.kind); });
    $$('.mg-tab').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-tab') === state.tab); });

    var list = rows();
    var box = $('#mg-list');
    if (!list.length) {
      box.innerHTML = '';
      $('#mg-empty').hidden = false;
      $('#mg-empty-t').textContent = state.tab === 'sel'
        ? 'مفيش حاجة مُحددة لسه — اختار من «الكل».'
        : (state.tab === 'fav' ? 'مفيش حاجة في المفضلة.' : 'مفيش نتايج بالاسم ده.');
      return;
    }
    $('#mg-empty').hidden = true;
    var h = '', i;
    for (i = 0; i < list.length && i < 300; i++) {
      var it = list[i], id = idOf(it);
      var on_ = sel.indexOf(id) > -1;
      var pic = it.stream_icon || it.cover || '';
      /* الدايرة على الشمال زي الخريطة: بتيجي آخر عنصر في الصف (RTL) */
      h += '<div class="mg-row" data-id="' + id + '">' +
        (pic ? '<img referrerpolicy="no-referrer" alt="" loading="lazy" src="' + pic + '">' : '') +
        '<span class="mg-nm">' + nameOf(it) + '</span>' +
        '<button class="mg-pick' + (on_ ? ' is-on' : '') + '" type="button" data-pick="' + id + '" aria-label="اختيار" aria-pressed="' + (on_ ? 'true' : 'false') + '"></button>' +
        '</div>';
    }
    box.innerHTML = h;
  }

  function load(kind, done) {
    if (LISTS[kind]) { done(); return; }
    var cb = function (err, list) {
      LISTS[kind] = (list || []).map(function (it) { return it; });
      done();
    };
    if (kind === 'live') window.AYData.live(pl, cb);
    else if (kind === 'vod') window.AYData.vod(pl, cb);
    else window.AYData.series(pl, cb);
  }

  on($('#mg-list'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !(t.getAttribute && t.getAttribute('data-pick'))) t = t.parentNode;
    if (!t || t === this) return;
    var id = t.getAttribute('data-pick');
    var added = window.AYSel.toggle(state.kind, id);
    /* الصف بيتظبط في مكانه بدل ما القايمة كلها تترسم من الأول: مع ٥٣ فيلم
       كان كل ضغطة بترجّع التمرير لفوق */
    t.classList.toggle('is-on', added);
    t.setAttribute('aria-pressed', added ? 'true' : 'false');
    paintCount();
    if (state.tab === 'sel' && !added) {
      var row = t.closest ? t.closest('.mg-row') : null;
      if (row && row.parentNode) row.parentNode.removeChild(row);
      if (!document.querySelectorAll('#mg-list .mg-row').length) {
        document.getElementById('mg-empty').hidden = false;
        document.getElementById('mg-empty-t').textContent = 'مفيش حاجة مُحددة لسه — اختار من «الكل».';
      }
    }
  });
  on($('#mg-tabs'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !(t.getAttribute && t.getAttribute('data-tab'))) t = t.parentNode;
    if (!t || t === this) return;
    state.tab = t.getAttribute('data-tab');
    paint();
  });
  on($('#mg-kinds'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !(t.getAttribute && t.getAttribute('data-kind'))) t = t.parentNode;
    if (!t || t === this) return;
    state.kind = t.getAttribute('data-kind');
    paint();
    load(state.kind, paint);
  });
  on($('#mg-q'), 'input', function () { state.q = this.value || ''; paint(); });

  window.AYShell.init('manage');
  paint();
  load('live', paint);
})();
