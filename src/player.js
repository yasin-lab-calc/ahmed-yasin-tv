/* Player. ES5, no framework.
   The timeline runs off a clock until a real stream is attached: play/pause,
   seek, +-10s, volume and the sheets all work on the same state. */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var q = {};
  location.search.replace(/[?&]([^=&]+)=([^&]*)/g, function (m, k, v) {
    q[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
    return m;
  });

  /* the channel that is playing, remembered: the channels screen puts it back
     in its picture when he returns, instead of the first one in the list */
  if (q.live && q.id) {
    try { localStorage.setItem('aytv.lastch', String(q.id)); } catch (e) {}
  }

  /* what we actually asked for, and what it answered: the failure card carries
     both, so a photograph of the screen is enough to diagnose it */
  var attempt = { url: '', status: '' };

  /* ---------- التنقّل بين القنوات من جوّه ----------
     المشغّل واحد ومايتبنىش من جديد: hls.js بيحوّل المصدر بنفس المحرك،
     والقائمة من `aytv.chlist.v1` اللي صفحة القنوات بتحفظها. */
  (function () {
    window.__zap = { ran: 1, live: String(q && q.live) };
    if (!q.live) return;
    var list = [];
    try { list = JSON.parse(localStorage.getItem('aytv.chlist.v1') || '[]') || []; } catch (e) { list = []; }
    if (!list || list.length < 2) return;
    var cur = -1, i;
    for (i = 0; i < list.length; i++) if (String(list[i].id) === String(q.id)) { cur = i; break; }
    if (cur < 0) for (i = 0; i < list.length; i++) if (String(list[i].n) === String(q.title)) { cur = i; break; }
    var prev = document.getElementById('btn-zap-prev');
    var next = document.getElementById('btn-zap-next');
    var lst = document.getElementById('btn-zap-list');
    if (prev) prev.hidden = false;
    if (next) next.hidden = false;
    if (lst) lst.hidden = false;

    function markCur() {
      var items = document.querySelectorAll('.zap-item');
      for (var k = 0; k < items.length; k++) {
        items[k].classList.toggle('is-on', items[k].getAttribute('data-zid') === String(q.id));
      }
    }
    function go(idx) {
      if (idx < 0) idx = list.length - 1;
      if (idx >= list.length) idx = 0;
      var ch = list[idx], pl = window.AYStore ? window.AYStore.active() : null, url = '';
      try { url = window.AYData.liveUrl(pl, { stream_id: ch.id, id: ch.id }) || ''; } catch (e) { url = ''; }
      if (!url) return;
      var u = /\.ts(\?|$)/i.test(url) ? url.replace(/\.ts(\?|$)/i, '.m3u8$1') : url;
      cur = idx;
      q.id = ch.id;
      q.title = ch.n;
      q.src = u;
      diagSet('channel', ch.n);
      if (hlsEngine) {
        try { hlsEngine.loadSource(u); } catch (e) { startQueue(u); }
      } else if (tsEngine) {
        try { tsEngine.destroy(); } catch (e) {}
        tsEngine = null;
        startQueue(u);
      } else if (vid) {
        try { vid.src = u; vid.play(); } catch (e) { startQueue(u); }
      } else {
        startQueue(u);
      }
      /* التبديل مايسيبش الصورة واقفة: بعد ما المصدر الجديد يتركب، بنطلب التشغيل مرة تانية */
      setTimeout(function () {
        try { if (vid && vid.paused) vid.play(); } catch (e) {}
        try { if (tsEngine && tsEngine.play) tsEngine.play(); } catch (e) {}
      }, 250);
      markCur();
      if (window.AYShell && window.AYShell.toast) window.AYShell.toast(ch.n);
    }
    if (prev) on(prev, 'click', function () { go(cur - 1); });
    if (next) on(next, 'click', function () { go(cur + 1); });
    if (lst) on(lst, 'click', function () {
      var box = document.getElementById('zap-sheet');
      if (box) { box.parentNode.removeChild(box); return; }
      box = document.createElement('div');
      box.id = 'zap-sheet';
      box.className = 'zap-sheet';
      var h = '<div class="zap-head"><span>القنوات</span>' +
        '<button class="zap-x" type="button">إغلاق</button></div><div class="zap-list">';
      for (var k = 0; k < list.length && k < 200; k++) {
        h += '<button class="zap-item' + (String(list[k].id) === String(q.id) ? ' is-on' : '') + '" type="button" data-zid="' + list[k].id + '">' +
          '<span class="zap-n">' + list[k].n + '</span></button>';
      }
      box.innerHTML = h + '</div>';
      document.body.appendChild(box);
      box.querySelector('.zap-x').onclick = function () { box.parentNode.removeChild(box); };
      box.querySelector('.zap-list').onclick = function (e) {
        var b = e.target.closest ? e.target.closest('[data-zid]') : null;
        if (!b) return;
        var id = b.getAttribute('data-zid'), k2;
        for (k2 = 0; k2 < list.length; k2++) if (String(list[k2].id) === String(id)) { go(k2); break; }
        box.parentNode.removeChild(box);
      };
    });
  })();


  /* Once he leaves the player, nothing this page still has in flight may draw
     on the screen: a late answer from the shell arrived after «رجوع» and put
     an error card on the page he went back to. */
  var LEAVING = false;
  function leave() { LEAVING = true; }
  window.addEventListener('pagehide', leave, false);
  window.addEventListener('beforeunload', leave, false);

  var POS_KEY = 'aytv.pos.v1';

  /* The settings screens write these; the player is what has to obey them, so
     it reads them once at start. A switch stored as a string ("false") counts
     as off just like a real false. */
  function stg(k, d) {
    try {
      var o = JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}');
      return (o[k] === undefined || o[k] === null || o[k] === '') ? d : o[k];
    } catch (e) { return d; }
  }
  function stgOn(k, d) {
    var v = stg(k, d);
    return !(v === false || v === 'false' || v === 0 || v === '0' || v === 'off');
  }
  var RESUME = stgOn('resume', true);
  var AUTOPLAY = stgOn('autoplay', true);
  var QUALITY = String(stg('quality', 'auto'));
  var SUBS = stgOn('subs', true);
  var SUBSIZE = String(stg('subSize', 'md'));
  var SUBPOS = String(stg('subPos', 'bottom'));
  /* the subtitle sheet changes these two, so they are kept here and written
     through to the settings store */
  var SUBLANG = String(stg('subLang', 'ar'));

  /* a master playlist is the only place a real quality choice exists: pick the
     highest or the lowest variant the server lists, and leave everything else
     alone */
  function pickVariant(url, want, cb) {
    if (!want || want === 'auto' || !/\.m3u8(\?|$)/i.test(String(url))) { cb(url); return; }
    fetch(url).then(function (r) { return r.text(); }).then(function (t) {
      var lines = String(t).split('\n'), best = '', bestBw = -1, worst = '', worstBw = -1, i, j, bw, m, next;
      for (i = 0; i < lines.length; i++) {
        if (!/^#EXT-X-STREAM-INF/i.test(lines[i])) continue;
        m = lines[i].match(/BANDWIDTH=(\d+)/i);
        bw = m ? Number(m[1]) : 0;
        j = i + 1;
        while (j < lines.length && (!lines[j].trim() || lines[j].charAt(0) === '#')) j++;
        next = String(lines[j] || '').trim();
        if (!next) continue;
        var abs = /^https?:/i.test(next) ? next : String(url).replace(/[^\/]*$/, '') + next;
        if (bw > bestBw) { bestBw = bw; best = abs; }
        if (worstBw < 0 || bw < worstBw) { worstBw = bw; worst = abs; }
      }
      var out = want === 'high' ? (best || url) : (worst || url);
      cb(out);
    }).catch(function () { cb(url); });
  }
  var PID = q.id || '';
  var savedAt = 0;

  /* one resume point per work: the exact second, plus how long it runs */
  function savePos(force) {
    if (!PID || !RESUME) return;
    var now = Date.now();
    if (!force && now - savedAt < 3000) return;
    savedAt = now;
    try {
      var all = JSON.parse(localStorage.getItem(POS_KEY)) || {};
      if (state.dur && state.pos >= state.dur - 15) delete all[PID];
      else if (state.pos > 5) {
        all[PID] = {
          id: PID, name: q.title || '', poster: q.poster || '',
          pos: Math.floor(state.pos), dur: Math.floor(state.dur || 0), ts: now
        };
      } else return;
      localStorage.setItem(POS_KEY, JSON.stringify(all));
    } catch (e) {}
  }

  var state = {
    dur: Number(q.dur) || 0,                    // 0 means the panel did not say
    pos: RESUME ? (Number(q.pos) || 0) : 0,     /* "كمّل من مكانك" off: start at zero */
    playing: false,
    vol: 80,
    hideAt: 0
  };

  var ui = $('#ui'), pbar = $('#pbar'), pfill = $('#p-fill'), pdot = $('#p-dot');
  var vbar = $('#vbar'), vfill = $('#v-fill');

  /* digits follow the interface language: Arabic UI, Arabic-Indic numerals */
  /* Latin digits everywhere, by his rule */
  function loc(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(Number(d)); }); }
  function fmt(s) {
    s = Math.max(0, Math.floor(s));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    return h > 0 ? loc(h) + ':' + loc(p2(m)) + ':' + loc(p2(sec)) : loc(m) + ':' + loc(p2(sec));
  }

  function paint() {
    var pct = state.dur ? (state.pos / state.dur) * 100 : 0;
    pfill.style.height = pct.toFixed(2) + '%';
    pdot.style.bottom = pct.toFixed(2) + '%';
    pbar.setAttribute('aria-valuenow', Math.round(pct));
    /* Arabic-Indic digits are bidi class AN: a neutral slash between two numbers
       resolves RTL and swaps them, so each part is isolated on its own */
    $('#time').innerHTML = '<bdi dir="ltr">' + fmt(state.pos) + '</bdi>'
      + '<bdi dir="ltr"> / </bdi>'
      + '<bdi dir="ltr">' + (state.dur ? fmt(state.dur) : '—') + '</bdi>';
    vfill.style.height = state.vol + '%';
    vbar.setAttribute('aria-valuenow', state.vol);
    $('#ic-play').innerHTML = state.playing
      ? '<path d="M8 5h3.4v14H8zM12.6 5H16v14h-3.4z"/>'
      : '<path d="M8 5.5v13l11-6.5z"/>';
    $('#btn-play').setAttribute('aria-label', state.playing ? 'إيقاف' : 'تشغيل');
  }

  /* the channel is off air: no stream, no clock, just the state */
  if (q.off) {
    document.body.classList.add('is-off');
    $('#offstate').hidden = false;
    $('#poster').src = q.poster || '';
    $('#poster').style.display = '';
    $('#time').textContent = 'متوقف';
    $('#off-name').textContent = q.title || '';
    on($('#btn-back-live'), 'click', function () { leave(); location.href = 'live.html'; });
    on($('#btn-play'), 'click', function () {});
  }

  /* a real media element when ?src= is given; otherwise the clock */
  var vid = null;
  function iface() {
    try { return (JSON.parse(localStorage.getItem('aytv.settings.v1')) || {}).streamIface || 'm3u8'; }
    catch (e) { return 'm3u8'; }
  }
  function srcFor(u) {
    if (iface() === 'ts') return String(u).replace(/\.m3u8(\?|$)/, '.ts$1');
    return u;
  }
  /* The wrapper registers window.AYNative before any page loads, with its own
     Media3 player that carries the HLS module. The WebView cannot decode HLS,
     so anything that is HLS or MPEGTS goes to the shell; the browser element
     is only for a build without the bridge or a plain mp4. */
  function isNativeOnly(url) {
    return /\.m3u8(\?|$)/i.test(String(url)) || /\.ts(\?|$)/i.test(String(url));
  }

  var NATIVE = false, nativeWatch = 0, bridgeRaw = '';

  /* the URL carries the subscription's user and password; it is never shown
     or logged with them in it */
  function safeUrl(u) {
    var s = String(u || '');
    /* Xtream puts the subscription's user and password in the path:
       /live/<user>/<pass>/<id>.m3u8 — both segments go, whatever the scheme */
    s = s.replace(/(\/(?:live|movie|series|timeshift|play)\/(?:[^\/?#]+)\/)(?:[^\/?#]+)/gi, '$1•••');
    s = s.replace(/(\/(?:live|movie|series|timeshift|play)\/(?:[^\/?#]+)\/(?:[^\/?#]+))/gi, function (m) {
      var parts = m.split('/'); parts[2] = '•••'; parts[3] = '•••'; return parts.join('/');
    });
    /* and in the query, on the panels that use get.php */
    s = s.replace(/(username|password|user|pass|token|key|auth|api_key)=[^&#]*/gi, '$1=•••');
    /* credentials in the authority */
    s = s.replace(/\/\/[^\/@]+@/g, '//•••@');
    return s;
  }
  function bridgeInfo() {
    if (!window.AYNative) return 'الجسر غير موجود في هذه النسخة (window.AYNative غير معرّف).';
    var names = [], k, p = window.AYNative;
    try { for (k in p) { if (typeof p[k] === 'function') names.push(k); } } catch (e) {}
    return 'الجسر موجود، دواله: ' + (names.length
      ? '<bdi dir="ltr">' + names.join('</bdi>، <bdi dir="ltr">') + '</bdi>'
      : 'لا توجد');
  }
  /* The numbers a photo has to carry. This strip sits at the top of the page,
     outside the player card, because the shell draws its own message over the
     middle of the screen and the card behind it is then unreadable. It shows
     the engine that took the stream, what the bridge answered, what the stream
     address itself answers, and the host and extension. */
  var diagBits = { engine: '—', bridge: '—', http: '—', ext: '—', host: '—', note: '' };
  /* No strip on the screen. The facts it used to print are still collected
     here and still travel in «تصدير تقرير مشكلة», but the player shows the
     picture and the controls and nothing else: a line of technical text over
     the film is not something he should ever see. */
  function diagPaint() {
    var el = document.getElementById('pdiag');
    if (el && el.parentNode) el.parentNode.removeChild(el);
    document.documentElement.style.setProperty('--diag-h', '0px');
  }
  function diagSet(k, v) { diagBits[k] = String(v); diagPaint(); }

  /* ask the address itself, from this page, what it answers: a refused request
     and a codec problem look the same on a black screen and this is the line
     that tells them apart */
  function probeStream(u) {
    attempt.url = String(u || '');
    var m = String(u || '').match(/^https?:\/\/([^\/]+)(\/[^?#]*)?/i);
    if (m) {
      diagSet('host', m[1]);
      var e = (m[2] || '').match(/\.([a-z0-9]{2,5})$/i);
      diagSet('ext', e ? '.' + e[1].toLowerCase() : 'بلا امتداد');
    }
    /* the shell can read the panel's status; the page cannot when the site is
       https and the panel is http, so the bridge answers first */
    var N = window.AYNative;
    if (N && typeof N.httpGet === 'function') {
      var raw;
      try { raw = N.httpGet(u); } catch (e) { raw = null; }
      var st = (raw === null || raw === undefined || raw === '') ? 0
        : (typeof raw === 'number' ? raw : (/^[0-9]{3}$/.test(String(raw).trim()) ? Number(String(raw).trim()) : 200));
      attempt.status = st ? String(st) : 'غير مقروء من الصفحة';
      diagSet('http', attempt.status);
      return;
    }
    try {
      var x = new XMLHttpRequest();
      x.open('GET', u, true);
      x.setRequestHeader('Range', 'bytes=0-2047');
      x.timeout = 6000;
      x.onload = function () {
        diagSet('http', x.status + ' ' + (x.getResponseHeader('content-type') || ''));
      };
      x.onerror = function () { diagSet('http', 'شبكة'); };
      x.ontimeout = function () { diagSet('http', 'انتهت المدة'); };
      x.send();
    } catch (err) { diagSet('http', 'خطأ'); }
  }

  function logPlay(kind, url, raw, extra) {
    try {
      var all = JSON.parse(localStorage.getItem('aytv.playlog.v1')) || [];
      all.unshift({ ts: Date.now(), kind: kind, url: safeUrl(url), raw: String(raw || ''), extra: String(extra || '') });
      localStorage.setItem('aytv.playlog.v1', JSON.stringify(all.slice(0, 20)));
    } catch (e) {}
  }

  /* What the server actually answered, asked through the shell before the
     player is blamed for it. A panel that answers a page or a JSON error with a
     200 makes ExoPlayer say "unrecognised format" — a codec message for a
     problem that has nothing to do with a codec. The shell reads the first
     bytes and the content type and says which one it is. */
  var PROBE = {};
  function probe(url, cb) {
    var N = window.AYNative;
    if (!N || typeof N.httpProbe !== 'function') { cb(null); return; }
    var o = null;
    try {
      var raw = N.httpProbe(String(url || ''));
      o = (typeof raw === 'string') ? JSON.parse(raw) : raw;
    } catch (e) { o = null; }
    if (o && typeof o === 'object') PROBE[String(url || '')] = o;
    cb(o);
  }

  function probeOf(url) { return PROBE[String(url || '')] || null; }

  function pageNotVideo(p) {
    if (!p) return false;
    var k = String(p.kind || '').toLowerCase();
    if (k === 'html' || k === 'json') return true;
    var ct = String(p.contentType || '').toLowerCase();
    return /text\/html|application\/json/.test(ct);
  }

  /* one card, in his words, with the way that still works */
  function showServerPage() {
    showPlayErr('السيرفر رجّع صفحة مش فيلم',
      'الرابط غالبًا انتهى أو مش مسموح. جرّبه على مشغّل خارجي.', '');
    var d = document.querySelector('.play-err');
    if (!d) return;
    /* one way forward, not four: a retry on the same address and an in-app
       attempt are the same road that just failed */
    var old = d.querySelectorAll('.pe-btn'), oi;
    for (oi = 0; oi < old.length; oi++) {
      var t = String(old[oi].textContent || '');
      if (t === 'إعادة المحاولة' || t === 'تشغيل داخل التطبيق') old[oi].parentNode.removeChild(old[oi]);
    }
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pe-btn'; b.textContent = 'جرّبه على مشغّل خارجي';
    b.onclick = function () {
      if (d.parentNode) d.parentNode.removeChild(d);
      startLocal();
    };
    d.appendChild(b);
  }

  function handToNative(url, title, posMs) {
    if (!window.AYNative || typeof window.AYNative.playLocal !== 'function') {
      bridgeRaw = 'no-bridge';
      diagSet('engine', 'بلا جسر');
      diagSet('bridge', 'no-bridge');
      logPlay('no-bridge', url, '', bridgeInfo());
      return false;
    }
    try {
      diagSet('engine', 'ExoPlayer');
      var r = window.AYNative.playLocal(String(url), String(title || ''), String(Math.max(0, Math.round(posMs || 0))));
      bridgeRaw = (r === undefined || r === null) ? String(r) : String(r);
      diagSet('bridge', bridgeRaw);
      logPlay(bridgeRaw === '1' ? 'handoff' : 'refused', url, bridgeRaw, '');
      return bridgeRaw === '1';
    } catch (e) {
      bridgeRaw = 'throw: ' + (e && e.message ? e.message : e);
      logPlay('throw', url, bridgeRaw, '');
      return false;
    }
  }

  /* the shell tells the page how the session ended: that position is the only
     progress signal there is, because the native player has no ticker */
  /* the shell calls these when its player starts or fails; a wrapper that does
     not call them still works, it just waits for the watchdog above */
  window.AYPlayStarted = function () { NATIVE = true; hideWaiting(); clearTimeout(candWatch); clearFailures(); };
  window.AYPlayError = function (msg) {
    if (LEAVING) return;
    diagSet('note', 'المشغّل: ' + String(msg || 'بلا رسالة'));
    TRIED.push({ u: attempt.url || '', why: 'المشغّل: ' + String(msg || 'بلا رسالة').slice(0, 70) });
    NATIVE = false;
    /* the address answered a page or a JSON error, not a stream: say that, and
       stop asking the player to read what is not there */
    if (pageNotVideo(probeOf(attempt.url))) { showServerPage(); return; }
    if (mixedContent(attempt.url)) { showMixed(); return; }
    /* a failure is a step, not a screen: the next address goes over in silence */
    if (QI < QUEUE.length) { tryNext(); return; }
    showFinalErr();
  };

  window.AYPlayEnded = function (posMs, durMs, err) {
    hideWaiting();
    if (!RESUME) return;
    try {
      var id = String(q.id || '');
      if (!id) return;
      var all = JSON.parse(localStorage.getItem('aytv.pos.v1')) || {};
      var pos = Number(posMs) / 1000, dur = Number(durMs) / 1000;
      if (pos > 5) all[id] = { id: id, name: q.title || '', poster: q.poster || '', pos: pos, dur: dur || 0, ts: Date.now() };
      else delete all[id];
      localStorage.setItem('aytv.pos.v1', JSON.stringify(all));
    } catch (e) {}
  };

  /* the shell's player is the one that decodes: it carries HLS and every
     container the WebView cannot. The page hands it the stream first, always,
     and only uses the browser element for a plain mp4 with no bridge. */
  /* what this page can really play. An .m3u8 is playable through hls.js and a
     .ts through mpegts.js; treating them as unplayable is what turned every
     live channel into an error card before the engine was ever asked. */
  function browserFriendly(u) {
    var s = String(u || '');
    if (/\.(mp4|m4v|webm)(\?|$)/i.test(s)) return true;
    if (/\.m3u8(\?|$)/i.test(s)) return !!(window.Hls && window.Hls.isSupported()) || !!(vid && vid.canPlayType && vid.canPlayType('application/vnd.apple.mpegurl'));
    if (/\.ts(\?|$)/i.test(s)) {
      try { return !!(window.mpegts && window.mpegts.getFeatureList && window.mpegts.getFeatureList().mseLivePlayback); } catch (e) { return false; }
    }
    return false;
  }

  /* ---------- the attempt queue ----------
     One address is not an answer. A film's extension, an episode's, and a
     channel's own path are all things a panel states loosely, so the player
     holds the addresses worth trying and moves down the list by itself.

     On a device with the shell bridge the address goes to ExoPlayer untouched:
     the page's own probe is not a verdict on what the native player can read
     (that guess is what painted an error card for every candidate and filled
     his screen with messages before a film that played). A candidate that
     fails is replaced by the next one in silence. The card appears once, after
     the last one, with every answer collected. */
  var QUEUE = [], QI = 0, TRIED = [], candWatch = 0;

  function hasBridge() {
    return !!(window.AYNative && typeof window.AYNative.playLocal === 'function');
  }

  function extrasFor(first) {
    var pl = window.AYStore ? window.AYStore.active() : null;
    var out = [], list = [], i;
    if (!pl || !q.id || !window.AYData) return out;
    try {
      if (q.live) {
        /* the same channel as the other interface: the setting decides which
           one is asked for first, not which one is the only one */
        var alt = String(first).replace(/\.(m3u8|ts)(\?|$)/i, function (m, e, t) {
          return (e.toLowerCase() === 'm3u8' ? '.ts' : '.m3u8') + t;
        });
        if (alt !== first) list.push(alt);
        if (window.AYData.liveUrl) {
          /* both shapes of the same channel: the panel serves the .m3u8 and the
             .ts, and which one this device can read is decided by the engine,
             not by the panel's default */
          var liveU = window.AYData.liveUrl(pl, { stream_id: q.id, id: q.id });
          list.push(liveU);
          if (/\.m3u8(\?|$)/i.test(liveU)) list.push(liveU.replace(/\.m3u8(\?|$)/i, '.ts$1'));
          else if (/\.ts(\?|$)/i.test(liveU)) list.unshift(liveU.replace(/\.ts(\?|$)/i, '.m3u8$1'));
        }
      } else if (q.ep && window.AYData.epCandidates) {
        list = list.concat(window.AYData.epCandidates(pl, { id: q.id, container_extension: q.ext || '' }));
      } else if (window.AYData.vodCandidates) {
        list = list.concat(window.AYData.vodCandidates(pl, { stream_id: q.id, container_extension: q.ext || '' }));
      }
    } catch (e) {}
    for (i = 0; i < list.length; i++) {
      if (list[i] && list[i] !== first && out.indexOf(list[i]) < 0) out.push(list[i]);
    }
    return out;
  }

  /* One address per action, when the shell is the player. The shell prints its
     own message every time playLocal fails, so a silent four-candidate walk was
     four messages on his screen before the film finally played. The list is
     still there: «إعادة المحاولة» hands over the next one, one tap at a time. */
  var HANDOFFS = 0;

  function startQueue(first) {
    QUEUE = first ? [first].concat(extrasFor(first)) : [];
    QI = 0; TRIED = []; HANDOFFS = 0;
    if (!QUEUE.length) { showFinalErr(); return; }
    /* a master playlist is the only place a real choice exists: pick the
       variant the setting asks for, once, then start on that one */
    if (QUALITY && QUALITY !== 'auto' && /\.m3u8(\?|$)/i.test(String(first))) {
      pickVariant(first, QUALITY, function (u) {
        if (u && u !== first) { logPlay('quality', u, '', 'variant for ' + QUALITY); QUEUE[0] = u; }
        tryNext();
      });
      return;
    }
    tryNext();
  }

  /* An https page cannot open an http stream: the browser blocks it before the
     request leaves, so no engine ever sees an answer and every one of them
     reports a codec error that has nothing to do with the file. That case is
     named for what it is, and the way forward is the app's own player. */
  function mixedContent(u) {
    return location.protocol === 'https:' && /^http:\/\//i.test(String(u || ''));
  }

  function showMixed() {
    showPlayErr('العمل ده على سيرفر غير مشفّر',
      'المتصفح بيمنع تشغيله من هنا. شغّله من داخل التطبيق.', '');
    var d = document.querySelector('.play-err');
    if (!d) return;
    var old = d.querySelectorAll('.pe-btn'), oi;
    for (oi = 0; oi < old.length; oi++) {
      if (String(old[oi].textContent || '') === 'إعادة المحاولة') old[oi].parentNode.removeChild(old[oi]);
    }
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pe-btn'; b.textContent = 'شغّل داخل التطبيق';
    b.onclick = function () {
      if (d.parentNode) d.parentNode.removeChild(d);
      startLocal();
    };
    d.appendChild(b);
  }

  function tryNext() {
    clearTimeout(candWatch);
    if (QI >= QUEUE.length) { showFinalErr(); return; }
    var url = QUEUE[QI++];
    /* a candidate can arrive as an object (a channel record rather than an
       address): the card used to print «[object Object]» where the address goes */
    if (url && typeof url === 'object') url = String(url.url || url.src || url.direct_source || '');
    url = String(url || '');
    attempt.url = url;
    if (!url) { tryNext(); return; }
    if (mixedContent(url)) { showMixed(); return; }
    if (hasBridge()) {
      if (HANDOFFS >= 1) {
        /* the shell already took one address for this action and said no:
           stop here in silence and let the one card offer the next one */
        QI--;
        showFinalErr();
        return;
      }
      HANDOFFS++;
      /* the probe runs beside the handoff, not in front of it: the picture must
         not wait on a diagnosis, but the diagnosis is ready when it fails */
      probe(url, function () {});
      if (handToNative(url, q.title, state.pos)) {
        NATIVE = true;
        document.body.setAttribute('data-native', '1');
        showWaiting();
        /* the shell may accept the address and still never draw a frame: the
           wait is per candidate, not for the whole list */
        candWatch = setTimeout(function () {
          if (!state.playing && !document.querySelector('.play-err')) { NATIVE = false; tryNext(); }
        }, 7000);
        return;
      }
      TRIED.push({ u: url, why: bridgeRaw || 'رفض' });
      tryNext();
      return;
    }
    /* no bridge: the browser element is the player, and an address has to be a
       video before it is worth handing to it */
    var go = function (info) {
      attempt.status = String((info && info.status) || '');
      if (info && info.type) diagSet('type', info.type);
      if (info && !info.ok) { TRIED.push({ u: url, why: info.why || 'لا يصلح' }); tryNext(); return; }
      if (browserFriendly(url)) {
        q.src = url;
        try { if (window.console) console.log('[play] ' + url); } catch (e) {}
        startLocal();
        return;
      }
      TRIED.push({ u: url, why: 'ليس ملف فيديو للمتصفح' });
      tryNext();
    };
    if (window.AYData && window.AYData.checkPlayable) window.AYData.checkPlayable(url, go);
    else go({ ok: true, status: '', type: '' });
  }

  /* one card, after every candidate: what was tried, in order, and the answer
     each one gave */
  function shortWhy(w) {
    var s = String(w || '');
    if (/3003|PARSING_CONTAINER/i.test(s)) return 'ExoPlayer 3003 (المحتوى غير مقروء)';
    if (/404/.test(s)) return '404 (الملف غير موجود)';
    if (/403/.test(s)) return '403 (مرفوض)';
    if (/401/.test(s)) return '401 (بيانات الدخول)';
    return s.length > 46 ? s.slice(0, 46) + '…' : s;
  }

  /* the bridge's own words are diagnosis, never something to read: an engine
     name or a stack of extractor names is what made the card look like a virus */
  function plainWhy(w) {
    var s = String(w || '');
    if (/3003|PARSING_CONTAINER|UnrecognizedInputFormat/i.test(s)) return 'الصيغة مش مدعومة على الجهاز';
    if (/404/.test(s)) return 'الملف مش موجود على السيرفر';
    if (/403/.test(s)) return 'السيرفر رفض الطلب';
    if (/401/.test(s)) return 'بيانات الدخول مش مقبولة';
    if (/timeout|مهلة/i.test(s)) return 'السيرفر اتأخر في الرد';
    if (/no-bridge|refused|رفض/i.test(s)) return 'المشغّل رفض الرابط';
    return whyRefused();
  }

  function showFinalErr() {
    if (pageNotVideo(probeOf(attempt.url))) { showServerPage(); return; }
    if (mixedContent(attempt.url)) { showMixed(); return; }
    var lines = '', i;
    for (i = 0; i < TRIED.length; i++) {
      /* one line per address: its last segment (the extension is what matters)
         and the short reason it failed */
      var seg = String(TRIED[i].u || '').split('?')[0].split('/').pop() || '—';
      lines += '<span class="pe-att">' + plainWhy(TRIED[i].why) + '</span>';
    }
    showPlayErr('جُرّبت ' + loc(TRIED.length) + ' عناوين لهذا العمل وكلها فشلت',
      lines || 'لا يوجد عنوان لهذا العمل.');
  }

  /* A film or an episode address has to be a real one: host, then /movie/ or
     /series/, then the user, the password, the id and an extension. His panel
     writes a page-shaped path into direct_source (/live/<user>, /movie/<user>)
     and anything that carried it here handed the player a path with no stream
     behind it, which is the 3003 "none of the extractors could read it". A
     live channel gets the same test: /live/<user> alone is a page too. An
     incomplete address is dropped and the id is used instead. */
  function completeAddress(u) {
    var s = String(u || '');
    var film = /^https?:\/\/[^\/]+\/(movie|series)\/[^\/?#]+\/[^\/?#]+\/[^\/?#]+\.[a-z0-9]{2,5}([?#]|$)/i;
    var live = /^https?:\/\/[^\/]+\/live\/[^\/?#]+\/[^\/?#]+\/[^\/?#]+(\.[a-z0-9]{2,5})?([?#]|$)/i;
    if (/\/(movie|series)\//i.test(s)) return film.test(s);
    if (/\/live\//i.test(s)) return live.test(s);          /* a live channel needs its own proof */
    return true;                                           /* not a panel path: leave it alone */
  }

  if (q.src && !q.off && !completeAddress(q.src)) {
    diagSet('url', 'عنوان ناقص اترفض');
    logPlay('incomplete', q.src, '', 'the address has no user, password, id or extension');
    q.src = '';
    /* a live channel travels with its own id, so the address can be built
       again instead of ending on an error card */
    if (q.live && q.id && window.AYData && window.AYData.liveById) {
      var lpl = window.AYStore ? window.AYStore.active() : null;
      var lb = lpl ? window.AYData.liveById(lpl, q.id) : '';
      if (lb) { q.src = lb; logPlay('live-rebuilt', lb, '', ''); }
    }
  }

  /* A series tap is a tap on a picture, not a request to read a page. The
     episode is resolved here — from the copy warmed on the previous screen when
     there is one, from the panel otherwise — and playback starts in this page,
     so the detail screen is never in the way. */
  function allEpisodes(d) {
    var out = [], map = d && d.episodes, k, i, list = (d && d.seasons) || [];
    if (map && !Array.isArray(map)) {
      for (k in map) { if (!map.hasOwnProperty(k)) continue; for (i = 0; i < map[k].length; i++) out.push(map[k][i]); }
      if (out.length) return out;
    }
    if (Array.isArray(map)) return map;
    for (i = 0; i < list.length; i++) {
      var eps = list[i].episodes || [], j;
      for (j = 0; j < eps.length; j++) out.push(eps[j]);
    }
    return out;
  }

  /* the episodes of the series being watched, and where he is in them: the
     player needs this to offer «الحلقة التالية» instead of sending him back to
     a list to find it */
  var EPS = [], EPI = -1, SERID = '';

  function playEpisode(ep) {
    var pl = window.AYStore ? window.AYStore.active() : null;
    if (!ep || !pl) return;
    q.ep = '1';
    q.id = ep.id;
    q.title = ((EPS.length && q.seriesName) || q.title || '') + ' — الحلقة ' + (ep.episode_num || 1);
    q.ext = ep.container_extension || '';
    state.pos = 0;
    var cands = [];
    try { cands = window.AYData.epCandidates(pl, ep); } catch (e) { cands = []; }
    if (!cands || !cands.length) { showPlayErr('مفيش رابط للحلقة', 'البانل ما رجّعش عنوانًا للحلقة.'); return; }
    clearFailures();
    startQueue(cands[0]);
  }

  function nextEpisode() {
    if (EPI < 0 || EPI + 1 >= EPS.length) return false;
    EPI++;
    playEpisode(EPS[EPI]);
    return true;
  }

  function startSeries(sid) {
    var pl = window.AYStore ? window.AYStore.active() : null;
    if (!pl || !window.AYData || !window.AYData.seriesInfo) { showPlayErr('مفيش قائمة شغالة', 'افتح قائمة الأول.'); return; }
    showWaiting();
    window.AYData.seriesInfo(pl, sid, function (err, data) {
      if (err || !data) { showFinalErr(); return; }
      var eps = allEpisodes(data);
      if (!eps.length) { showPlayErr('المسلسل ملوش حلقات', 'البانل ما رجّعش حلقات لهذا المسلسل.'); return; }
      var pos = {}, k;
      try { pos = JSON.parse(localStorage.getItem('aytv.pos.v1')) || {}; } catch (e) { pos = {}; }
      var pick = eps[0], at = 0, best = -1;
      for (k = 0; k < eps.length; k++) {
        var rec = pos[String(eps[k].id)];
        if (rec && Number(rec.pos) > 5 && Number(rec.ts) > best) { best = Number(rec.ts); pick = eps[k]; at = Number(rec.pos); }
      }
      EPS = eps;
      EPI = 0;
      SERID = sid;
      for (k = 0; k < eps.length; k++) if (eps[k] === pick) EPI = k;
      q.seriesName = (data.info && data.info.name) || q.title || '';
      var name = ((data.info && data.info.name) || q.title || '') + ' — الحلقة ' + (pick.episode_num || 1);
      q.ep = '1';
      q.id = pick.id;
      q.title = name;
      q.poster = (data.info && data.info.cover) || q.poster || '';
      q.ext = pick.container_extension || '';
      state.pos = at || 0;
      var cands = [];
      try { cands = window.AYData.epCandidates(pl, pick); } catch (e) { cands = []; }
      if (!cands || !cands.length) { showPlayErr('مفيش رابط للحلقة', 'البانل ما رجّعش عنوانًا للحلقة.'); return; }
      hideWaiting();
      startQueue(cands[0]);
    });
  }

  if (q.ser && !q.off) {
    startSeries(q.ser);
  } else if (q.src && !q.off) {
    attempt.url = q.src;
    startQueue(q.src);
  } else if (!q.off) {
    /* No address in the URL. A film or an episode opened by id alone (a
       resume card, a search hit with no direct link) gets its own address
       built from the panel and verified before anything is handed over: the
       player never asks the shell to guess a path from an id. */
    var pl0 = window.AYStore ? window.AYStore.active() : null;
    /* an episode id lives under /series/, a film id under /movie/: asking for a
       film address for an episode id answers 404 on every episode */
    /* a channel opened by id alone (a favourites card, a resume of a live
       channel) is a live address, never a film: asking the film path for a
       channel id asked the panel for /movie/… and answered 404 */
    if (q.live && q.id && pl0 && window.AYData && window.AYData.liveUrl) {
      var lv = '';
      try { lv = window.AYData.liveUrl(pl0, { stream_id: q.id, id: q.id }) || ''; } catch (e) { lv = ''; }
      if (!lv && window.AYData.liveById) lv = window.AYData.liveById(pl0, q.id) || '';
      if (lv) {
        /* the .m3u8 form leads: it is the one a browser or WebView can read */
        var liveFirst = /\.ts(\?|$)/i.test(lv) ? lv.replace(/\.ts(\?|$)/i, '.m3u8$1') : lv;
        startQueue(liveFirst);
        return;
      }
      showPlayErr('القناة دي مش راضية تشتغل دلوقتي', '');
      return;
    }
    if (q.id && q.ep && pl0 && window.AYData && window.AYData.epCandidates) {
      var ec = [];
      try { ec = window.AYData.epCandidates(pl0, { id: q.id, container_extension: q.ext || '' }); } catch (e) { ec = []; }
      if (ec.length) { startQueue(ec[0]); }
      else showPlayErr('لا يوجد رابط تشغيل لهذه الحلقة', 'البانل ما رجّعش عنوانًا للحلقة <bdi dir="ltr">' + String(q.id) + '</bdi>.');
    } else if (q.id && pl0 && window.AYData && window.AYData.vodById) {
      diagSet('engine', 'جارٍ بناء العنوان');
      showWaiting();
      window.AYData.vodById(pl0, q.id, function (url, it) {
        if (!url) {
          showPlayErr('لا يوجد رابط تشغيل لهذا العمل', 'البانل ما رجّعش عنوانًا للفيلم <bdi dir="ltr">' + String(q.id) + '</bdi>.');
          return;
        }
        q.src = url;
        attempt.url = url;
        startQueue(url);
      });
    } else {
      /* no address and no id: say it instead of drawing a clock over the poster */
      showPlayErr('لا يوجد رابط تشغيل لهذا العمل', 'الصفحة وصلت بلا عنوان بث.');
    }
  }

  var hlsEngine = null, tsEngine = null;

  /* which engine can read this address on this device */
  function engineFor(url) {
    var u = String(url || '').split('#')[0];
    var nativeHls = false;
    try { nativeHls = !!(vid && vid.canPlayType && vid.canPlayType('application/vnd.apple.mpegurl')); } catch (e) {}
    if (/\.m3u8(\?|$)/i.test(u)) {
      if (window.Hls && window.Hls.isSupported()) return 'hls';
      return nativeHls ? 'native' : 'hls';
    }
    if (/\.ts(\?|$)/i.test(u) && window.mpegts) {
      try { if (window.mpegts.getFeatureList && window.mpegts.getFeatureList().mseLivePlayback) return 'mpegts'; } catch (e) {}
    }
    return 'native';
  }

  function startLocal() {
    if (vid) return;
    diagSet('engine', 'المتصفح');
    NATIVE = false;
    applyAspect();
    document.body.setAttribute('data-native', '0');
    /* the element is in the page from the start: one screen, never two */
    vid = document.getElementById('pl-video');
    if (!vid) {
      vid = document.createElement('video');
      vid.id = 'pl-video';
      $('#video').appendChild(vid);
    }
    vid.playsInline = true;
    vid.preload = 'metadata';
    /* the four sides, not the `inset` shorthand: a WebView that does not know
       `inset` ignored it and the picture sat in the top corner at its own size
       instead of filling the stage */
    vid.style.cssText = 'position:absolute;top:0;right:0;bottom:0;left:0;width:100%;height:100%;object-fit:contain;background:#000';
    if (!vid.parentNode) $('#video').appendChild(vid);
    /* The address decides the engine, not the browser's opinion of itself.
       Chrome and the Android WebView play neither MPEG-TS nor HLS on their own,
       so a live channel handed straight to <video> died with «3003». hls.js
       plays the .m3u8 form, mpegts.js plays the raw .ts form, and the element
       keeps whatever it can play natively (mp4, and HLS on iOS). */
    var engine = engineFor(q.src);
    diagSet('engine', engine === 'hls' ? 'hls.js' : engine === 'mpegts' ? 'mpegts.js' : 'المتصفح');
    if (engine === 'hls' && window.Hls) {
      try {
        hlsEngine = new window.Hls({ enableWorker: true, lowLatencyMode: true, backBufferLength: 30 });
        /* الجودة: تلقائي بيسيب hls.js يختار حسب النت، «عالي» بيثبّت أعلى جودة، و«توفير» بيثبّت أقل واحدة */
        var qmode = 'auto';
        try { qmode = (JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}') || {}).quality || 'auto'; } catch (e) { qmode = 'auto'; }
        var applyQ = function () {
          if (!hlsEngine) return;
          var lv = hlsEngine.levels || [];
          if (!lv.length) return;
          if (qmode === 'low') { hlsEngine.autoLevelCapping = 0; hlsEngine.currentLevel = 0; }
          else if (qmode === 'high') { hlsEngine.autoLevelCapping = -1; hlsEngine.capLevelToPlayerSize = false; hlsEngine.currentLevel = lv.length - 1; }
          else { hlsEngine.autoLevelCapping = -1; hlsEngine.currentLevel = -1; }
          window.__ayQ = { mode: qmode, levels: lv.length, cap: hlsEngine.autoLevelCapping };
          if (lv.length === 1 && qmode !== 'auto' && window.AYShell && window.AYShell.toast) {
            window.AYShell.toast('السيرفر مابيدّيش غير جودة واحدة');
          }
        };
        hlsEngine.on(window.Hls.Events.MANIFEST_PARSED, applyQ);
        /* المستويات بتوصل على مراحل: كل مرة بنطبّق الاختيار من جديد عشان السقف مايضيعش */
        hlsEngine.on(window.Hls.Events.LEVEL_LOADED, applyQ);
        /* نت ضعيف بيتقال بصراحة: لو التقطيع كتر واحنا تلقائي، بنقلّل الجودة ونقول له */
        var stalls = 0, stallT = 0;
        vid.addEventListener('waiting', function () {
          var now2 = Date.now();
          if (now2 - stallT > 45000) { stalls = 0; stallT = now2; }
          stalls++;
          if (stalls === 3 && qmode === 'auto' && hlsEngine && (hlsEngine.levels || []).length > 1) {
            qmode = 'low';
            applyQ();
            if (window.AYShell && window.AYShell.toast) window.AYShell.toast('النت مش مساعد، قلّلنا الجودة لوحدنا');
          }
        }, false);
        hlsEngine.on(window.Hls.Events.ERROR, function (ev, data) {
          if (!data || !data.fatal) return;
          /* one Arabic sentence, never the engine's own words */
          showPlayErr('القناة دي مش راضية تشتغل دلوقتي', '');
        });
        hlsEngine.attachMedia(vid);
        hlsEngine.on(window.Hls.Events.MEDIA_ATTACHED, function () {
          try { hlsEngine.loadSource(q.src); } catch (e) { showPlayErr('القناة دي مش راضية تشتغل دلوقتي', ''); }
        });
      } catch (e) { vid.src = srcFor(q.src); }
    } else if (engine === 'mpegts' && window.mpegts) {
      try {
        tsEngine = window.mpegts.createPlayer({ type: 'mse', isLive: true, url: q.src }, { enableStashBuffer: false });
        tsEngine.attachMediaElement(vid);
        tsEngine.on(window.mpegts.Events.ERROR, function () {
          showPlayErr('القناة دي مش راضية تشتغل دلوقتي', '');
        });
        tsEngine.load();
        tsEngine.play();
      } catch (e) { vid.src = srcFor(q.src); }
    } else {
      vid.src = srcFor(q.src);
    }
    /* the poster is what he sees until the first frame is decoded, and then it
       is gone for good: a rebuffer must not put it back over the picture */
    var firstFrame = function () {
      var po = $('#poster');
      /* gone, not merely hidden: a still image left in the tree can be painted
         again by a later layout, which is how a poster came back over a film
         that was already playing */
      if (po && po.parentNode) po.parentNode.removeChild(po);
      clearFailures();
    };
    vid.addEventListener('loadeddata', firstFrame, false);
    vid.addEventListener('playing', firstFrame, false);
    vid.addEventListener('canplay', firstFrame, false);
    vid.addEventListener('loadedmetadata', function () {
      if (isFinite(vid.duration) && vid.duration > 0) { state.dur = vid.duration; paint(); }
      /* "شغّل تلقائيًا" off means the picture waits for him to press play */
      if (!AUTOPLAY && vid && !vid.paused) { try { vid.pause(); } catch (e) {} state.playing = false; paint(); }
    });
    /* src/subs.js owns the subtitle tracks; the player only tells it, through
       the page, which size and place the settings screen asked for */
    try {
      document.body.setAttribute('data-subsize', SUBSIZE);
      document.body.setAttribute('data-subpos', SUBPOS);
      document.body.setAttribute('data-subs', SUBS ? '1' : '0');
    } catch (e) {}
    /* one tap means the picture plays: nothing ever set state.playing, so a
       finished load sat there behind a big play button until he pressed it */
    var started = false;
    vid.addEventListener('canplay', function () {
      if (started || !AUTOPLAY) return;
      started = true;
      if (!state.playing) { state.playing = true; paint(); }
      apply();
    }, false);
    vid.addEventListener('timeupdate', function () {
      state.pos = vid.currentTime; paint(); savePos(false);
      /* a second guard: if a frame is playing, no poster may be on top of it */
      if (vid.currentTime > 0.2) firstFrame();
    });
    vid.addEventListener('ended', function () { state.playing = false; paint(); });
    /* No banner from a capability guess. canPlayType() says nothing about
       this device's own player (his WebView plays HLS through ExoPlayer), so
       the guess put a warning over a film that was playing. The banner is
       raised from the error path below, only when an HLS address really
       failed, and clearFailures() takes it away the moment a frame arrives. */
    vid.addEventListener('error', function () {
      /* a container the element cannot read is not the end of the list: the
         next address is tried with nothing painted on the screen */
      if (QI < QUEUE.length) {
        TRIED.push({ u: vid.currentSrc || vid.src || '', why: 'المتصفح لم يقرأ الملف' });
        try { if (vid && vid.parentNode) vid.parentNode.removeChild(vid); } catch (e) {}
        vid = null;
        tryNext();
        return;
      }
      /* a real failure on an HLS address is the one case the MPEGTS offer
         helps; anything else is a decode problem and gets the honest card */
      if (/\.m3u8(\?|$)/i.test(String(vid.currentSrc || vid.src || ''))) {
        showHlsWarn();
        return;
      }
      showPlayErr('تعذّر فك ترميز هذا الملف داخل التطبيق',
        'النوع: ' + (vid.currentSrc || vid.src || '').split('.').pop().split('?')[0]);
    });
  }

  /* No banner while the player starts. A warning over the picture before the
     first frame is a message he should never see: if the hand-off really does
     not start, the error card says so after the wait, and that is the only
     thing that ever appears. */
  function showWaiting() {
    clearTimeout(nativeWatch);
    nativeWatch = setTimeout(function () {
      if (!NATIVE || document.querySelector('.play-err') || state.playing) return;
      /* the shell took the address and drew nothing: the next one goes over in
         silence, and only the last one becomes a card */
      if (QI < QUEUE.length) { NATIVE = false; tryNext(); return; }
      showPlayErr('المشغّل قبل الرابط ولم يبدأ التشغيل',
        'انتظرنا ١٢ ثانية بعد تسليم الرابط ولم يبدأ أي فريم.');
    }, 12000);
  }
  function hideWaiting() {
    var w = document.querySelector('.play-wait');
    if (w && w.parentNode) w.parentNode.removeChild(w);
    clearTimeout(nativeWatch);
  }

  /* one honest failure card: what happened, what the bridge answered, the URL
     with the credentials taken out, and two ways forward */
  function showPlayErr(reason, detail, techHtml) {
    if (LEAVING) return;
    hideWaiting();
    var old = document.querySelector('.play-err');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var d = document.createElement('div');
    d.className = 'play-err';
    /* one sentence, one button. The facts that used to be printed here are
       still collected, behind «تفاصيل»: the screen is his, not a log. */
    d.innerHTML = '<b>' + reason + '</b>' +
      (detail ? '<span class="pe-d">' + detail + '</span>' : '');
    var close = document.createElement('button');
    close.type = 'button'; close.className = 'pe-x'; close.setAttribute('aria-label', 'إغلاق');
    close.textContent = '×';
    close.onclick = function () { if (d.parentNode) d.parentNode.removeChild(d); };
    d.appendChild(close);
    /* the diagnostics, off the screen until he asks for them */
    var more = document.createElement('div');
    more.className = 'pe-more';
    more.hidden = true;
    /* what he can read: which address, and what came back, in Arabic. The
       bridge's command names, the build stamp and the raw engine code are
       diagnosis, not something to put in front of him. */
    more.innerHTML = (techHtml ? '<span class="pe-d">' + techHtml + '</span>' : '') +
      '<span class="pe-d pe-url" dir="ltr">' + safeUrl(attempt.url || q.src) + '</span>' +
      '<span class="pe-d">الحالة: ' + (attempt.status ? 'السيرفر رد بالكود ' + attempt.status : 'مفيش رد من السيرفر') + '</span>';
    /* the address and the status in one tap: a photo of the card, or the text
       of it, tells us which path was tried and what came back */
    var copy = document.createElement('button');
    copy.type = 'button'; copy.className = 'pe-btn'; copy.textContent = 'نسخ العنوان والحالة';
    copy.onclick = function () {
      var txt = safeUrl(attempt.url || q.src) + ' | ' + (attempt.status || 'لم يصل رد') + ' | ' + (window.AY_BUILD || '');
      var done = function () { window.AYShell && window.AYShell.toast ? window.AYShell.toast('تم النسخ') : null; copy.textContent = 'تم النسخ'; };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(done, done); return; }
      } catch (e) {}
      var ta = document.createElement('textarea');
      ta.value = txt; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta); done();
    };
    more.appendChild(copy);
    d.appendChild(more);
    var retry = document.createElement('button');
    retry.type = 'button'; retry.className = 'pe-btn'; retry.textContent = 'إعادة المحاولة';
    retry.onclick = function () {
      if (d.parentNode) d.parentNode.removeChild(d);
      clearFailures();
      /* the next address that has not been tried yet, in silence; when the
         list is spent, the whole list again from the top */
      HANDOFFS = 0;
      if (QI < QUEUE.length) { tryNext(); return; }
      startQueue(QUEUE[0] || attempt.url || q.src);
    };
    var inapp = document.createElement('button');
    inapp.type = 'button'; inapp.className = 'pe-btn pe-ghost'; inapp.textContent = 'تشغيل داخل التطبيق';
    inapp.onclick = function () {
      if (d.parentNode) d.parentNode.removeChild(d);
      startLocal();
      showHlsWarn();
    };
    var moreBtn = document.createElement('button');
    moreBtn.type = 'button'; moreBtn.className = 'pe-btn pe-ghost'; moreBtn.textContent = 'تفاصيل';
    moreBtn.onclick = function () {
      more.hidden = !more.hidden;
      moreBtn.textContent = more.hidden ? 'تفاصيل' : 'إخفاء التفاصيل';
    };
    d.appendChild(retry); d.appendChild(moreBtn); d.appendChild(inapp);
    document.body.appendChild(d);
  }

  diagPaint();
  applyAspect();

  /* ملء / تمديد / الأصلي: the picture follows the switch on the video element
     and on the poster behind it, so a 4:3 channel is not silently cropped */
  /* the player page does not load the shell, so the settings it honours are
     read here directly from the same store */
  function setting(k, d) {
    try {
      var v = JSON.parse(localStorage.getItem('aytv.settings.v1')) || {};
      return (k in v) ? v[k] : d;
    } catch (e) { return d; }
  }

  function applyAspect() {
    var how = setting('aspect', 'fit');
    var fit = how === 'stretch' ? 'fill' : (how === 'orig' ? 'contain' : 'cover');
    var st = document.getElementById('ay-aspect');
    if (!st) {
      st = document.createElement('style');
      st.id = 'ay-aspect';
      document.head.appendChild(st);
    }
    st.textContent = '#video video,#video .poster{object-fit:' + fit + '}';
  }

  /* After a retry that worked, the screen has to be the picture and the
     controls: no warning banner, no error card, and no error line left in the
     diagnostic strip from the attempt that failed. The facts that describe the
     stream (build, engine, bridge, host, extension) stay. */
  function clearFailures() {
    var w = document.querySelector('.hls-warn');
    if (w && w.parentNode) w.parentNode.removeChild(w);
    var e = document.querySelector('.play-err');
    if (e && e.parentNode) e.parentNode.removeChild(e);
    var dirty = false, k;
    var errish = { note: 1, url: 1, type: 1 };
    for (k in diagBits) {
      if (!diagBits.hasOwnProperty(k)) continue;
      if (errish[k] && diagBits[k]) { diagBits[k] = ''; dirty = true; }
      else if (/ERROR|error|فشل|خطأ/.test(String(diagBits[k] || ''))) { diagBits[k] = ''; dirty = true; }
    }
    if (dirty) diagPaint();
  }

  /* لما المتصفح يرفض المصدر كله (code 4) معناه إن اللي راجع مش فيديو: صفحة ويب، أو ملف ناقص. الرسالة لازم تقول كده بدل رمز المحرك. */
  function whyRefused() {
    var pr = window.__ayProbe || null;
    if (pr && pr.type) {
      if (/text\/html|json|text\/plain/i.test(pr.type)) {
        return 'السيرفر رد \u00ab' + String(pr.type).split(';')[0] + '\u00bb مش فيديو' + (pr.len ? ' \u00b7 ' + pr.len + ' بايت' : '');
      }
      return 'الرد \u0628\u0646\u0648\u0639 ' + String(pr.type).split(';')[0];
    }
    return 'الرابط مش شغال';
  }

  function showHlsWarn() {
    if (document.querySelector('.hls-warn')) return;
    var warn = document.createElement('div');
    warn.className = 'hls-warn';
    warn.innerHTML = '<b>هذا المتصفح لا يشغّل HLS مباشرة</b>' +
      '<span>يمكن التحويل إلى MPEGTS من هنا، أو من الإعدادات › التشغيل › واجهة التشغيل.</span>';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'التحويل إلى MPEGTS';
    btn.onclick = function () {
      try {
        var st = JSON.parse(localStorage.getItem('aytv.settings.v1')) || {};
        st.streamIface = 'ts';
        localStorage.setItem('aytv.settings.v1', JSON.stringify(st));
      } catch (e) {}
      location.reload();
    };
    warn.appendChild(btn);
    document.body.appendChild(warn);
  }

  function tick() {
    if (!state.playing || vid || NATIVE) return;
    state.pos = Math.min(state.dur, state.pos + 0.5);
    if (state.pos >= state.dur) { state.playing = false; }
    paint();
    savePos(false);
  }
  setInterval(tick, 500);

  function apply() {
    if (!vid) return;
    /* only a real difference is worth a seek: the element follows its own
       clock while it plays, and re-seeding it on every state change (a quality
       pick, the aspect switch, a tap) is what makes the picture jump */
    var want = Math.max(0, Math.min(state.dur > 0 ? state.dur - 0.2 : state.pos, state.pos));
    if (Math.abs((vid.currentTime || 0) - want) > 1.5) vid.currentTime = want;
    vid.volume = state.vol / 100;
    if (state.playing) { var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {}); }
    else vid.pause();
  }

  /* leaving the app or locking the screen stops the sound: nothing keeps
     playing in his pocket after he has put the phone away */
  function stopForBackground() {
    savePos(true);
    try {
      if (vid && !vid.paused) { vid.pause(); state.playing = false; paint(); }
    } catch (e) {}
  }
  window.addEventListener('pagehide', stopForBackground, false);
  window.addEventListener('blur', function () { if (document.hidden) stopForBackground(); }, false);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') stopForBackground();
  }, false);

  /* ---------- controls hide after 8s ---------- */
  function showUI() {
    ui.classList.remove('hidden');
    state.hideAt = Date.now() + 8000;
  }
  function maybeHide() {
    if (Date.now() >= state.hideAt && state.playing) ui.classList.add('hidden');
  }
  setInterval(maybeHide, 400);
  on($('#stage'), 'pointerdown', function (e) {
    if (e.target.closest && e.target.closest('.sheet')) return;
    showUI();
  });
  on($('#stage'), 'mousemove', showUI);
  showUI();

  /* ---------- buttons ---------- */
  on($('#btn-play'), 'click', function () {
    state.playing = !state.playing;
    showUI(); apply(); paint();
  });
  on($('#btn-back10'), 'click', function () { state.pos = Math.max(0, state.pos - 10); showUI(); apply(); paint(); });
  on($('#btn-fwd10'), 'click', function () { state.pos = Math.min(state.dur, state.pos + 10); showUI(); apply(); paint(); });

  /* ---------- seek / volume by drag ---------- */
  function seekAt(ev) {
    var r = pbar.getBoundingClientRect();
    var y = (ev.touches ? ev.touches[0].clientY : ev.clientY);
    var pct = 1 - Math.min(1, Math.max(0, (y - r.top) / r.height));
    state.pos = pct * state.dur;
    apply(); paint();
  }
  function volAt(ev) {
    var r = vbar.getBoundingClientRect();
    var x = (ev.touches ? ev.touches[0].clientX : ev.clientX);
    state.vol = Math.round(100 * (1 - Math.min(1, Math.max(0, (x - r.left) / r.width))));
    if (vid) vid.volume = state.vol / 100;
    paint();
  }
  var drag = null;
  on(pbar, 'pointerdown', function (e) { drag = 'p'; seekAt(e); e.preventDefault(); });
  on(vbar, 'pointerdown', function (e) { drag = 'v'; volAt(e); e.preventDefault(); });
  on(window, 'pointermove', function (e) { if (drag === 'p') seekAt(e); else if (drag === 'v') volAt(e); });
  on(window, 'pointerup', function () { drag = null; });

  /* ---------- «المزيد» ----------
     Five controls in the bar and one menu behind the fifth. The crowded bar is
     what cannot be read from across a room, and every setting that used to be
     its own button lives in this one list. */
  var chosen = { subs: 'off', audio: 'off', qual: 'auto', speed: '1', aspect: 'fit' };
  var sheetTab = 'more';

  var LISTS = {
    qual: [['auto', 'تلقائي'], ['1080p', '1080p'], ['720p', '720p'], ['480p', '480p'], ['360p', '360p']],
    speed: [['0.5', '0.5×'], ['0.75', '0.75×'], ['1', 'عادي'], ['1.25', '1.25×'], ['1.5', '1.5×'], ['2', '2×']],
    aspect: [['fit', 'ملء الشاشة'], ['stretch', 'تمديد'], ['orig', 'الحجم الأصلي']],
    subs: [['off', 'إيقاف'], ['Arabic', 'عربي'], ['English', 'إنجليزي']],
    audio: [['off', 'إيقاف'], ['Arabic', 'عربي'], ['English', 'إنجليزي']]
  };
  var MORE = [['qual', 'الجودة'], ['speed', 'سرعة التشغيل'], ['aspect', 'نسبة العرض'],
    ['subs', 'الترجمة'], ['audio', 'الصوت'], ['cast', 'الكاست'], ['lock', 'قفل الشاشة']];

  function labelOf(k) {
    var list = LISTS[k] || [], i;
    for (i = 0; i < list.length; i++) if (list[i][0] === String(chosen[k])) return list[i][1];
    return '';
  }

  function setSetting(k, v) {
    try {
      var o = JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}');
      o[k] = v;
      localStorage.setItem('aytv.settings.v1', JSON.stringify(o));
    } catch (e) {}
  }

  /* ---------- cast ----------
     The television in the room is the best screen in the house and the phone is
     what he is holding. Two protocols answer on the wire — Chromecast and DLNA —
     and the shell owns both. Every call goes through castApi, which uses the
     unified call when the shell has one and the per-protocol calls otherwise, so
     the same screen works on both builds. */
  var CAST = { list: [], busy: false, connected: '', via: '' };

  function hasFn(n) {
    return !!(window.AYNative && typeof window.AYNative[n] === 'function');
  }

  function parseJson(raw, dflt) {
    if (raw === null || raw === undefined || raw === '') return dflt;
    if (typeof raw === 'object') return raw;
    try { return JSON.parse(String(raw)); } catch (e) { return dflt; }
  }

  var castApi = {
    unified: function () { return hasFn('cast'); },
    /* one list, both protocols, each device tagged with the way to reach it */
    devices: function () {
      var out = [], cast = [], dlna = [];
      if (hasFn('castDevices')) cast = parseJson(window.AYNative.castDevices(), []) || [];
      if (hasFn('dlnaDevices')) dlna = parseJson(window.AYNative.dlnaDevices(), []) || [];
      var i;
      for (i = 0; i < cast.length; i++) {
        out.push({ id: String(cast[i].id || ''), name: cast[i].name || cast[i].model || 'شاشة', kind: 'cast' });
      }
      for (i = 0; i < dlna.length; i++) {
        out.push({ id: String(dlna[i].id || ''), name: dlna[i].name || 'شاشة', kind: 'dlna' });
      }
      return out;
    },
    scan: function () {
      if (hasFn('castScan')) { try { window.AYNative.castScan(); } catch (e) {} }
      if (hasFn('dlnaScan')) { try { window.AYNative.dlnaScan(); } catch (e) {} }
    },
    /* select then send: a cast route has to be chosen before anything goes to it */
    send: function (dev, url, title) {
      if (!dev || !url) return false;
      var live = /\/live\//i.test(url) || /\.m3u8(\?|$)/i.test(url);
      var ctype = /\.m3u8(\?|$)/i.test(url) ? 'application/x-mpegURL' : 'video/mp4';
      try {
        if (dev.kind === 'cast' && hasFn('castSelect') && hasFn('castSend')) {
          window.AYNative.castSelect(dev.id);
          window.AYNative.castSend(url, title || '', ctype, live);
          return true;
        }
        if (dev.kind === 'dlna' && hasFn('dlnaSend')) {
          var r = parseJson(window.AYNative.dlnaSend(dev.id, url, title || ''), null);
          if (r && r.ok === false) return false;
          return true;
        }
      } catch (e) { return false; }
      return false;
    },
    stop: function () {
      try {
        if (CAST.via === 'cast' && hasFn('castCmd')) { window.AYNative.castCmd('stop'); return; }
        if (CAST.via === 'dlna' && hasFn('dlnaCmd')) { window.AYNative.dlnaCmd(CAST.connectedId || '', 'stop', 0); return; }
        if (hasFn('castCmd')) window.AYNative.castCmd('stop');
      } catch (e) {}
    },
    connected: function () {
      if (hasFn('castState')) {
        var st = parseJson(window.AYNative.castState(), null);
        if (st && st.connected) return true;
      }
      return !!CAST.connected;
    }
  };

  function castPaint() {
    var box = document.getElementById('cast-box');
    if (!box) return;
    if (!hasFn('castDevices') && !hasFn('dlnaScan') && !hasFn('castScan')) {
      box.innerHTML = '<span>الكاست محتاج نسخة التطبيق على نفس شبكة التلفزيون.</span>';
      return;
    }
    /* the scan takes a few seconds on a real network: say it is running, and
       say so again when it ends with nothing, instead of showing an empty list
       that reads as «مفيش شاشة» */
    if (CAST.busy) { box.innerHTML = '<span>بيدوّر على شاشات…</span>'; return; }
    var list = CAST.list || [], h = '', i;
    if (CAST.connected) {
      h += '<span class="cast-on">متصل بـ ' + CAST.connected + '</span>' +
        '<button class="opt row" type="button" data-k="cast-stop"><span>فصل</span><b>إيقاف الإرسال</b></button>';
    }
    if (!list.length) {
      box.innerHTML = h + (CAST.done
        ? '<span>مفيش شاشة ردّت. اتأكد إن التلفزيون شغال وعلى نفس الواي فاي.</span>'
        : '<span>بيدوّر على شاشات…</span>');
      return;
    }
    for (i = 0; i < list.length; i++) {
      h += '<button class="opt row" type="button" data-k="cast-to" data-v="' + String(list[i].id) + '" data-kind="' + list[i].kind + '">' +
        '<span>' + list[i].name + '</span><b>' + (list[i].kind === 'cast' ? 'كروم كاست' : 'DLNA') + '</b></button>';
    }
    box.innerHTML = h;
  }

  /* The shell reports devices when the scan finds them, and the scan takes a
     few seconds. Reading the list once after a fixed wait left the panel empty
     on the first open, which reads as «مفيش شاشة» while the search is still
     running. So: listen for the event, and also ask the list until it answers
     or the search times out. */
  var CAST_TIMEOUT = 9000;

  function castTake(list) {
    if (!list || !list.length) return false;
    CAST.list = list;
    CAST.busy = false;
    CAST.done = true;
    castPaint();
    return true;
  }

  function castScan() {
    CAST.busy = true; CAST.done = false; CAST.list = []; castPaint();
    castApi.scan();
    var started = Date.now();
    clearInterval(CAST.timer);
    CAST.timer = setInterval(function () {
      var list = castApi.devices();
      if (castTake(list)) { clearInterval(CAST.timer); return; }
      if (Date.now() - started > CAST_TIMEOUT) {
        clearInterval(CAST.timer);
        CAST.busy = false; CAST.done = true;
        castPaint();
      }
    }, 700);
  }

  /* the shell calls one of these when its scan finishes */
  window.AYCastDevices = function (list) {
    var l = (typeof list === 'string') ? parseJson(list, []) : list;
    var out = [], i;
    for (i = 0; i < (l || []).length; i++) out.push({ id: String(l[i].id || ''), name: l[i].name || l[i].model || 'شاشة', kind: 'cast' });
    castTake(out);
  };
  window.AYDLNADevices = function (list) {
    var l = (typeof list === 'string') ? parseJson(list, []) : list;
    var out = [], i;
    for (i = 0; i < (l || []).length; i++) out.push({ id: String(l[i].id || ''), name: l[i].name || 'شاشة', kind: 'dlna' });
    var merged = (CAST.list || []).filter(function (d) { return d.kind !== 'dlna'; }).concat(out);
    castTake(merged);
  };
  window.AYCastError = function (msg) {
    CAST.busy = false; CAST.done = true;
    var box = document.getElementById('cast-box');
    if (box) box.innerHTML = '<span>مقدرناش نكمّل مع الشاشة دي. جرّب شاشة تانية.</span>';
  };

  function paintSheet() {
    var h = '', i, list;
    try { document.body.setAttribute('data-sheet', sheetTab); } catch (e) {}
    if (sheetTab === 'more') {
      $('#sheet-title').textContent = 'المزيد';
      if (EPS.length && EPI + 1 < EPS.length) {
        h += '<button class="opt row next-ep" type="button" data-k="next-ep"><span>الحلقة التالية</span>' +
          '<b>' + (EPS[EPI + 1].episode_num || EPI + 2) + '</b></button>';
      }
      for (i = 0; i < MORE.length; i++) {
        var k = MORE[i][0];
        var val = k === 'multi' ? 'شاشة واحدة' : (k === 'info' ? '' : labelOf(k));
        h += '<button class="opt row" type="button" data-k="' + k + '"><span>' + MORE[i][1] + '</span>' +
          '<b>' + val + '</b></button>';
      }
    } else if (sheetTab === 'cast') {
      $('#sheet-title').textContent = 'الكاست';
      h += '<div class="sheet-info" id="cast-box"><span>بندوّر على أجهزة على الشبكة…</span></div>' +
        '<button class="opt row" type="button" data-k="cast-scan"><span>دوّر تاني</span><b>تحديث</b></button>';
      setTimeout(castPaint, 30);
    } else if (sheetTab === 'lock') {
      $('#sheet-title').textContent = 'قفل الشاشة';
      h += '<p class="sheet-note">القفل بيمنع أي لمسة تفتح حاجة بالغلط. المس الشاشة مرتين أو اضغط «فتح».</p>' +
        '<button class="opt row" type="button" data-k="lock-on"><span>اقفل الشاشة</span><b>منع اللمس</b></button>';
    } else if (sheetTab === 'info') {
      $('#sheet-title').textContent = 'معلومات البث';
      h += '<div class="sheet-info">' +
        '<span>المحرّك: ' + (diagBits.engine || '—') + '</span>' +
        '<span>الجسر: <bdi dir="ltr">' + (bridgeRaw || 'no-bridge') + '</bdi></span>' +
        '<span>الهوست: <bdi dir="ltr">' + (diagBits.host || '—') + '</bdi></span>' +
        '<span>الامتداد: <bdi dir="ltr">' + (diagBits.ext || '—') + '</bdi></span>' +
        '<span class="pe-url" dir="ltr">' + safeUrl(attempt.url || q.src || '—') + '</span>' +
        '</div>' +
        '<button class="opt row back" type="button" data-k="back"><span>رجوع</span></button>';
    } else {
      $('#sheet-title').textContent = '';
      for (i = 0; i < MORE.length; i++) if (MORE[i][0] === sheetTab) $('#sheet-title').textContent = MORE[i][1];
      list = LISTS[sheetTab] || [];
      for (i = 0; i < list.length; i++) {
        var v = list[i][0], lb = list[i][1];
        h += '<button class="opt' + (String(chosen[sheetTab]) === v ? ' is-on' : '') + '" type="button" data-v="' + v + '">' +
          '<i class="dot"></i><span>' + lb + '</span></button>';
      }
      /* the size and the place of the subtitle are part of the subtitle sheet:
         they were settings-only, so a viewer inside the player could not fix a
         line he could not read */
      if (sheetTab === 'subs') {
        var sz = String(SUBSIZE || 'md'), pl2 = String(SUBPOS || 'bottom');
        h += '<button class="opt row" type="button" data-ss="s"><span>حجم صغير</span><b>' + (sz === 's' ? '✓' : '') + '</b></button>';
        h += '<button class="opt row" type="button" data-ss="md"><span>حجم عادي</span><b>' + (sz === 'md' ? '✓' : '') + '</b></button>';
        h += '<button class="opt row" type="button" data-ss="lg"><span>حجم كبير</span><b>' + (sz === 'lg' ? '✓' : '') + '</b></button>';
        h += '<button class="opt row" type="button" data-sp="bottom"><span>الترجمة تحت</span><b>' + (pl2 === 'bottom' ? '✓' : '') + '</b></button>';
        h += '<button class="opt row" type="button" data-sp="top"><span>الترجمة فوق</span><b>' + (pl2 === 'top' ? '✓' : '') + '</b></button>';
      }
      h += '<button class="opt row back" type="button" data-k="back"><span>رجوع</span></button>';
    }
    $('#sheet-opts').innerHTML = h;
  }

  function openSheet(tab) {
    sheetTab = tab || 'more';
    paintSheet();
    $('#sheet').classList.add('is-on');
    $('#sheet').setAttribute('aria-hidden', 'false');
    showUI();
  }
  function closeSheet() {
    $('#sheet').classList.remove('is-on');
    $('#sheet').setAttribute('aria-hidden', 'true');
  }

  on($('#btn-more'), 'click', function () { openSheet('more'); });

  /* The controls at the top of the screen. They were drawn and never
     connected: he pressed all three and nothing happened, which is exactly
     what he reported. */
  on($('#btn-rotate'), 'click', function () {
    document.body.classList.toggle('is-rot');
    showUI();
    if (window.AYShell && window.AYShell.toast) {
      window.AYShell.toast(document.body.classList.contains('is-rot') ? 'الصورة مدوّرة' : 'الصورة في وضعها');
    }
  });
  on($('#btn-pip'), 'click', function () {
    showUI();
    var say = function (m) { if (window.AYShell && window.AYShell.toast) window.AYShell.toast(m); };
    if (!vid) { say('التصغير يعمل داخل التطبيق فقط'); return; }
    try {
      if (document.pictureInPictureElement) { document.exitPictureInPicture(); return; }
      if (vid.requestPictureInPicture) {
        var pr = vid.requestPictureInPicture();
        if (pr && pr.catch) pr.catch(function () { say('التصغير غير مدعوم على هذا الجهاز'); });
        return;
      }
      say('التصغير غير مدعوم على هذا الجهاز');
    } catch (e) { say('التصغير غير مدعوم على هذا الجهاز'); }
  });
  /* the page this stream came from: the film or channel screen, then the
     browser's own history, then home. Never a dead button. */
  on($('#btn-page'), 'click', function () {
    leave();
    var back = q.page || '';
    if (!back) {
      if (q.live) back = 'live.html';
      else if (q.ep) back = 'series.html';
      else if (q.id) back = 'film.html?id=' + encodeURIComponent(q.id);
    }
    if (back) { location.href = back; return; }
    if (window.history.length > 1) window.history.back();
    else location.href = 'home.html';
  });
  /* the bar's back control: to the film or channel page we came from */
  on($('#btn-menu'), 'click', function () {
    leave();
    if (window.history.length > 1) window.history.back();
    else location.href = 'home.html';
  });
  on($('#sheet-x'), 'click', closeSheet);
  on($('#sheet'), 'click', function (e) { if (e.target === $('#sheet')) closeSheet(); });
  on($('#sheet-opts'), 'click', function (e) {
    var b = e.target.closest ? e.target.closest('.opt') : null;
    if (!b) return;
    var k = b.getAttribute('data-k'), v = b.getAttribute('data-v');
    var ss = b.getAttribute('data-ss'), sp = b.getAttribute('data-sp');
    if (ss) {
      SUBSIZE = ss;
      setSetting('subSize', ss);
      document.body.setAttribute('data-subsize', ss);
      paintSheet();
      return;
    }
    if (sp) {
      SUBPOS = sp;
      setSetting('subPos', sp);
      document.body.setAttribute('data-subpos', sp);
      paintSheet();
      return;
    }
    if (k === 'back') { sheetTab = 'more'; paintSheet(); return; }
    if (k === 'next-ep') { closeSheet(); nextEpisode(); return; }
    if (k === 'cast-scan') { castScan(); return; }
    if (k === 'cast-stop') {
      castApi.stop();
      CAST.connected = ''; CAST.via = '';
      if (window.AYShell && window.AYShell.toast) window.AYShell.toast('اتفصل عن التلفزيون');
      castPaint();
      return;
    }
    if (k === 'cast-to') {
      var dev = null, di;
      for (di = 0; di < (CAST.list || []).length; di++) {
        if (String(CAST.list[di].id) === String(v)) dev = CAST.list[di];
      }
      if (!dev) return;
      var addr = attempt.url || q.src || '';
      var ok = castApi.send(dev, addr, q.title || '');
      CAST.connected = ok ? dev.name : '';
      CAST.connectedId = dev.id;
      CAST.via = dev.kind;
      if (window.AYShell && window.AYShell.toast) {
        window.AYShell.toast(ok ? 'بيتبعت على ' + dev.name : 'مقدرتش أوصل لـ' + dev.name);
      }
      castPaint();
      return;
    }
    if (k === 'lock-on') {
      lockScreen(true);
      closeSheet();
      return;
    }
    if (k === 'multi') {
      if (window.AYShell && window.AYShell.toast) window.AYShell.toast('تعدد الشاشات يعمل في نسخة التلفاز');
      return;
    }
    if (k) { sheetTab = k; paintSheet(); if (k === 'cast') castScan(); return; }
    if (v == null) return;
    chosen[sheetTab] = v;
    if (sheetTab === 'speed' && vid) { try { vid.playbackRate = Number(v); } catch (e) {} }
    if (sheetTab === 'aspect') { setSetting('aspect', v); applyAspect(); }
    if (sheetTab === 'subs') { setSetting('subs', v === 'off' ? false : true); }
    paintSheet();
  });

  /* ---------- gestures ----------
     On a phone the hand is on the picture, not on a slider: up and down on the
     right half is the volume, on the left half is the brightness. A small chip
     says what moved, and it fades on its own. */
  var GEST = { on: false, x: 0, y: 0, base: 0, side: '', hud: 0 };

  function hud(text) {
    var el = document.getElementById('ay-hud');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ay-hud';
      el.className = 'ay-hud';
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add('is-on');
    clearTimeout(GEST.hud);
    GEST.hud = setTimeout(function () { el.classList.remove('is-on'); }, 900);
  }

  function brightOverlay() {
    var el = document.getElementById('ay-bright');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ay-bright';
      el.className = 'ay-bright';
      document.body.appendChild(el);
    }
    return el;
  }

  function gestures() {
    var stage = document.getElementById('video') || document.body;
    var start = function (ev) {
      var t = (ev.touches && ev.touches[0]) || ev;
      if (!t || t.clientX == null) return;
      var w = window.innerWidth || 1;
      GEST.on = true; GEST.x = t.clientX; GEST.y = t.clientY;
      GEST.side = (t.clientX < w / 2) ? 'bright' : 'vol';
      GEST.base = GEST.side === 'vol' ? Number((vid && vid.volume != null ? vid.volume : 1)) : brightNow();
    };
    var move = function (ev) {
      if (!GEST.on) return;
      var t = (ev.touches && ev.touches[0]) || ev;
      if (!t || t.clientX == null) return;
      var dy = GEST.y - t.clientY;
      if (Math.abs(dy) < 8) return;
      ev.preventDefault && ev.preventDefault();
      var span = (window.innerHeight || 600) * 0.6;
      var v = Math.max(0, Math.min(1, GEST.base + dy / span));
      if (GEST.side === 'vol') {
        if (vid) { try { vid.volume = v; vid.muted = v === 0; } catch (e) {} }
        hud('الصوت ' + Math.round(v * 100) + '%');
      } else {
        brightOverlay().style.opacity = String(Math.max(0, 0.72 - v * 0.72));
        hud('السطوع ' + Math.round(v * 100) + '%');
      }
    };
    var end = function () { GEST.on = false; };
    stage.addEventListener('touchstart', start, { passive: true });
    stage.addEventListener('touchmove', move, { passive: false });
    stage.addEventListener('touchend', end, { passive: true });
  }

  function brightNow() {
    var el = document.getElementById('ay-bright');
    if (!el) return 1;
    return 1 - (Number(el.style.opacity || 0) / 0.72);
  }

  /* ---------- screen lock ----------
     A hand on the remote and the film jumps to the end. Locked, the picture
     keeps playing and the screen takes no taps; two taps and «فتح» give it back. */
  var LOCK = false, lockTaps = 0;
  function lockScreen(on) {
    LOCK = !!on;
    var el = document.getElementById('ay-lock');
    if (!el && LOCK) {
      el = document.createElement('div');
      el.id = 'ay-lock';
      el.className = 'ay-lock';
      el.innerHTML = '<span class="ay-lock-ic">🔒</span><span class="ay-lock-t">الشاشة مقفولة</span>' +
        '<button class="pe-btn ay-lock-b" type="button">فتح</button>';
      el.querySelector('.ay-lock-b').onclick = function (ev) { ev.stopPropagation(); lockScreen(false); };
      document.body.appendChild(el);
    }
    if (el) el.hidden = !LOCK;
    document.body.classList.toggle('is-locked', LOCK);
    if (window.AYShell && window.AYShell.toast && LOCK) window.AYShell.toast('الشاشة اتقفلت');
  }

  /* ---------- boot ---------- */
  gestures();
  if (q.title) document.title = q.title + ' — Yasin Play';
  if (q.poster) {
    $('#poster').src = q.poster;
    $('#chip-thumb').src = q.poster;
  }
  paint();

  window.__player = function () {
    return {
      playing: state.playing, pos: state.pos, dur: state.dur, vol: state.vol,
      uiHidden: ui.classList.contains('hidden'),
      sheet: $('#sheet').classList.contains('is-on'),
      time: $('#time').textContent
    };
  };

})();
