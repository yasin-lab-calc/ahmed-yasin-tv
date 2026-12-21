/* The channel that is on now, playing above the list.
   The screen used to be a grid of logos and nothing else: to know what was on
   you had to open the player. This block plays the channel itself, carries its
   logo and what is on now, and can be paused without leaving the screen. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var state = { ch: null, pl: null, clock: 0, epg: 0, hls: null, err: false };

  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(d) {
    if (window.AYShell && window.AYShell.clock12) return window.AYShell.clock12(d);
    return d.getHours() + ':' + p2(d.getMinutes());
  }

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
        if (err || !rows || !rows.length) { setEpg(''); setInfo(null, null, []); return; }
        var now = Date.now(), i, cur = null, next = null;
        for (i = 0; i < rows.length; i++) {
          var s = Number(rows[i].start_timestamp) * 1000;
          var e = Number(rows[i].stop_timestamp) * 1000;
          if (s && s <= now && (!e || e > now)) cur = { r: rows[i], s: s, e: e };
          if (s && s > now && (!next || s < next.s)) next = { r: rows[i], s: s };
        }
        var up = [];
        for (i = 0; i < rows.length; i++) {
          var s3 = Number(rows[i].start_timestamp) * 1000;
          if (s3 && s3 > now) up.push({ r: rows[i], s: s3 });
        }
        up.sort(function (a, b) { return a.s - b.s; });
        setEpg(cur ? decode(cur.r.title) : '');
        setInfo(cur, up.length ? up[0] : null, up);
      });
    }, 300);
  }

  /* what is on now and what follows it, with their times: the card under the
     picture in «جنب». Nothing is invented - an empty row says nothing at all. */
  function setInfo(cur, next, upcoming) {
    var box = $('#lp-info'), a = $('#lp-nowv'), b = $('#lp-nextv');
    if (!box || !a || !b) return;
    if (!cur && !next) { box.hidden = true; return; }
    box.hidden = false;
    /* «شغال دلوقتي» في صف القناة اللي في المعاينة: نفس النص، مش طلب تاني */
    var rowSlot = document.querySelector('.ch.is-prev .ch-now');
    if (rowSlot) rowSlot.textContent = cur ? (decode(cur.r.title) + ' · ' + hhmm(new Date(cur.s)) + ' — ' + hhmm(new Date(cur.e))) : '';
    a.textContent = cur
      ? decode(cur.r.title) + ' · ' + hhmm(new Date(cur.s)) + ' — ' + hhmm(new Date(cur.e))
      : '—';
    b.textContent = next
      ? decode(next.r.title) + ' · ' + hhmm(new Date(next.s))
      : '—';
    /* the two after it, so the column carries the evening and not one line */
    var list = $('#lp-next');
    if (list) {
      list.innerHTML = '';
      var up = upcoming || [];
      for (var i = 1; i < up.length && i < 4; i++) {
        var row = document.createElement('div');
        row.className = 'lp-nrow';
        var t = document.createElement('span');
        t.className = 'lp-nt';
        t.textContent = hhmm(new Date(up[i].s));
        var n = document.createElement('span');
        n.className = 'lp-v';
        n.textContent = decode(up[i].r.title);
        row.appendChild(t);
        row.appendChild(n);
        list.appendChild(row);
      }
    }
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
  /* الاشتراك على البانل بجهاز واحد (max_connections=1): معاينة بتشتغل لوحدها
     بتحجز الخط الوحيد، فالفيلم اللي بعده بياخد ٥٠٩. فالمعاينة بقت ترسم بس،
     والبث يبدأ لما هو يدوس — أو لما يدوس على الصورة فيتفتح المشغل الكامل. */
  function paint(ch, pl) {
    if (!ch) return;
    state.ch = ch; state.pl = pl || state.pl;
    var box = $('#lv-prev'), name = $('#lp-name');
    if (!box) return;
    box.hidden = false;
    paintLogo(ch);
    if (name) name.textContent = ch.name || '';
    /* قبل الضغطة: لوجو القناة واسمها على خلفية غامقة — مش بوكس أسود فاضي،
       ومفيش أي بث (خط البانل واحد) */
    var idle = $('#lp-idle-name');
    if (idle) idle.textContent = ch.name || '';
    var fr0 = $('#lp-frame');
    if (fr0) fr0.classList.add('is-idle');
    setEpg('');
    setPause(true);
    clock();
    clearInterval(state.clock);
    state.clock = setInterval(clock, 20000);
    loadEpg();
    clearTimeout(state.epgRefresh);
    state.epgRefresh = setTimeout(loadEpg, 60000);
  }

  function start() {
    var vid = $('#lp-video');
    if (!vid || !state.ch) return;
    state.err = false;
    var fr1 = $('#lp-frame');
    if (fr1) fr1.classList.remove('is-idle');
    var url = '';
    try { url = window.AYData.liveUrl(state.pl, state.ch); } catch (e) { url = ''; }
    if (!url) return;
    /* نفس المحرك اللي في المشغّل: كروم مابيشغّلش m3u8 لوحده، فالمعاينة
       كانت بتفضل سودة. الرابط نفسه زي ما هو — الملف ده مش بيبني روابط */
    var isHls = /\.m3u8(\?|$)/i.test(url);
    var canHls = isHls && window.Hls && window.Hls.isSupported && window.Hls.isSupported();
    if (canHls) {
      if (state.hls && state.hls.__url === url) {
        var p0 = vid.play(); if (p0 && p0.catch) p0.catch(function () {});
        setPause(false); return;
      }
      try { if (state.hls) { state.hls.destroy(); state.hls = null; } } catch (e0) {}
      try { vid.removeAttribute('src'); vid.load(); } catch (e1) {}
      try {
        var h = new window.Hls({ enableWorker: true, lowLatencyMode: true, backBufferLength: 30 });
        h.__url = url;
        h.attachMedia(vid);
        h.on(window.Hls.Events.MANIFEST_PARSED, function () {
          var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {});
        });
        h.on(window.Hls.Events.ERROR, function (ev2, data) {
          if (data && data.fatal) {
            var code = (data.response && data.response.code) ||
              (data.networkDetails && data.networkDetails.status) || 0;
            state.err = true;
            var line = $('#lp-line');
            if (line) {
              /* ٥٠٩ = الخط مشغول على البانل. أي كود تاني = «مش قادر يشغّل» + الكود */
              if (code === 509) { line.textContent = 'الخط مشغول (509)'; line.className = 'lp-line is-err'; }
              else if (code) { line.textContent = 'مش قادر يشغّل — السيرفر رد ' + code; line.className = 'lp-line is-err'; }
              else { line.textContent = 'مش قادر يشغّل'; line.className = 'lp-line is-err'; }
            }
            try { h.destroy(); } catch (e3) {} state.hls = null; setPause(true);
          }
        });
        h.loadSource(url);
        state.hls = h;
      } catch (e2) {}
      setPause(false);
      return;
    }
    if (vid.getAttribute('src') === url) { var pr0 = vid.play(); if (pr0 && pr0.catch) pr0.catch(function () {}); setPause(false); return; }
    try {
      vid.src = url;
      vid.load();
      var pr = vid.play();
      if (pr && pr.catch) pr.catch(function () {});
    } catch (e) {}
    setPause(false);
  }

  /* قفل الخط: بيتنادي قبل أي انتقال أو لما الصفحة تتقفل */
  function stop() {
    var vid = $('#lp-video');
    if (!vid) return;
    try { vid.pause(); } catch (e) {}
    /* خط البانل واحد: المحرك بيتقفل مع الصورة عشان المشغل يلاقي الخط فاضي */
    try { if (state.hls) { state.hls.destroy(); state.hls = null; } } catch (e0) {}
    try { vid.removeAttribute('src'); vid.load(); } catch (e) {}
    var fr2 = $('#lp-frame');
    if (fr2) fr2.classList.add('is-idle');
    setPause(true);
  }

  function show(ch, pl) { paint(ch, pl); start(); }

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
    if (!vid.getAttribute('src')) { start(); return; }
    if (vid.paused) { var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {}); setPause(false); }
    else { vid.pause(); setPause(true); }
  });
  /* التالي/السابق من جوّه المعاينة */
  on($('#lp-prev-ch'), 'click', function () { if (window.AYLiveNav) window.AYLiveNav.step(-1); });
  on($('#lp-next-ch'), 'click', function () { if (window.AYLiveNav) window.AYLiveNav.step(1); });

  /* حالة الخط: من أحداث الفيديو نفسه، مش تخمين */
  (function lineState() {
    var vid = $('#lp-video'), el = $('#lp-line');
    if (!vid || !el) return;
    function set(t, cls) { el.textContent = t; el.className = 'lp-line' + (cls ? ' ' + cls : ''); }
    vid.addEventListener('playing', function () { set('متصل', 'is-ok'); }, false);
    vid.addEventListener('waiting', function () { set('بيحمّل', 'is-wait'); }, false);
    vid.addEventListener('stalled', function () { set('بيحمّل', 'is-wait'); }, false);
    vid.addEventListener('pause', function () { if (!vid.getAttribute('src') && !state.err) set('—', ''); }, false);
    /* «الخط مشغول» بقت تظهر بس لما البانل يرجّع ٥٠٩ فعلًا (من hls تحت).
       أي خطأ تاني ليه سببه الحقيقي — مفيش لوم على الاشتراك من غير دليل */
    vid.addEventListener('error', function () {
      var c = vid.error ? vid.error.code : 0;
      state.err = true;
      if (c === 4) set('مش قادر يشغّل — الصيغة مش مدعومة', 'is-err');
      else if (c === 2) set('مش قادر يشغّل — الشبكة قطعت', 'is-err');
      else if (c === 3) set('مش قادر يشغّل — الملف تالف', 'is-err');
      else set('مش قادر يشغّل', 'is-err');
    }, false);
    /* hls.js بينزع الـsrc لما بيفشل، فـ«emptied» بييجي بعد رسالة الخطأ
       وكان بيمسحها في نفس اللحظة. رسالة الخطأ بتفضل لحد محاولة جديدة */
    vid.addEventListener('emptied', function () { if (!state.err) set('—', ''); }, false);
  })();

  window.addEventListener('pagehide', stop, false);
  window.addEventListener('beforeunload', stop, false);

  /* a tap on the picture is the full player for that channel */
  on($('#lp-frame'), 'click', function (e) {
    if (e.target && e.target.id === 'lp-pause') return;
    var ch = state.ch;
    if (!ch) return;
    /* خط البانل واحد: المعاينة بتقفل وتفصل (الفيديو يقف والـsrc يتشال والمحرك
       يتدمّر) قبل ما المشغّل الكامل يطلب حاجة — مش على pagehide بعد ما يبدأ */
    stop();
    location.href = 'player.html?title=' + encodeURIComponent(ch.name || '') +
      '&poster=' + encodeURIComponent(ch.stream_icon || '') +
      '&src=' + encodeURIComponent(window.AYData.liveUrl(state.pl, ch)) +
      '&live=1&id=' + encodeURIComponent(ch.stream_id);
  });

  window.AYLivePrev = { show: show, paint: paint, start: start, stop: stop };
})();
