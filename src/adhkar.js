/* شاشة الأذكار: نصوص ثابتة جوّه التطبيق، شغالة أوفلاين بالكامل.
   النصوص نفسها في adhkar-data.js ومصدرها docs/adhkar-source.md.
   الواجهة بس هي اللي بتترجم — النص العربي مايتترجمش ولا يتصرف فيه. */
(function () {
  'use strict';

  var KEY = 'aytv.adhkar.v1';
  var AR_D = '٠١٢٣٤٥٦٧٨٩';

  function lang() {
    try {
      var st = JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}') || {};
      return String(st.lang || 'ar') === 'en' ? 'en' : 'ar';
    } catch (e) { return 'ar'; }
  }
  function T(s) { try { return window.__ayT ? window.__ayT(s) : s; } catch (e) { return s; } }
  function num(n) {
    var s = String(n);
    if (lang() !== 'ar') return s;
    var o = '', i;
    for (i = 0; i < s.length; i++) {
      var k = '0123456789'.indexOf(s.charAt(i));
      o += (k >= 0 ? AR_D.charAt(k) : s.charAt(i));
    }
    return o;
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function load() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (!o || o.date !== today()) return { date: today(), done: {} };
      o.done = o.done || {};
      return o;
    } catch (e) { return { date: today(), done: {} }; }
  }
  function save(o) {
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }

  var items = (window.AY_ADHKAR || []).slice();
  var state = load();

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function cardHTML(it) {
    var on = !!state.done[it.id];
    var h = '<article class="zk-card' + (on ? ' is-done' : '') + '" id="zk-' + it.id + '">';
    h += '<h3 class="zk-t">' + esc(it.title) + '</h3>';
    h += '<p class="zk-x">' + esc(it.text) + '</p>';
    if (it.note) h += '<p class="zk-note">' + esc(it.note) + '</p>';
    h += '<div class="zk-foot"><span class="zk-src">' + esc(it.src || '') + '</span>';
    h += '<button class="zk-done" type="button" data-zk="' + it.id + '">' +
      (on ? T('تمّ') : T('تم')) + '</button></div>';
    h += '</article>';
    return h;
  }

  function sectionHTML(sec, title) {
    var list = items.filter(function (x) { return x.sec === sec; });
    if (!list.length) return '';
    var done = list.filter(function (x) { return state.done[x.id]; }).length;
    var h = '<section class="zk-sec" data-sec="' + sec + '">';
    h += '<div class="zk-head"><h2 class="zk-h">' + T(title) + '</h2>' +
      '<span class="zk-count" data-count="' + sec + '">' + num(done) + '/' + num(list.length) + '</span></div>';
    h += list.map(cardHTML).join('');
    return h + '</section>';
  }

  function render() {
    var body = document.getElementById('zk-body');
    if (!body) return;
    body.innerHTML = sectionHTML('day', 'الصباح والمساء') + sectionHTML('sleep', 'النوم');
  }

  function paintCounts() {
    ['day', 'sleep'].forEach(function (sec) {
      var el = document.querySelector('[data-count="' + sec + '"]');
      if (!el) return;
      var list = items.filter(function (x) { return x.sec === sec; });
      var done = list.filter(function (x) { return state.done[x.id]; }).length;
      el.textContent = num(done) + '/' + num(list.length);
    });
  }

  function toggle(id, btn) {
    if (!id) return;
    if (state.done[id]) delete state.done[id];
    else state.done[id] = 1;
    save(state);
    var card = document.getElementById('zk-' + id);
    var on = !!state.done[id];
    if (card) card.classList.toggle('is-done', on);
    if (btn) btn.textContent = on ? T('تمّ') : T('تم');
    paintCounts();
  }

  function init() {
    render();
    var body = document.getElementById('zk-body');
    if (!body) return;
    body.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-zk]') : null;
      if (!b) return;
      toggle(b.getAttribute('data-zk'), b);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
