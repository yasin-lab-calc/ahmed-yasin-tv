/* Radio: the religious stations the panel carries, one playing at a time.
   Audio only, so the screen is a list and a player, not a video surface. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl) { location.replace('index.html'); return; }

  var arNum = window.AYShell.arNum;
  var RADIO_CAT = '15';                 /* the religious group carries the Quran radios */
  var state = { all: [], current: null, playing: false };
  var audio = document.createElement('audio');
  audio.preload = 'none';
  /* the screen follows the element, not the other way round: if the stream
     stalls or refuses, the button says so instead of pretending to play */
  on(audio, 'playing', function () { state.playing = true; paint(); });
  on(audio, 'pause', function () { state.playing = false; paint(); });
  on(audio, 'error', function () {
    state.playing = false; paint();
    window.AYShell.toast('مش قادر أشغّل المحطة دلوقتي');
  });

  var PLAY = '<path d="M8 5.5v13l11-6.5z"/>';
  var PAUSE = '<path d="M8 5h3.4v14H8zM12.6 5H16v14h-3.4z"/>';

  function countText(n) {
    if (n === 1) return 'محطة واحدة';
    if (n === 2) return 'محطتان';
    if (n <= 10) return arNum(n) + ' محطات';
    return arNum(n) + ' محطة';
  }

  function paint() {
    /* الشاشة ممكن تكون من غير العنصرين دول (نسخة قديمة من الماركب): الحماية
       قبل الكتابة، لأن القايمة بقت بتوصل فعلًا وpaint بتتنادى */
    var _pic = $('#rd-play-ic'); if (_pic) _pic.innerHTML = state.playing ? PAUSE : PLAY;
    var _eq = $('#rd-eq'); if (_eq) _eq.classList.toggle('is-off', !state.playing);
    $$('.rd-row').forEach(function (r) {
      var isOn = !!(state.current && r.getAttribute('data-id') === String(state.current.stream_id));
      r.classList.toggle('is-on', isOn);
      /* the row of the station that is on air says the same thing as the card above */
      var ic = r.querySelector('.rd-row-ic svg');
      if (ic) ic.innerHTML = (isOn && state.playing) ? PAUSE : PLAY;
    });
  }

  function render() {
    var h = '', i;
    for (i = 0; i < state.all.length; i++) {
      var ch = state.all[i];
      h += '<button class="rd-row" type="button" data-id="' + ch.stream_id + '">' +
        '<span class="rd-row-logo"><img referrerpolicy="no-referrer" alt="" loading="lazy" src="' + ch.stream_icon + '"></span>' +
        '<span class="rd-row-name">' + ch.name + '</span>' +
        '<span class="rd-row-ic"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">' +
        '<path d="M8 5.5v13l11-6.5z"/></svg></span></button>';
    }
    $('#rd-list').innerHTML = h;
    $('#rd-count').textContent = countText(state.all.length);
    emptyState(state.all.length === 0, 'قائمتك مفيهاش محطات راديو.', 'افتح القنوات', 'live.html');
  }

  /* شاشة فاضية بتقول السبب وبتدي مخرج، بدل صندوق أسود */
  function emptyState(on, msg, btn, href) {
    var box = $('#rd-empty'); if (!box) return;
    box.hidden = !on;
    var now = $('#rd-now'); if (now) now.hidden = !!on;
    if (!on) return;
    var m = $('#rd-empty-msg'); if (m && msg) m.textContent = msg;
    var b = $('#rd-empty-btn');
    if (b && btn) {
      b.textContent = btn;
      b.onclick = function () { location.href = href; };
    }
    if (window.AYApplyText) { try { window.AYApplyText(); } catch (e) {} }
  }

  function play(ch) {
    if (state.current && String(state.current.stream_id) === String(ch.stream_id) && state.playing) {
      audio.pause(); state.playing = false; paint(); return;
    }
    state.current = ch;
    $('#rd-now-name').textContent = ch.name;
    $('#rd-now-img').src = ch.stream_icon;
    audio.src = window.AYData.liveUrl(pl, ch);
    var pr = audio.play();
    if (pr && pr.catch) pr.catch(function () {});
    state.playing = true;
    paint();
  }

  on($('#rd-play'), 'click', function () {
    if (!state.current) { if (state.all[0]) play(state.all[0]); return; }
    if (state.playing) { audio.pause(); state.playing = false; }
    else { var pr = audio.play(); if (pr && pr.catch) pr.catch(function () {}); state.playing = true; }
    paint();
  });

  on($('#rd-list'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !t.getAttribute('data-id')) t = t.parentNode;
    if (!t || t === this) return;
    var id = t.getAttribute('data-id'), ch = null, i;
    for (i = 0; i < state.all.length; i++) if (String(state.all[i].stream_id) === String(id)) ch = state.all[i];
    if (!ch) { if (window.AYShell && window.AYShell.toast) window.AYShell.toast('المحطة دي مش موجودة في القايمة'); return; }
    if (!(ch.cmd || ch.url || ch.stream_icon)) { if (window.AYShell && window.AYShell.toast) window.AYShell.toast('المحطة دي ملهاش رابط بث'); return; }
    play(ch);
  });

  on($('#btn-shuffle'), 'click', function () {
    if (!state.all.length) return;
    play(state.all[Math.floor(Math.random() * state.all.length)]);
  });

  window.__probe = function () {
    return {
      vw: window.innerWidth, vh: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      stations: state.all.length, rows: $$('.rd-row').length,
      now: $('#rd-now-name').textContent,
      playing: state.playing,
      audioTime: +audio.currentTime.toFixed(2),
      audioPaused: audio.paused
    };
  };

  window.AYShell.init('radio');

  window.AYData.live(pl, function (err, list) {
    if (err || !list) {
      /* قائمة M3U ملهاش مجموعات البانل، فمفيش محطات راديو فيها أصلًا:
         الرسالة بتقول الحقيقة، والزرار بيوديه للقنوات. قائمة المزوّد اللي
         سيرفرها مردّش بتقول كده وتدّي إعادة محاولة. */
      $('#rd-count').textContent = countText(0);
      if (pl && pl.type === 'm3u') emptyState(true, 'قائمتك مفيهاش محطات راديو.', 'افتح القنوات', 'live.html');
      else emptyState(true, 'مش قادر أجيب القائمة من السيرفر.', (window.__ayT ? window.__ayT('إعادة المحاولة') : 'إعادة المحاولة'), 'radio.html');
      return;
    }
    state.all = list.filter(function (ch) { return String(ch.category_id) === RADIO_CAT; });
    render();
    if (state.all[0]) {
      $('#rd-now-name').textContent = state.all[0].name;
      $('#rd-now-img').src = state.all[0].stream_icon;
    }
    paint();
    document.body.setAttribute('data-loaded', '1');
  });
})();
