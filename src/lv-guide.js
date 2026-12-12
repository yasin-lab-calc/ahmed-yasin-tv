/* The schedule inside the channels screen itself: a day strip on top, then a
   row per channel with what is on now and what follows. It uses the same EPG
   call the guide page uses, so the two never disagree. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var WDAY = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  /* Latin digits, by his rule */
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(Number(d)); }); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(d) { return ar(d.getHours() % 12 === 0 ? 12 : d.getHours() % 12) + ':' + ar(p2(d.getMinutes())); }

  var state = { on: false, day: 0, rows: {}, busy: false };

  function days() {
    var out = [], i, d;
    for (i = 0; i < 7; i++) {
      d = new Date(); d.setDate(d.getDate() + i);
      out.push({ i: i, t: i === 0 ? 'اليوم' : (i === 1 ? 'غدًا' : WDAY[d.getDay()]), n: ar(d.getDate()) });
    }
    return out;
  }

  function paintDays() {
    var box = $('#lg-days');
    if (!box) return;
    var list = days(), h = '', i;
    for (i = 0; i < list.length; i++) {
      h += '<button class="lg-day' + (state.day === list[i].i ? ' is-on' : '') + '" type="button" data-day="' + list[i].i + '">' +
        '<b>' + list[i].t + '</b><i>' + list[i].n + '</i></button>';
    }
    box.innerHTML = h;
  }

  /* a panel sends the programme title either as plain text or base64: read
     the base64 only when the string really looks like base64, otherwise the
     plain Arabic title came out empty */
  function decode(b) {
    var s = String(b == null ? '' : b);
    if (!s) return '';
    if (/^[A-Za-z0-9+/=\s]+$/.test(s) && s.replace(/\s+/g, '').length % 4 === 0) {
      try {
        var t = atob(s.replace(/\s+/g, ''));
        var u = decodeURIComponent(escape(t));
        if (u) return u;
      } catch (e) {}
    }
    return s;
  }

  function rowHTML(ch) {
    var list = state.rows[String(ch.stream_id)] || [], now = Date.now(), h = '', i, shown = 0;
    for (i = 0; i < list.length && shown < 3; i++) {
      var e = list[i];
      var s = Number(e.start_timestamp) * 1000, en = Number(e.stop_timestamp) * 1000;
      if (!s || (en && en < now - 3600000)) continue;
      var live = s <= now && (!en || en > now);
      h += '<span class="lg-p' + (live ? ' is-now' : '') + '">' +
        '<b>' + hhmm(new Date(s)) + '</b>' + decode(e.title) + '</span>';
      shown++;
    }
    if (!shown) h = '<span class="lg-p is-empty">لا يوجد جدول لهذه القناة</span>';
    return '<div class="lg-row"><span class="lg-ch">' + (ch.name || '') + '</span><span class="lg-progs">' + h + '</span></div>';
  }

  function paintRows(channels) {
    var box = $('#lg-rows');
    if (!box) return;
    var h = '', i, n = Math.min(channels.length, 40);
    for (i = 0; i < n; i++) h += rowHTML(channels[i]);
    box.innerHTML = h || '<p class="lg-empty">لا توجد قنوات في هذا القسم.</p>';
  }

  function load(channels, pl) {
    if (state.busy) return;
    state.busy = true;
    var i = 0, n = Math.min(channels.length, 40);
    function next() {
      if (i >= n) { state.busy = false; return; }
      var ch = channels[i++];
      window.AYData.epg(pl, ch.stream_id, function (err, rows) {
        if (!err && rows && rows.length) state.rows[String(ch.stream_id)] = rows;
        paintRows(channels);
        next();
      });
    }
    next();
  }

  window.AYLiveGuide = {
    /* open or close the schedule inside the channels screen */
    toggle: function (on2, channels, pl) {
      state.on = typeof on2 === 'boolean' ? on2 : !state.on;
      var g = $('#lv-guide'), grid = $('#lv-grid'), cats = $('#lv-cats'), live = $('#lv-live');
      if (!g) return state.on;
      g.hidden = !state.on;
      if (grid) grid.hidden = state.on;
      if (cats) cats.hidden = state.on;
      if (live) live.hidden = state.on;
      var b = $('#lv-mode');
      if (b) { b.classList.toggle('is-on', state.on); b.setAttribute('aria-pressed', state.on ? 'true' : 'false'); }
      if (state.on) {
        paintDays();
        paintRows(channels || []);
        load(channels || [], pl);
      }
      return state.on;
    },
    isOn: function () { return state.on; }
  };

  on($('#lg-days'), 'click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-day]') : null;
    if (!b) return;
    state.day = Number(b.getAttribute('data-day'));
    paintDays();
  });
})();
