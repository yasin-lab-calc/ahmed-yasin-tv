/* اختيار القنوات المقفولة: قايمة القنوات بمفتاح لكل واحدة، والتخزين في
   aytv.chanlock.v1 — القفل نفسه بيتنفذ في src/channel-lock.js قبل المشغّل. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };
  function get() { try { return JSON.parse(localStorage.getItem('aytv.chanlock.v1') || '[]') || []; } catch (e) { return []; } }
  function put(a) { try { localStorage.setItem('aytv.chanlock.v1', JSON.stringify(a)); } catch (e) {} }
  function pinOn() { try { var L = JSON.parse(localStorage.getItem('aytv.lock.v1') || 'null'); return !!(L && L.on && L.h); } catch (e) { return false; } }
  var box = $('#cl-list'), note = $('#cl-note');
  on($('#st-back'), 'click', function () { location.href = 'settings.html'; });
  var all = [], locked = get();

  function paint() {
    var h = '', i;
    if (!pinOn()) {
      note.innerHTML = (window.AYL && window.AYL('مفيش كود مضبوط. اضبط «قفل بكلمة سر» الأول من الرقابة الأبوية، وبعدها اختار القنوات.')) || 'مفيش كود مضبوط. اضبط «قفل بكلمة سر» الأول من الرقابة الأبوية، وبعدها اختار القنوات.';
      note.className = 'cl-note is-warn';
    } else {
      note.textContent = 'المقفول: ' + String(locked.length) + ' قناة';
      note.className = 'cl-note';
    }
    for (i = 0; i < all.length; i++) {
      var ch = all[i], isOn = locked.indexOf(String(ch.stream_id)) >= 0;
      h += '<button class="cl-row' + (isOn ? ' is-on' : '') + '" type="button" data-id="' + ch.stream_id + '">' +
        '<span class="cl-name">' + ch.name + '</span>' +
        '<span class="cl-sw"></span></button>';
    }
    box.innerHTML = h || ('<p class="cl-empty">' + ((window.AYL && window.AYL('مفيش قنوات.')) || 'مفيش قنوات.') + '</p>');
  }

  on(box, 'click', function (e) {
    var t = e.target, row = t.closest ? t.closest('.cl-row') : null;
    if (!row) return;
    if (!pinOn()) { note.textContent = 'اضبط كود القفل الأول.'; return; }
    var id = String(row.getAttribute('data-id'));
    var i = locked.indexOf(id);
    if (i >= 0) locked.splice(i, 1); else locked.push(id);
    put(locked);
    row.classList.toggle('is-on', locked.indexOf(id) >= 0);
    note.textContent = 'المقفول: ' + String(locked.length) + ' قناة';
  });

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl || !window.AYData) { paint(); return; }
  window.AYData.live(pl, function (err, list2) {
    all = (!err && list2) ? list2 : [];
    paint();
  });
})();
