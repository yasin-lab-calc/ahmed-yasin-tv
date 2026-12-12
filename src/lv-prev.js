/* The channel that is on now, playing above the list.
   The screen used to be a grid of logos and nothing else: to know what was on
   you had to open the player. This block plays the channel itself, carries its
   logo and what is on now, and can be paused without leaving the screen. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var state = { ch: null, pl: null, clock: 0, epg: 0 };

  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(d) { return d.getHours() + ':' + p2(d.getMinutes()); }

  /* a panel sends the programme title either as plain text or base64 */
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

  function clock() {
    var el = $('#lp-clock');
    if (!el) return;
    var d = new Date();
    el.textContent = hhmm(d);
  }

  function setEpg(text) {
    var el = $('#lp-epg');
    if (!el) return;
    el.textContent = text || '';
    el.hidden = !text;
  }

  function loadEpg() {
    var ch = state.ch, pl = state.pl;
    if (!ch || !pl || !window.AYData || !window.AYData.epg) return;
    clearTimeout(state.epg);
    /* one look at the schedule, then once a minute: the badge says what is on
       now, so it is worth refreshing, not worth a loop */
    state.epg = setTimeout(function () {
      window.AYData.epg(pl, ch.stream_id, function (err, rows) {
        if (err || !rows || !rows.length) { setEpg(''); return; }
        var now = Date.now(), i;
        for (i = 0; i < rows.length; i++) {
          var s = Number(rows[i].start_timestamp) * 1000;
          var e = Number(rows[i].stop_timestamp) * 1000;
          if (s && s <= now && (!e || e > now)) { setEpg(decode(rows[i].title)); return; }
        }
        setEpg('');
      });
    }, 300);
  }

  function paintLogo(ch) {
    var box = $('#lp-logo');
    if (!box) return;
    box.innerHTML = '';
    var img = document.createElement('img');
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.src = ch.stream_icon || '';
    img.onerror = function () { box.textContent = String(ch.name || '').slice(0, 2); };
    box.appendChild(img);
  }

  /* show a channel: the video takes the panel's own address for it, so this is
     the real stream, not a poster standing in for one */
  function show(ch, pl) {
    if (!ch) return;
    state.ch = ch; state.pl = pl || state.pl;
    var box = $('#lv-prev'), vid = $('#lp-video'), name = $('#lp-name');
    if (!box || !vid) return;
    box.hidden = false;
    paintLogo(ch);
    if (name) name.textContent = ch.name || '';
    setEpg('');
    try {
      vid.src = window.AYData.liveUrl(state.pl, ch);
      vid.load();
      var pr = vid.play();
      if (pr && pr.catch) pr.catch(function () {});
    } catch (e) {}
    setPause(false);
    clock();
    clearInterval(state.clock);
    state.clock = setInterval(clock, 20000);
    loadEpg();
    clearTimeout(state.epgRefresh);
    state.epgRefresh = setTimeout(loadEpg, 60000);
  }

  function setPause(paused) {
    var b = $('#lp-pause');
    if (!b) return;
    b.classList.toggle('is-paused', !!paused);
    b.setAttribute('aria-label', paused ? 'تشغيل' : 'إيقاف مؤقت');
    b.innerHTML = paused
      ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>'
      : '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect x="7" y="5" width="4" height="14" rx="1"/><rect x="13" y="5" width="4" height="14" rx="1"/></svg>';
  }

  on($('#lp-pause'), 'click', function () {
    var vid = $('#lp-video');
    if (!vid) return;
    if (vid.paused) { var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {}); setPause(false); }
    else { vid.pause(); setPause(true); }
  });

  /* a tap on the picture is the full player for that channel */
  on($('#lp-frame'), 'click', function (e) {
    if (e.target && e.target.id === 'lp-pause') return;
    var ch = state.ch;
    if (!ch) return;
    location.href = 'player.html?title=' + encodeURIComponent(ch.name || '') +
      '&poster=' + encodeURIComponent(ch.stream_icon || '') +
      '&src=' + encodeURIComponent(window.AYData.liveUrl(state.pl, ch)) +
      '&live=1&id=' + encodeURIComponent(ch.stream_id);
  });

  window.AYLivePrev = { show: show };
})();
