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

  /* الاسم اللي بيتعرض على الشاشة: لو جم من رابط فيه باراميترز، بيتقطع عند أول
     «؟» وبيتشال أي جزء فيه «=» — بدل ما اسم الفيلم يطلع «اسم?x=y» على شاشة
     المستخدم. النص العادي (فيه مسافات وعربي) مابيتلمسش. */
  function cleanTitle(v) {
    var t = String(v || '');
    var qm = t.indexOf('?');
    if (qm > -1) t = t.slice(0, qm);
    if (t.indexOf('=') > -1) {
      t = t.split(/\s+/).filter(function (w) { return w.indexOf('=') === -1; }).join(' ');
    }
    return t.replace(/[\s\-_|·]+$/, '').trim();
  }
  if (q.title) q.title = cleanTitle(q.title);
  if (q.seriesName) q.seriesName = cleanTitle(q.seriesName);

  /* the channel that is playing, remembered: the channels screen puts it back
     in its picture when he returns, instead of the first one in the list */
  if (q.live && q.id) {
    try { localStorage.setItem('aytv.lastch', String(q.id)); } catch (e) {}
  }

  /* ---------- OSD الزابينج: رقم القناة الكبير ----------
     live.js مجمّد ومابيبعتش رقم القناة في الرابط، بس بيبعت q.id وبيحفظ آخر
     ٦٠٠ قناة في aytv.livecache.v1 — فالرقم بيتقرا من هناك. مفيش قناة في
     الكاش؟ مفيش OSD، ومش بنخترع رقم. */
  function zapOSD() {
    if (!q.live || !q.id) return;
    var ch = null, i;
    try {
      var list = JSON.parse(localStorage.getItem('aytv.livecache.v1') || '[]') || [];
      for (i = 0; i < list.length; i++) {
        if (String(list[i].stream_id) === String(q.id)) { ch = list[i]; break; }
      }
    } catch (e) {}
    if (!ch) return;
    var ar = true;
    try { ar = window.AYShell && window.AYShell.uiAr ? window.AYShell.uiAr() : true; } catch (e) {}
    var num = String(ch.num || ch.stream_id || '');
    if (ar) {
      try { num = window.AYShell.arNum(num); } catch (e) {}
    } else {
      var w = 3;
      try { w = Number(window.AYShell.setting('numFmt', '3')) || 3; } catch (e) {}
      while (num.length < w) num = '0' + num;
    }
    var box = document.getElementById('zap');
    var nEl = document.getElementById('zap-num');
    var tEl = document.getElementById('zap-name');
    if (!box || !nEl || !tEl) return;
    nEl.textContent = num;
    tEl.textContent = ch.name || q.title || '';
    box.hidden = false;
    box.classList.add('is-on');
    setTimeout(function () { box.classList.remove('is-on'); }, 3500);
    setTimeout(function () { box.hidden = true; }, 4000);
  }
  /* ---------- OSD سينمائي: فيلم أو حلقة ----------
     نفس فكرة الـOSD بس بشكل تاني: تدرّج من تحت بدون شريط. بيظهر أول ما
     يتفتح الفيلم/الحلقة ويختفي لوحده. مفيش عنوان؟ مفيش OSD. */
  function cineOSD() {
    if (q.live) return;
    var t = q.seriesName || q.title || '';
    if (!t) return;
    var sub = '';
    if (q.seriesName && q.title && q.title !== q.seriesName) sub = q.title;
    else if (q.season != null && q.season !== '') sub = 'الموسم ' + q.season;
    var box = document.getElementById('cine');
    var tEl = document.getElementById('cine-t');
    var sEl = document.getElementById('cine-s');
    if (!box || !tEl || !sEl) return;
    tEl.textContent = t;
    sEl.textContent = sub;
    sEl.style.display = sub ? '' : 'none';
    box.hidden = false;
    box.classList.add('is-on');
    setTimeout(function () { box.classList.remove('is-on'); }, 3500);
    setTimeout(function () { box.hidden = true; }, 4000);
  }
  function osdOnLoad() { setTimeout(zapOSD, 200); setTimeout(cineOSD, 200); }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', osdOnLoad, false);
  } else {
    osdOnLoad();
  }

  /* what we actually asked for, and what it answered: the failure card carries
     both, so a photograph of the screen is enough to diagnose it */
  var attempt = { url: '', status: '' };
  /* قناة: لو شكل الـm3u8 رجع 404 أو صفحة، بنجرّب شكل الـts مرة واحدة بس */
  var TSFALL = 0;

  /* ---------- فرع tv-native-stage: مشغّل الشاشة كمرحلة تانية ----------
     على سامسونج وإل جي المشغّل الجوهري بيفك HEVC وAC3 بالهاردوير، وhls.js
     بيفشل فيها. المرحلة دي بتشتغل على التلفاز بس، بعد فشل hls.js، بميزانية
     ١٣ ثانية، والنجاح شرطه تقدّم currentTime مش مجرد «مفيش خطأ».
     و«الطريقة اللي نجحت» بتتحفظ لكل سيرفر عشان المرة الجاية تبدأ بيها. */
  var FMT_KEY = 'aytv.fmt.v1';
  var NATIVE_STAGE = 0, NATIVE_TRYING = 0, nativeTimer = 0, nativeT0 = 0, nativeLast = 0, nativeOk = 0;

  function isTV() {
    return /Android ?TV|Google ?TV|Leanback|BRAVIA|AFT[MBSP]|Smart-?TV|NetCast|webOS\.TV|Tizen|HbbTV/i.test(navigator.userAgent || '');
  }
  function hostKey(u) {
    var m = /^https?:\/\/([^\/]+)/i.exec(String(u || ''));
    return m ? m[1].toLowerCase() : '';
  }
  function fmtRead() {
    try { return JSON.parse(localStorage.getItem(FMT_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function fmtGet(u) { var a = fmtRead(); return a[hostKey(u)] || ''; }
  function fmtSet(u, v) {
    var h = hostKey(u);
    if (!h) return;
    try { var a = fmtRead(); a[h] = v; localStorage.setItem(FMT_KEY, JSON.stringify(a)); } catch (e) {}
  }
  function enginePref() {
    /* نفس مفتاح الإعدادات اللي شاشة الإعدادات بتكتب فيه */
    try { return (JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}') || {}).engine || 'auto'; } catch (e) { return 'auto'; }
  }
  /* المشغّل الجوهري على التلفاز: نفس العنوان، من غير أي محرّك في النص */
  function nativePlay(url) {
    try { if (hlsEngine) { hlsEngine.destroy(); hlsEngine = null; } } catch (e) {}
    try { if (tsEngine) { tsEngine.destroy(); tsEngine = null; } } catch (e) {}
    diagSet('engine', 'مشغّل الشاشة');
    diagSet('note', 'التلفاز: بنجرّب مشغّل الشاشة');
    /* عنصر جديد بدل القديم: القديم بيفضل مربوط بـMediaSource بتاع hls.js
       وبيتجاهل أي عنوان جديد يتحط عليه (ده اللي كان بيخلي الصورة تفضل سودة) */
    try {
      var host = document.getElementById('video');
      var old = document.querySelectorAll('video'), i;
      for (i = 0; i < old.length; i++) { try { old[i].pause(); } catch (e0) {} if (old[i].parentNode) old[i].parentNode.removeChild(old[i]); }
      var el = document.createElement('video');
      el.setAttribute('playsinline', '');
      el.playsInline = true;
      el.preload = 'auto';
      el.style.cssText = 'position:absolute;top:0;right:0;bottom:0;left:0;width:100%;height:100%;object-fit:contain;background:#000';
      el.src = String(url || '');
      if (host) host.appendChild(el); else document.body.appendChild(el);
      vid = el;
      try { el.load(); } catch (e1) {}
      var p = el.play();
      if (p && p.catch) p.catch(function () {
        /* التلفاز بيرفض التشغيل بالصوت من غير لمسة: نكمّل صامت */
        try { el.muted = true; } catch (e2) {}
        var p2 = el.play(); if (p2 && p2.catch) p2.catch(function () {});
      });
    } catch (e) {}
  }

  /* المراقب: ١٣ ثانية، والنجاح تقدّم حقيقي في currentTime (٠.٣ث مرتين) */
  function watchNative(url, onFail) {
    clearInterval(nativeTimer);
    nativeT0 = Date.now(); nativeLast = Number(vid.currentTime) || 0; nativeOk = 0;
    nativeTimer = setInterval(function () {
      if (LEAVING) { clearInterval(nativeTimer); return; }
      var ct = Number(vid.currentTime) || 0;
      if (ct > nativeLast + 0.3 && !vid.paused) { nativeOk++; nativeLast = ct; }
      if (nativeOk >= 2) {
        clearInterval(nativeTimer);
        NATIVE_TRYING = 0;
        fmtSet(url, 'native');
        diagSet('note', 'التلفاز: مشغّل الشاشة شغّال');
        return;
      }
      if (Date.now() - nativeT0 > 13000) {
        clearInterval(nativeTimer);
        NATIVE_TRYING = 0;
        diagSet('note', 'التلفاز: مشغّل الشاشة مافتحش');
        if (typeof onFail === 'function') onFail();
      }
    }, 1000);
  }
  /* مرحلة مشغّل الشاشة: تلفاز بس، مرة واحدة، وبعد فشل المحرّكات */
  function tryNativeStage(url, onFail) {
    try { window.__tvProbe = { tv: isTV(), stage: NATIVE_STAGE, url: String(url || '').slice(-30) }; } catch (e) {}
    if (!isTV() || NATIVE_STAGE || !url) return false;
    NATIVE_STAGE = 1;
    NATIVE_TRYING = 1;
    nativePlay(url);
    watchNative(url, onFail);
    return true;
  }

  /* عدّاد الاتصالات اللي التطبيق نفسه فاتحها: طلبات XHR/fetch الجارية +
     عنصر فيديو متصل. ده اللي بيظهر في وضع التجربة (?dev=1) عشان لقطة واحدة
     تقول هل التطبيق فاتح أكتر من اتصال. */
  var INFLIGHT = 0;
  var lastKillAt = 0;
  var DEVTRACK = /[?&]dev=1/.test(location.search);
  if (DEVTRACK) try {
    var _xhrOpen = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function () {
      INFLIGHT++;
      var done = function () { INFLIGHT = Math.max(0, INFLIGHT - 1); };
      this.addEventListener('loadend', done, false);
      return _xhrOpen.apply(this, arguments);
    };
  } catch (e) {}
  if (DEVTRACK) try {
    var _fetch = window.fetch;
    if (_fetch) {
      window.fetch = function () {
        INFLIGHT++;
        var fin = function () { INFLIGHT = Math.max(0, INFLIGHT - 1); };
        return _fetch.apply(this, arguments).then(function (r) { fin(); return r; }, function (e) { fin(); throw e; });
      };
    }
  } catch (e) {}

  /* Once he leaves the player, nothing this page still has in flight may draw
     on the screen: a late answer from the shell arrived after «رجوع» and put
     an error card on the page he went back to. */
  var LEAVING = false;
  /* الخروج من الشاشة بيقفل الاتصال فورًا: البانل بيحدد عدد الاتصالات (بيرد ٥٠٩)،
     فقناة ماسكة اتصال معناها الفيلم اللي بعده يترفض. بنقفل المحرك والفيديو
     ونسجّل وقت الإغلاق عشان الشاشة الجديدة تستنى شوية قبله. */
  function closeConn() {
    try { if (tsEngine) { tsEngine.destroy(); tsEngine = null; } } catch (e) {}
    try { if (window.__hls && window.__hls.destroy) { window.__hls.destroy(); window.__hls = null; } } catch (e) {}
    try {
      var v = document.querySelector('video');
      if (v) { try { v.pause(); } catch (e) {} v.removeAttribute('src'); try { v.load(); } catch (e) {} }
    } catch (e) {}
    try { sessionStorage.setItem('aytv.connclosed.v1', String(Date.now())); } catch (e) {}
  }
  /* قبل أي إعادة محاولة أو عنوان تالي: قفل المصدر بالنص (pause + شيل src +
     load)، مش بس شيل العنصر من الشجرة. الإغلاق بيتسجّل زي أي إغلاق تاني. */
  function killMedia() {
    try { if (hlsEngine) { hlsEngine.destroy(); hlsEngine = null; } } catch (e) {}
    try { if (tsEngine) { tsEngine.destroy(); tsEngine = null; } } catch (e) {}
    try {
      if (vid) {
        try { vid.pause(); } catch (e) {}
        vid.removeAttribute('src');
        try { vid.load(); } catch (e) {}
        if (vid.parentNode) vid.parentNode.removeChild(vid);
      }
    } catch (e) {}
    vid = null;
    state.playing = false;
    lastKillAt = Date.now();
    try { sessionStorage.setItem('aytv.connclosed.v1', String(Date.now())); } catch (e) {}
  }
  function leave() { LEAVING = true; closeConn(); }
  window.addEventListener('pagehide', leave, false);
  window.addEventListener('beforeunload', leave, false);
  window.addEventListener('unload', closeConn, false);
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
  /* تأخير الترجمة بالثواني: خطوة ٠.٢٥، والمدى ±١٠ ث */
  var SUBDELAY = Number(stg('subDelay', 0)) || 0;
  /* ---------- تأخير الصوت (AV Sync) ----------
     مفيش WebAudio في المسار الافتراضي خالص: الجراف بيتبني أول ما المستخدم
     يحرّك القيمة لأول مرة، وقيمة 0 بترجّع الصوت على المسار المباشر وتفصل
     الـDelayNode. على الأجهزة الضعيفة (perf-low) التحكم مش بيتعرض أصلًا،
     ولو الصوت مش مقبوض (CORS) بنقول إنه مش متاح بدل زرار بيكدب. */
  var AUDELAY = Number(stg('audioDelay', 0)) || 0;
  var AUDSTEP = 0.25, AUDMAX = 10;
  var audioAC = null, audioSrc = null, audioDelayNode = null, audioBlocked = false;
  function perfLow() { return document.body.classList.contains('perf-low'); }
  function audioGraphOn() {
    if (audioAC) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { audioBlocked = true; return false; }
      var v = vid || document.querySelector('#video video') || document.querySelector('video');
      if (!v) { audioBlocked = true; return false; }
      audioAC = new AC();
      audioSrc = audioAC.createMediaElementSource(v);
      audioDelayNode = audioAC.createDelay(30);
      audioDelayNode.delayTime.value = Math.abs(AUDELAY);
      audioSrc.connect(audioDelayNode);
      audioDelayNode.connect(audioAC.destination);
      return true;
    } catch (e) {
      audioBlocked = true;
      try { if (audioAC && audioAC.close) audioAC.close(); } catch (e2) {}
      audioAC = null; audioSrc = null; audioDelayNode = null;
      return false;
    }
  }
  /* 0 = مسار أصلي: بنفصل الـDelayNode ونوصل المصدر بالمخرج على طول */
  function audioApply() {
    if (perfLow()) return false;
    if (Math.abs(AUDELAY) < 0.001) {
      if (audioAC && audioSrc) {
        try { audioDelayNode.disconnect(); } catch (e) {}
        try { audioSrc.disconnect(); } catch (e) {}
        try { audioSrc.connect(audioAC.destination); } catch (e) {}
      }
      return true;
    }
    if (!audioGraphOn()) return false;
    try { audioDelayNode.delayTime.value = Math.abs(AUDELAY); } catch (e) { return false; }
    return true;
  }
  function fmtAudioDelay(v) {
    var n = Number(v) || 0;
    return (n > 0 ? '+' : (n < 0 ? '−' : '')) + Math.abs(n).toFixed(2) + ' ث';
  }
  var SUBSTEP = 0.25, SUBMAX = 10;
  function fmtDelay(v) {
    var n = Number(v) || 0;
    var sign = n > 0 ? '+' : (n < 0 ? '−' : '');
    return sign + Math.abs(n).toFixed(2) + ' ث';
  }
  /* the subtitle sheet changes these two, so they are kept here and written
     through to the settings store */
  var SUBLANG = String(stg('subLang', 'ar'));

  /* a master playlist is the only place a real quality choice exists: pick the
     highest or the lowest variant the server lists, and leave everything else
     alone */
  function pickVariant(url, want, cb) {
    /* مع المشغّل الأصلي: هو اللي يختار الجودة، مفيش داعي نقرأ الماستر هنا */
    if (hasBridge()) { cb(url); return; }
    if (!want || want === 'auto' || !/\.m3u8(\?|$)/i.test(String(url))) { cb(url); return; }
    fetch(url, { headers: { 'Range': 'bytes=0-', 'Accept': 'video/*,*/*;q=0.8' } }).then(function (r) { return r.text(); }).then(function (t) {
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
  /* أرقام لاتينية في كل الواجهة: «٠:١٢» بتتقري صفر عند أحمد */
  function loc(n) { return String(n); }
  function fmt(s) {
    s = Math.max(0, Math.floor(s));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    return h > 0 ? loc(h) + ':' + loc(p2(m)) + ':' + loc(p2(sec)) : loc(m) + ':' + loc(p2(sec));
  }

  function paint() {
    var pct = state.dur ? (state.pos / state.dur) * 100 : 0;
    /* الشريط بقى أفقي: العرض هو النسبة، والطول بيتساب للـCSS */
    pfill.style.width = pct.toFixed(2) + '%';
    pdot.style.left = pct.toFixed(2) + '%';
    pbar.setAttribute('aria-valuenow', Math.round(pct));
    /* Arabic-Indic digits are bidi class AN: a neutral slash between two numbers
       resolves RTL and swaps them, so each part is isolated on its own */
    $('#time').innerHTML = '<bdi dir="ltr">' + fmt(state.pos) + '</bdi>'
      + '<bdi dir="ltr"> / </bdi>'
      + '<bdi dir="ltr">' + (state.dur ? fmt(state.dur) : '—') + '</bdi>';
    vfill.style.width = state.vol + '%';
    vfill.style.height = '100%';
    vbar.setAttribute('aria-valuenow', state.vol);
    $('#ic-play').innerHTML = state.playing
      ? '<path d="M8 5h3.4v14H8zM12.6 5H16v14h-3.4z"/>'
      : '<path d="M8 5.5v13l11-6.5z"/>';
    $('#btn-play').setAttribute('aria-label', state.playing ? 'إيقاف' : 'تشغيل');
    paintEp();
  }

  /* the channel is off air: no stream, no clock, just the state */
  if (q.off) {
    document.body.classList.add('is-off');
    /* لو فيه كارت فشل قديم على الشاشة بيتشال، تبقى رسالة واحدة */
    var oldErr = document.querySelector('.play-err');
    if (oldErr && oldErr.parentNode) oldErr.parentNode.removeChild(oldErr);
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

  var NATIVE = false, nativeWatch = 0, waitSpin = 0, bridgeRaw = '', FELLBACK = false;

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
  /* أي شاشة أو سطر بيعرض عنوان: من هنا وبس، منقّح */
  try { window.AYSafeUrl = safeUrl; } catch (e) {}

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
    showPlayErr('السيرفر رجّع صفحة خطأ بدل الفيديو',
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
    /* على أندرويد فيه مشغّل أصلي: مفيش دعوة لمشغّل خارجي */
    var b = hasBridge() ? null : document.createElement('button');
    if (b) {
      b.type = 'button'; b.className = 'pe-btn'; b.textContent = 'جرّبه على مشغّل خارجي';
      b.onclick = function () {
        if (d.parentNode) d.parentNode.removeChild(d);
        startLocal();
      };
    }
    if (b) d.appendChild(b);
  }

  /* هيدرز الطلب: البانل بيرفض الطلبات اللي جاية من عميل مش معروف (٤٠٦) على
     الأفلام والمسلسلات. اللايف بيمشي على محرّك المتصفح فبياخد UA المتصفح.
     الهيدرز بتتسلّم للمشغّل الأصلي مع العنوان، وهو اللي بيحطها على الطلب. */
  /* ٣ محاولات: VLC، بعدها متصفح، بعدها من غير أي UA (الافتراضي بتاع المشغّل) */
  var UAS = ['VLC/3.0.18 LibVLC/3.0.18',
    'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
    ''];
  var UA_IDX = 0;
  function mediaHeaders(url) {
    var ua = UAS[UA_IDX % UAS.length];
    /* البانل بيرفض GET من غير Range (٤٠٦) وبيقبل نفس الطلب بـRange (٢٠٦)،
       فالطلب بيطلع من أول مرة بـRange */
    var h = { 'Accept': 'video/*,*/*;q=0.8', 'Accept-Encoding': 'identity', 'Range': 'bytes=0-' };
    if (ua) h['User-Agent'] = ua;
    try {
      var m = /^(https?:\/\/[^\/]+)/i.exec(String(url || ''));
      if (m) h.Referer = m[1] + '/';
    } catch (e) {}
    return h;
  }

  function handToNative(url, title, posMs) {
    /* مشغل MKV الجوهري: libVLC جوه تطبيق الأندرويد. اللايف مستثنى بقصد —
       المباشر بيفضل على مساره القديم اللي شغال. */
    /* mkv-bridge سلّمها لـlibVLC خلاص؟ نخرج من هنا — قبل كده كنا بنكمل
       لـExoPlayer فيتفتح مشغل تاني فوق الأول ويفشل. */
    if (window.__mkvHanded) return true;
    if (!q.live && window.AndroidPlayer && typeof window.AndroidPlayer.open === 'function') {
      try {
        var _r = window.AndroidPlayer.open(JSON.stringify({
          url: String(url), title: String(title || ''),
          startMs: Math.max(0, Math.round(posMs || 0)),
          poster: String(q.poster || ''),
          /* الحلقة التالية والترجمة بيسافروا مع نفس الحمولة: الجسر بيقرا
             «next» (عنوان كامل) و«subtitle» (عنوان ملف) و«language» */
          next: String(window.__ayNextEp || ''),
          prev: String(window.__ayPrevEp || ''),
          subtitle: String(q.sub || ''),
          language: String(q.sublang || ''),
          /* الهيدرز بتسافر مع الحمولة — libVLC بيرفض من غيرها على البانل ده */
          headers: mediaHeaders(url)
        }));
        bridgeRaw = String(_r); diagSet('engine', 'libVLC'); diagSet('bridge', bridgeRaw);
        logPlay(bridgeRaw === '1' ? 'handoff' : 'refused', url, bridgeRaw, '');
        return bridgeRaw === '1';
      } catch (e) { logPlay('throw', url, 'vlc: ' + (e && e.message ? e.message : e), ''); }
    }
    if (!window.AYNative || typeof window.AYNative.playLocal !== 'function') {
      bridgeRaw = 'no-bridge';
      diagSet('engine', 'بلا جسر');
      diagSet('bridge', 'no-bridge');
      logPlay('no-bridge', url, '', bridgeInfo());
      return false;
    }
    try {
      diagSet('engine', 'ExoPlayer');
      var r;
      /* مش لايف وفيه دالة بالخيارات: بنسلّم معاها الحلقة التالية والترجمة،
         فالتبديل والترجمة يحصلوا جوه المشغّل الأصلي نفسه */
      /* اللايف كمان بياخد opts (هيدرز): الجسر بيستقبل String مش object */
      if (typeof window.AYNative.playLocalOptions === 'function') {
        var opts = { pos: Math.max(0, Math.round(posMs || 0)), headers: mediaHeaders(url) };
        /* نوع الملف من الامتداد: الشل بيستخدمه لـsetMimeType، وده اللي بيفرق
           مع mkv/ts على ExoPlayer */
        try {
          var _e = (/\.([a-z0-9]{2,5})(\?|$)/i.exec(String(url || '')) || [])[1];
          var _mime = { mp4: 'video/mp4', m4v: 'video/mp4', mkv: 'video/x-matroska',
            ts: 'video/mp2t', m3u8: 'application/vnd.apple.mpegurl', webm: 'video/webm' }[String(_e || '').toLowerCase()];
          if (_mime) opts.mime = _mime;
        } catch (e) {}
        if (q.sub) { opts.subtitle = String(q.sub); opts.language = String(q.sublang || ''); }
        /* المسلسل بس: ليستة حلقات جوه الـopts عشان الشل ينقل بين الحلقات من
           غير رجوع للصفحة. أقصى ٦٠ حلقة ونافذة حوالين الحلقة الحالية لو أطول،
           وإجمالي الـopts تحت ١٢٠٠٠ حرف */
        try {
          if (q.ser && EPS.length && EPI >= 0) {
            var pl0 = window.AYStore ? window.AYStore.active() : null;
            function epUrl(e) { try { return String((window.AYData.epCandidates(pl0, e) || [])[0] || ''); } catch (e0) { return ''; } }
            function packWin(w) {
              var from = Math.max(0, EPI - w), to = Math.min(EPS.length, EPI + w + 1);
              if (to - from > 60) to = from + 60;
              var arr = [], i, u;
              for (i = from; i < to; i++) {
                u = epUrl(EPS[i]);
                if (!u) continue;
                arr.push({ n: String(EPS[i].episode_num || (i + 1)), t: String(EPS[i].title || EPS[i].name || ('الحلقة ' + (i + 1))), u: u });
              }
              return { arr: arr, idx: Math.max(0, EPI - from) };
            }
            var win = packWin(15), json0 = JSON.stringify(win.arr);
            if (json0.length > 9000) win = packWin(7);
            if (JSON.stringify(win.arr).length > 9000) win = packWin(3);
            if (win.arr.length) {
              opts.episodes = win.arr;
              opts.epIndex = win.idx;
              var sn = String(q.season || (window.__aySeason || '') || '');
              if (sn) opts.season = sn;
            }
          }
        } catch (e5) {}
        if (EPS.length && EPI + 1 < EPS.length) {
          var nx = null;
          try { nx = window.AYData.epCandidates(window.AYStore ? window.AYStore.active() : null, EPS[EPI + 1])[0] || null; } catch (e) { nx = null; }
          if (nx) opts.next = String(nx);
        }
        try { opts.subtitles = window.AYSubs && window.AYSubs.list ? window.AYSubs.list() : (q.sub ? [String(q.sub)] : []); } catch (e) {}
        r = window.AYNative.playLocalOptions(String(url), String(title || ''), JSON.stringify(opts));
      } else {
        r = window.AYNative.playLocal(String(url), String(title || ''), String(Math.max(0, Math.round(posMs || 0))));
      }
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
  /* المشغّل النيتيف مابيبعتش نبضة تقدّم، فالشل هو اللي بيقول إن الصورة وقفت
     (AYPlayStalled) والصفحة هي اللي بتعيد النداء وتقرر امتى تقول للمستخدم */
  var NAT_STALL = { last: 0, pos: 0, chip: null };
  function natChip(txt) {
    if (NAT_STALL.chip && NAT_STALL.chip.parentNode) { NAT_STALL.chip.textContent = txt; return; }
    NAT_STALL.chip = document.createElement('div');
    NAT_STALL.chip.className = 'play-wait';
    NAT_STALL.chip.textContent = txt;
    document.body.appendChild(NAT_STALL.chip);
  }
  function natChipOff() { if (NAT_STALL.chip && NAT_STALL.chip.parentNode) NAT_STALL.chip.parentNode.removeChild(NAT_STALL.chip); NAT_STALL.chip = null; }
  window.AYPlayProgress = function (ms) {
    var v = Number(ms) || 0;
    if (v > NAT_STALL.pos + 200) natChipOff();
    NAT_STALL.pos = v;
  };
  /* إعادة المحاولة ملك الشل: الشل هو اللي بيمسك الاتصال، والصفحة لو نادت
     playLocal كمان كان هيبقى فيه اتصالين على البانل في نفس الوقت (٥٠٩).
     فالصفحة هنا بتقول للمستخدم بس، والزر هو اللي يعيد النداء */
  /* الكلمة حسب نوع اللي بيتشغّل: قناة مباشرة ولا فيلم/حلقة. «القناة وقفت»
     كانت بتظهر على شاشة فيلم */
  function stopWord() { return q.live ? 'القناة' : 'التشغيل'; }
  /* عنوان كارت الفشل بيتغيّر حسب النوع: الكارت كان بيقول «القناة» حتى لما
     اللي فشل فيلم أو حلقة، والمستخدم بيفتكر إن المشكلة في حاجة تانية */
  function failTitle() {
    if (q.live) return 'القناة دي مش راضية تشتغل';
    if (q.ser || q.seriesName || q.season != null) return 'الحلقة دي مش راضية تشتغل';
    return 'الفيلم ده مش راضي يشتغل';
  }
  function stopTitle() { return q.live ? 'القناة وقفت' : 'التشغيل وقف'; }
  function stopLine() { return q.live ? 'القناة وقفت، بنحاول نوصلها تاني…' : 'التشغيل وقف، بنحاول نوصل تاني…'; }

  window.AYPlayStalled = function (kind) {
    if (LEAVING || document.querySelector('.play-err')) return;
    var now = Date.now();
    if (now - NAT_STALL.last < 5000) return;
    NAT_STALL.last = now;
    natChip(stopLine());
    diagSet('note', 'وقوف من المشغّل (' + String(kind || '') + ')');
  };
  window.AYPlayFailed = function () {
    if (LEAVING) return;
    natChipOff();
    HANDOFFS = 0;                     /* الزر لازم يقدر يسلّم للمشغّل تاني */
    showPlayErr(stopTitle(), 'الصورة وقفت والبانل مابعتش باقي البث. جرّب تاني.');
  };

  /* المشغّل الأصلي بينادي دي لما المستخدم يدوس «الحلقة التالية» جواه */
  window.AYPlayNext = function () { if (!LEAVING) nextEpisode(); };

  window.AYPlayStarted = function () { NATIVE = true; hideWaiting(); clearTimeout(candWatch); clearFailures(); natChipOff(); };
  /* محاولات ناعمة: البانل بيرفض (٤٠٦) ويرجع يقبل بعد لحظة. بنعيد نفس العنوان
     ٢ مرات بفاصل قصير و UA مختلف قبل أي بطاقة أو أي تبديل محرّك */
  var SOFT_TRIES = 0;
  window.AYPlayError = function (msg, posMs) {
    if (LEAVING) return;
    /* نفس السياسة على اللايف كمان: المحاولات في الخلفية من غير أي رسالة،
       وشاشة انتظار واحدة، والبطاقة بعد فشل التلاتة */
    if (SOFT_TRIES < 2 && (attempt.url || q.src)) {
      SOFT_TRIES++;
      UA_IDX++;
      var _u = attempt.url || q.src;
      diagSet('note', 'محاولة ' + (SOFT_TRIES + 1) + ' بـUA مختلف');
      try { if (hlsEngine) { hlsEngine.destroy(); hlsEngine = null; } } catch (e0) {}
      try { if (tsEngine) { tsEngine.destroy(); tsEngine = null; } } catch (e1) {}
      try { var v = document.querySelectorAll('video'); for (var i = 0; i < v.length; i++) { try { v[i].pause(); } catch (e2) {} try { v[i].removeAttribute('src'); v[i].load(); } catch (e3) {} } } catch (e4) {}
      /* ٥٠٠ms بعد الأولى، و١.٥ ثانية بعد التانية */
      setTimeout(function () { if (!LEAVING) startQueue(_u); }, SOFT_TRIES === 1 ? 500 : 1500);
      return;
    }
    /* بانل بيخدم ts بس: شكل الـm3u8 بيرد 404 أو صفحة. المستخدم مش لازم يعرف
       يغيّر «واجهة التشغيل» بنفسه — بنجرّب نفس القناة بالـts مرة واحدة،
       وبعدها لو فشلت برضه بيظهر الكارت زي الأول (من غير أي حلقة) */
    if (q.live && !TSFALL && /\.m3u8(\?|$)/i.test(String(attempt.url || '')) &&
        (String(attempt.status) === '404' || pageNotVideo(probeOf(attempt.url)))) {
      TSFALL = 1;
      var _ts = String(attempt.url).replace(/\.m3u8(\?|$)/i, '.ts$1');
      diagSet('note', 'القناة: بنجرّب شكل ts');
      startQueue(_ts);
      return;
    }
    diagSet('note', 'المشغّل: ' + String(msg || 'بلا رسالة'));
    /* المشغّل الأصلي فشل بعد التسليم: نكمّل في مشغّل المتصفح جوه التطبيق
       على طول — للفيلم والمسلسل والقناة (الشرط `!q.live` اتشال بقرار main)،
       ومن نفس اللحظة اللي وقف عندها لو المشغّل بعت الموضع */
    if (hasBridge() && !FELLBACK && (attempt.url || q.src)) {
      FELLBACK = true;
      q.src = attempt.url || q.src;
      var _p = Number(posMs);
      if (isFinite(_p) && _p > 0) state.pos = _p / 1000;
      startLocal(true);
      return;
    }
    TRIED.push({ u: attempt.url || '', why: 'المشغّل: ' + String(msg || 'بلا رسالة').slice(0, 70) });
    NATIVE = false;
    /* the address answered a page or a JSON error, not a stream: say that, and
       stop asking the player to read what is not there */
    if (pageNotVideo(probeOf(attempt.url))) { showServerPage(); return; }
    if (!hasBridge() && mixedContent(attempt.url)) { showMixed(); return; }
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
      /* النوع بيسافر مع الموضع: من غيره كارت «استكمال المشاهدة» كان بيفتح
         صفحة فيلم بمعرّف حلقة مسلسل */
      if (pos > 5) all[id] = { id: id, name: q.title || '', poster: q.poster || '', pos: pos, dur: dur || 0, ts: Date.now(),
        kind: (q.ser || q.ep) ? 'series' : 'vod', ser: q.ser || '', ep: q.ep ? 1 : 0 };
      else delete all[id];
      localStorage.setItem('aytv.pos.v1', JSON.stringify(all));
    } catch (e) {}
  };

  /* المشغل الجوهري بينده الدالة دي لما يقفل، فبنحفظ مكان التوقف في
     «استكمال المشاهدة» بنفس المسار اللي بيستخدمه المشغل بتاع الصفحة */
  window.onNativePlayerClosed = function (json) {
    var o = {};
    try { o = JSON.parse(String(json || '{}')) || {}; } catch (e) { o = {}; }
    /* من غير رقم موضع صحيح مانلمسش المحفوظ — صفر بالغلط بيمسح موضع التوقف */
    var _pm = Number(o.positionMs);
    if (!isFinite(_pm) || _pm <= 0) return;
    try { window.AYPlayEnded(_pm, Number(o.durationMs || 0), ''); } catch (e) {}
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
    if (TSFALL === 1) return [];   /* محاولة الـts الواحدة: مفيش عناوين تانية معاها */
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
      } else if (q.ep || window.AYData.vodCandidates) {
        /* فيلم أو حلقة: عنوان واحد بس — اللي البانل نفسه قاله. تجربة امتداد
           ورا امتداد في نفس اللحظة كانت بتفتح اتصال جديد قبل ما القديم يقفل،
           والسيرفر بيرد ٥٠٩ على الاتنين */
        list = [];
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
  var HANDOFFS = 0, NATIVE_TRIED = 0;

  /* ---------- مراحل التشغيل (فرع tv-native-stage) ----------
     القناة المباشرة بتتفتح بمراحل متتابعة، وكل مرحلة بتوقف اللي قبلها:
     hls.js → مشغّل الشاشة (تلفاز بس) → نفس القناة بشكل ts.
     كل مرحلة ليها ١٣ ثانية، والنجاح مش «مفيش خطأ» لكن currentTime بيتقدّم
     ٠.٣ث وهو شغال، مرتين ورا بعض. الطريقة اللي بتنجح بتتحفظ لكل هوست. */
  var STG = [], STG_I = -1, stgTimer = 0, stgT0 = 0, stgLast = 0, stgOk = 0, stgToken = 0;

  function stgNewVideo(url, onHardFail) {
    var host = document.getElementById('video');
    var el = document.createElement('video');
    el.setAttribute('playsinline', '');
    el.playsInline = true;
    el.preload = 'auto';
    el.style.cssText = 'position:absolute;top:0;right:0;bottom:0;left:0;width:100%;height:100%;object-fit:contain;background:#000';
    el.src = String(url || '');
    /* فشل صريح (صيغة مش مدعومة أو 404): منستناش الـ١٣ ثانية، نروح للمرحلة
       اللي بعدها على طول — الانتظار الصامت هو اللي بيخلي الشاشة تبان واقفة */
    el.addEventListener('error', function () { if (typeof onHardFail === 'function') onHardFail(); }, false);
    if (host) host.appendChild(el); else document.body.appendChild(el);
    vid = el;
    try { el.load(); } catch (e) {}
    /* الصورة اللي بتشتغل من المسار ده هي اللي لازم تكتب حالة التشغيل:
       الزرار الكبير واختفاء الشريط بعد ٨ ثواني بيتحكموا فيهم `state.playing`،
       وكانت بتفضل «واقف» على قناة شغالة (مقيس: الفيديو شغال والزرار بيقول
       «تشغيل» والشريط مش بيختفي) */
    var stgSync = function () { if (!state.playing) { state.playing = true; paint(); } };
    el.addEventListener('playing', stgSync, false);
    el.addEventListener('play', stgSync, false);
    el.addEventListener('pause', function () {
      if (state.playing) { state.playing = false; paint(); showUI(); }
    }, false);
    var p = el.play();
    if (p && p.catch) p.catch(function () {
      try { el.muted = true; } catch (e2) {}
      var p2 = el.play(); if (p2 && p2.catch) p2.catch(function () {});
    });
    return el;
  }

  function stgTeardown() {
    clearInterval(stgTimer); stgTimer = 0;
    try { if (hlsEngine) { hlsEngine.destroy(); hlsEngine = null; } } catch (e) {}
    try { if (tsEngine) { tsEngine.destroy(); tsEngine = null; } } catch (e) {}
    try {
      var vs = document.querySelectorAll('video'), i;
      for (i = 0; i < vs.length; i++) {
        try { vs[i].pause(); } catch (e0) {}
        try { vs[i].removeAttribute('src'); vs[i].load(); } catch (e1) {}
        if (vs[i].parentNode) vs[i].parentNode.removeChild(vs[i]);
      }
    } catch (e) {}
    vid = null;
  }

  /* ترتيب المراحل: الذاكرة الأول، وبعدها الافتراضي */
  function stgList(url) {
    var isH = /\.m3u8(\?|$)/i.test(String(url || ''));
    var pref = fmtGet(url) || '';
    var out = [];
    var canHls = !!(window.Hls && window.Hls.isSupported());
    /* هل العنصر نفسه بيفك HLS؟ على webOS/Tizen بيرد «maybe»، وفي كروم بيرد
       فاضي — الاختبار ده أدق من الـUA، فمرحلة المشغّل الجوهري لـm3u8 بتتحط
       على التلفاز اللي فعلًا بيفكها بدل ما نضيّع ١٣ ثانية على جهاز مابيفكّش */
    var nativeHls = false;
    try {
      var probe = document.createElement('video');
      nativeHls = !!probe.canPlayType && probe.canPlayType('application/vnd.apple.mpegurl') !== '';
    } catch (e) { nativeHls = false; }
    if (isH && canHls) out.push('hls');
    if (isTV()) out.push('native');
    if (isH) out.push('ts');
    if (!out.length) out.push('native');
    if (pref === 'native' && isTV()) out = ['native'].concat(out.filter(function (x) { return x !== 'native'; }));
    else if (pref === 'ts' && isH) out = ['ts'].concat(out.filter(function (x) { return x !== 'ts'; }));
    else if (pref === 'hls' && isH && canHls) out = ['hls'].concat(out.filter(function (x) { return x !== 'hls'; }));
    /* «مشغّل الشاشة» مختار في الإعدادات وعلى تلفاز: يبدأ بيه */
    if (enginePref() === 'native' && isTV()) out = ['native'].concat(out.filter(function (x) { return x !== 'native'; }));
    return out;
  }

  function stgStart(url) {
    q.src = String(url || '');
    STG = stgList(url); STG_I = -1;
    var tok = ++stgToken;
    stgNext(tok);
  }

  function stgNext(tok) {
    if (tok !== stgToken || LEAVING) return;
    STG_I++;
    if (STG_I >= STG.length) {
      clearInterval(stgTimer); stgTimer = 0;
      showPlayErr(failTitle(), '');
      return;
    }
    var mode = STG[STG_I];
    try { window.__stg = { list: STG.slice(), i: STG_I, mode: mode, at: Date.now() }; } catch (e) {}
    stgTeardown();
    diagSet('engine', mode === 'hls' ? 'hls.js' : mode === 'ts' ? 'mpegts.js' : 'مشغّل الشاشة');
    diagSet('note', 'المرحلة: ' + (mode === 'hls' ? 'hls.js' : mode === 'ts' ? 'ts' : 'مشغّل الشاشة'));
    if (STG_I > 0) stallSay('بنجرّب طريقة تانية…');
    else {
      /* المرحلة الأولى: ١.٥ ثانية من غير أول فريم = «بنشغّل…»،
         وبعدها بتتشال لوحدها أول ما الصورة تتحرك (watchStall) */
      setTimeout(function () {
        if (tok !== stgToken || LEAVING || state.playing) return;
        if (document.querySelector('.play-err') || document.querySelector('.play-wait')) return;
        stallSay('بنشغّل…');
      }, 1500);
    }
    var url = String(q.src || '');
    /* فشل المرحلة: قبل ما نغيّر المرحلة (أو نطلع كارت) بنجرّب **نفس العنوان**
       على المشغّل الأصلي من نفس الثانية. المقيس إن تغيير المرحلة لـts كان
       بيجي من هنا (كولباك الفشل بتاع عنصر الفيديو، مش من هاندلر الأخطاء ولا
       من مؤقّت الوقفة) — فالتسليم لازم يكون في النقطة الواحدة دي. */
    var stgFail = function (why) {
      var _v = document.querySelector('video');
      var _p = _v && isFinite(_v.currentTime) ? Math.round(_v.currentTime * 1000) : 0;
      try { (window.__stgFail = window.__stgFail || []).push(String(why) + '@' + _p); } catch (e0) {}
      if (hasBridge() && !NATIVE_STAGE && handToNative(url, '', _p)) { clearInterval(stgTimer); stgTimer = 0; return; }
      stgNext(tok);
    };
    try {
      if (mode === 'hls' && window.Hls) {
        /* فحص سريع للبلاي-ليست: 404 أو صفحة HTML = المرحلة فشلت حالًا، بدل ما
           hls.js يفضل يعيد المحاولة في السكوت لحد ما الـ١٣ ثانية تخلص */
        (function () {
          var done = 0, stop = function () { done = 1; };
          setTimeout(function () { if (!done) { stop(); stgFail('preflight-timeout'); } }, 2500);
          try {
            fetch(url, { cache: 'no-store', headers: { 'Range': 'bytes=0-', 'Accept': 'video/*,*/*;q=0.8' } }).then(function (r) {
              return r.text().then(function (t) {
                if (done) return;
                stop();
                if (!r.ok || String(t).indexOf('#EXTM3U') !== 0) stgFail('preflight-bad');
              });
            }).catch(function () { if (!done) { stop(); stgFail('preflight-net'); } });
          } catch (e) { stop(); }
        })();
        hlsEngine = new window.Hls({ enableWorker: true, lowLatencyMode: true, backBufferLength: 30 });
        var mine = hlsEngine;
        mine.on(window.Hls.Events.ERROR, function (ev, d) {
          if (!d || mine !== hlsEngine) return;
          /* فشل شبكة صريح (404/403) = المرحلة فشلت، مش نستنى ١٣ ثانية
             وhls.js يعيد المحاولة لوحده */
          var code = (d.response && d.response.code) || 0;
          if (d.fatal || (d.type === 'networkError' && code >= 400)) { stgFail('hls-fatal'); return; }
        });
        mine.on(window.Hls.Events.MEDIA_ATTACHED, function () { try { mine.loadSource(url); } catch (e) { stgFail('loadsource'); } });
        var hv = stgNewVideo('', function () { stgFail('video-error'); });
        try { hv.removeAttribute('src'); } catch (e) {}
        mine.attachMedia(hv);
      } else if (mode === 'ts') {
        var tsUrl = url.replace(/\.m3u8(\?|$)/i, '.ts$1');
        if (window.mpegts) {
          tsEngine = window.mpegts.createPlayer({ type: 'mse', isLive: true, url: tsUrl }, { enableStashBuffer: false });
          tsEngine.attachMediaElement(stgNewVideo('', function () { stgNext(tok); }));
          tsEngine.on(window.mpegts.Events.ERROR, function () { stgNext(tok); });
          tsEngine.load();
          tsEngine.play();
        } else { stgNewVideo(tsUrl, function () { stgNext(tok); }); }
      } else {
        stgNewVideo(url, function () { stgNext(tok); });
      }
    } catch (e) { stgFail('throw'); return; }
    stgT0 = Date.now(); stgLast = 0; stgOk = 0;
    clearInterval(stgTimer);
    stgTimer = setInterval(function () {
      if (tok !== stgToken || LEAVING) { clearInterval(stgTimer); return; }
      var v = document.querySelector('video');
      if (!v) return;
      var ct = Number(v.currentTime) || 0;
      if (ct > stgLast + 0.3 && !v.paused) { stgOk++; stgLast = ct; }
      if (stgOk >= 2) {
        clearInterval(stgTimer); stgTimer = 0;
        fmtSet(url, mode);
        diagSet('note', 'المرحلة: ' + mode + ' شغالة');
        /* كان بيقفل مراقب الوقفة هنا: الصورة تبدأ تمشي فيتقتل المراقب، وبعدها
           لو القناة قطعت مفيش حاجة ترجّعها. دلوقتي بيعيد تسليحه بدل ما يقفله */
        try { watchStall(); } catch (e) {}
        return;
      }
      if (Date.now() - stgT0 > (q.live ? 9000 : 40000)) stgFail('stall-start');
    }, 1000);
  }

  function startQueue(first) {
    try { ensureEpisodes(); } catch (eE) {}
    resetStage();
    /* القناة المباشرة: مراحل متتابعة بدل محاولة واحدة ومحرّك واحد */
    if (q.live && first) { stgStart(first); return; }
    QUEUE = first ? [first].concat(extrasFor(first)) : [];
    QI = 0; TRIED = []; HANDOFFS = 0;
    /* فيلم أو حلقة على جهاز فيه المشغّل الأصلي: التسليم للمشغّل الأصلي أول
       حاجة وبالعنوان اللي البانل نفسه قاله، من غير أي محاولة في المتصفح.
       المتصفح بقى بديل للكمبيوتر بس (لو مفيش جسر). */
    /* الجوهري لـMKV بس: الفيلم والحلقة يبدأوا في مشغل الويب، والجوهري يبقى
       بديل في showFinalErr لو الويب فشل (نفس شرط tryNext) */
    var _mkvFirst = /\.mkv(\?|$)/i.test(String(first || ''));
    if (!q.live && hasBridge() && first && _mkvFirst && String(stg('player', 'native')) !== 'browser') {
      /* قبل التسليم: نتأكد إن العنوان بيرد فعلًا (طلب مدى صغير). مش بنسلّم
         عنوان مش متأكد منه للمشغّل الأصلي، ومش بنحط امتداد على العميان. */
      nativeVerifiedHandoff(first);
      return;
    }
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

  /* المشغّل الأصلي رفض العنوان: بنقولها بصراحة ونسيب القرار للمستخدم،
     بدل ما نحوّل للمتصفح في السكات */
  /* امتدادات الفيلم: اللي البانل قاله الأول، وبعده mp4 ثم mkv ثم ts */
  function filmExts(u) {
    var m = /\.([a-z0-9]{2,5})(\?|$)/i.exec(String(u || ''));
    var given = m ? m[1].toLowerCase() : '';
    var order = ['mp4', 'mkv', 'ts'], out = [];
    if (given) out.push(given);
    for (var i = 0; i < order.length; i++) if (out.indexOf(order[i]) < 0) out.push(order[i]);
    return { base: String(u || '').replace(/\.[a-z0-9]{2,5}(\?|$)/i, ''), exts: out };
  }
  /* نفس المسار على البورت التاني: بانلات كتير بتسمع على ٨٠ وبتقدّم البث على ٨٠٨٠ */
  function altPort(u) {
    var m = /^(https?:\/\/[^\/:]+):(\d+)/i.exec(String(u || ''));
    if (!m) return '';
    var p = m[2] === '80' ? '8080' : (m[2] === '8080' ? '80' : '');
    return p ? String(u).replace(m[0], m[1] + ':' + p) : '';
  }
  function filmCandidates(first) {
    var e = filmExts(first), out = [], i, j;
    for (i = 0; i < e.exts.length; i++) out.push(e.base + '.' + e.exts[i]);
    var withPort = out.slice();
    for (j = 0; j < withPort.length; j++) { var ap = altPort(withPort[j]); if (ap) out.push(ap); }
    return out.filter(function (u, k, a) { return u && a.indexOf(u) === k; });
  }

  /* التسليم للمشغّل الأصلي بعد التأكد: أول عنوان بيرد ٢٠٠/٢٠٦ هو اللي بيتسلّم.
     لو كلهم فشلوا، الكارت بيقول كود كل عنوان بالحرف. */
  function nativeVerifiedHandoff(first) {
    var cands = filmCandidates(first);
    showWaiting();
    window.AYData.resolveList(cands, function (u, log) {
      log = log || [];
      var ok = null, soft = '', i;
      for (i = 0; i < log.length; i++) {
        if (!ok && (log[i].s === 200 || log[i].s === 206)) ok = log[i].u;
        if (!soft && log[i].s === 403) soft = log[i].u;
      }
      hideWaiting();
      /* ٤٠٣ مش دليل إن العنوان غلط: بيتسلّم للمشغّل (هو اللي بيبعت الهيدرز الصح) */
      if (!ok) ok = soft || u || '';
      if (!ok) { showNativeRefused(first, log); return; }
      attempt.url = ok;
      /* الامتداد اللي رد فعلًا بيتسجّل للسيرفر ده عشان المرة الجاية يبدأ بيه */
      try {
        var _m = /\.([a-z0-9]{2,5})(\?|$)/i.exec(ok);
        var _pl = window.AYStore ? window.AYStore.active() : null;
        if (_pl && _m && window.AYData.setExt) window.AYData.setExt(_pl, (q.ep || q.ser) ? 'series' : 'vod', _m[1].toLowerCase());
      } catch (e) {}
      if (handToNative(ok, q.title, state.pos)) {
        NATIVE = true;
        document.body.setAttribute('data-native', '1');
        showWaiting();
        return;
      }
      /* المشغّل الأصلي رفض (غالبًا صوت AC3): نكمّل في مشغّل المتصفح جوه
         التطبيق من غير أي دوسة ومن غير كارت. الكارت يظهر بس لو الاتنين فشلوا. */
      q.src = ok;
      startLocal(true);
    });
  }

  function showNativeRefused(url, log) {
    var detail = 'التطبيق جرّب المشغّل الأساسي ورفض العنوان.';
    if (log && log.length) {
      var bits = [], i;
      for (i = 0; i < log.length && i < 4; i++) {
        var seg = String(log[i].u || '').split('?')[0].split('/').pop() || '—';
        bits.push(seg + ': ' + (log[i].s ? log[i].s : 'مفيش رد'));
      }
      detail = 'كل عنوان رجّع: ' + bits.join(' · ');
    }
    showPlayErr('المشغّل مفتحش الملف ده', detail);
    var d = document.querySelector('.play-err');
    if (!d) return;
    var old = d.querySelectorAll('.pe-btn'), oi;
    for (oi = 0; oi < old.length; oi++) {
      if (String(old[oi].textContent || '') === 'إعادة المحاولة') old[oi].parentNode.removeChild(old[oi]);
    }
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pe-btn'; b.textContent = 'جرّب في المتصفح';
    b.onclick = function () {
      if (d.parentNode) d.parentNode.removeChild(d);
      q.src = url;
      startLocal(true);
    };
    /* «إعادة المحاولة»: تصفير الفشل وتسليم نفس العنوان للمشغّل الأصلي تاني */
    var rt = document.createElement('button');
    rt.type = 'button'; rt.className = 'pe-btn'; rt.textContent = 'إعادة المحاولة';
    rt.onclick = function () {
      if (d.parentNode) d.parentNode.removeChild(d);
      TRIED.length = 0; HANDOFFS = 0; NATIVE = false; RETRIES = 0;
      startQueue(url);
    };
    d.appendChild(rt);
    if (b) d.appendChild(b);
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
    if (hasBridge()) return;   /* على جهاز فيه مشغّل أصلي الزر ده مالوش معنى */
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pe-btn'; b.textContent = 'شغّل داخل التطبيق';
    b.onclick = function () {
      if (d.parentNode) d.parentNode.removeChild(d);
      startLocal(true);
    };
    if (b) d.appendChild(b);
  }

  var RETRIES = 0, COOLDOWN_DONE = false;
  /* بعد فشل عنوان: مفيش طلب جديد قبل ٥ ثواني من إغلاق اللي قبله. أول محاولة
     مالهاش أي انتظار — لو الخط فاضي الفيلم يشتغل على طول */
  var NEXT_GAP = 5000;
  function tryNext() {
    clearTimeout(candWatch);
    /* بعد الخروج من شاشة تشغيل، سيب البانل يقفل الاتصال القديم قبل ما نطلب
       حاجة جديدة: ٢.٥ ثانية فرق بيفرق بين ٥٠٩ وفيديو شغال */
    if (!COOLDOWN_DONE) {
      COOLDOWN_DONE = true;
      var closed = 0;
      try { closed = Number(sessionStorage.getItem('aytv.connclosed.v1') || 0); } catch (e) {}
      var wait = closed ? Math.max(0, 2500 - (Date.now() - closed)) : 0;
      if (wait > 200) {
        var self = this;
        setTimeout(function () { tryNext(); }, wait);
        return;
      }
    }
    if (QI >= QUEUE.length) { showFinalErr(); return; }
    if (TRIED.length && lastKillAt && Date.now() - lastKillAt < NEXT_GAP) {
      setTimeout(tryNext, NEXT_GAP - (Date.now() - lastKillAt));
      return;
    }
    var url = QUEUE[QI++];
    /* a candidate can arrive as an object (a channel record rather than an
       address): the card used to print «[object Object]» where the address goes */
    if (url && typeof url === 'object') url = String(url.url || url.src || url.direct_source || '');
    url = String(url || '');
    attempt.url = url;
    if (!url) { tryNext(); return; }
    if (!hasBridge() && mixedContent(url)) { showMixed(); return; }
    /* الويب الأول: القوائم والكاست والترجمة والمشغل العائم كلهم في مشغل
       المتصفح. المشغّل الجوهري بقى لـMKV (زي ما هو) أو لما الويب يفشل
       (showFinalErr تحت). */
    var wantNative = hasBridge() && /\.mkv(\?|$)/i.test(url);
    if (wantNative) {
      if (HANDOFFS >= 1) {
        /* اللايف: المشغّل رفض العنوان ده → سلّم العنوان اللي بعده من غير كارت.
           (الحالة القديمة كانت بتقفل هنا على showFinalErr → انتظار ٧٥ ثانية
           على نفس العنوان، وده اللي كان بيوقف تبديل القناة) */
        if (q.live) { HANDOFFS = 0; }   /* اللايف: سلّم العنوان الحالي ده بدل ما تقفل */
        else { QI--; showNativeRefused(url); return; }
      }
      HANDOFFS++;
      /* مفيش فحص قبل التسليم: البانل بيعدّ الاتصالات، والفحص كان بياخد
         اتصال زيادة قبل ما المشغّل الأصلي يفتح */
      if (handToNative(url, q.title, state.pos)) {
        NATIVE = true;
        document.body.setAttribute('data-native', '1');
        showWaiting();
        /* the shell may accept the address and still never draw a frame: the
           wait is per candidate, not for the whole list */
        candWatch = setTimeout(function () {
          /* اللايف: مفيش تبديل ولا كارت — سلّم العنوان التاني على طول */
          if (q.live && QI < QUEUE.length) { HANDOFFS = 0; NATIVE = false; tryNext(); return; }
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
      /* الثقة في رد السيرفر أهم من الامتداد: قناة M3U بلا امتداد (/user/pass/id)
         وردها video/mp2t، وفيلم بامتداد mkv. الامتداد لوحده كان بيرمي الاتنين */
      var ct0 = String((info && (info.type || info.ct)) || '').toLowerCase();
      ENGINE_HINT = /mpegurl/.test(ct0) ? 'hls' : (/mp2t|mpeg-ts|octet-stream/.test(ct0) ? 'mpegts' : '');
      /* رابط بلا امتداد = قناة مباشرة: محرّك mpegts هو اللي بيقراها */
      if (!ENGINE_HINT && !/\.[a-z0-9]{2,5}(\?|$)/i.test(String(url))) ENGINE_HINT = 'mpegts';
      var typedVideo = !!(info && info.ok && /video\/|octet-stream|mp2t|matroska/i.test(ct0));
      var noExt = !/\.[a-z0-9]{2,5}(\?|$)/i.test(String(url));
      if (browserFriendly(url) || typedVideo || noExt) {
        q.src = url;
        try { if (window.console) console.log('[play] ' + safeUrl(url)); } catch (e) {}
        startLocal();
        return;
      }
      TRIED.push({ u: url, why: 'ليس ملف فيديو للمتصفح' });
      tryNext();
    };
    /* مفيش فحص بطلب XHR قبل التشغيل: البانل بيسمح بعدد اتصالات محدود، وطلب
       الفحص + طلب المشغّل = ٥٠٩ من الـCDN والمشغّل بيقول «تعذّر فك الترميز».
       الفحص بقى بعد الفشل بس (تشخيص)، والتشغيل بياخد الرابط على طول. */
    go({ ok: true, status: '', type: '' });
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
  /* صياغة عدد المحاولات بالعربي الصح: عنوان واحد · عنوانين · ٣ عناوين */
  function triedLine(n) {
    if (n === 1) return 'جرّبت عنوان واحد ومانفعش';
    if (n === 2) return 'جرّبت عنوانين ومانفعش';
    if (n <= 10) return 'جرّبت ' + loc(n) + ' عناوين وكلها فشلت';
    return 'جرّبت ' + loc(n) + ' عنوان وكلها فشلت';
  }

  /* نص الحالة في كارت الخطأ: الكود الحقيقي جنب السبب. ٥٠٩ = الخط مشغول،
     ٤xx = الرابط مرفوض، ومن غير كود = مفيش رد فعلًا. مش بيغيّر أي مسار —
     بيقرا اللي اتسجل بس. */
  function statusLine() {
    var code = attempt.status ? String(attempt.status) : '';
    var i, m;
    if (!code) {
      for (i = 0; i < TRIED.length; i++) {
        m = String(TRIED[i].why || '').match(/\b(4\d\d|5\d\d)\b/);
        if (m) { code = m[1]; break; }
      }
    }
    if (!code) return L('مفيش رد من السيرفر', 'No response from the server');
    if (code === '509') return L('السيرفر رد بالكود 509 — الخط مشغول على البانل', 'Server answered 509 — the line is busy on the panel');
    if (code.charAt(0) === '4') return L('السيرفر رد بالكود ' + code + ' — الرابط مرفوض', 'Server answered ' + code + ' — the link was rejected');
    return L('السيرفر رد بالكود ' + code, 'Server answered ' + code);
  }

  /* نص ثنائي اللغة لرسائل الخطأ: الإنجليزي بياخده من هنا مباشرة عشان
     المستخدم لما الحاجة تبوظ يبقى فاهم، مش قدام جملة عربية. */
  function L(ar, en) {
    try { if (window.AYL) return window.AYL(ar, en); } catch (e) {}
    return (window.__ayLang === 'en' && en) ? en : ar;
  }

  function plainWhy(w) {
    var s = String(w || '');
    /* ٥٠٩ مش عطل: البانل بيسيب الخط محسوب بعد آخر تشغيل (max_connections=1) */
    if (/\b509\b/.test(s)) return 'الخط مشغول على البانل (509) — استنى ثانية وجرّب';
    if (/3003|PARSING_CONTAINER|UnrecognizedInputFormat/i.test(s)) return 'الصيغة مش مدعومة على الجهاز';
    if (/404/.test(s)) return 'الملف مش موجود على السيرفر';
    if (/403/.test(s)) return 'السيرفر رفض الطلب';
    if (/401/.test(s)) return 'بيانات الدخول مش مقبولة';
    if (/timeout|مهلة/i.test(s)) return 'السيرفر اتأخر في الرد';
    if (/no-bridge|refused|رفض/i.test(s)) return 'المشغّل رفض الرابط';
    return 'الرابط مش شغال';
  }

  /* إعادة المحاولة صامتة وتلقائية: المستخدم مش مسؤول عن حالة السيرفر،
     والشاشة بتقول «بنجهّز الفيلم…» بس */
  function scheduleRetry() {
    /* ٧٥ ثانية مش ١٥: جلسة السيرفر بتفضل محسوبة حوالي ٦٠ ثانية بعد آخر طلب،
       فإعادة المحاولة كل ١٥ ثانية كانت بتاخد الخط من نفسها وتولّع ٥٠٩ جديد.
       (الرقم ده زي q21/q22 بالحرف — مسار اللايف مجمّد) */
    /* اللايف زي q21/q22 بالحرف (٧٥ث). الفيلم/الحلقة: أول إعادة بعد ١٠ث،
       وبعدها ٢٠ و٤٠ — الانتظار الصامت ٧٥ث كان بيبان كإن التطبيق واقع */
    /* لو لسه قافل قناة من أقل من ٩٠ ثانية، البانل ماسك الاتصال القديم:
       إعادة المحاولة بسرعة (٨ث) بدل الانتظار الصامت ٧٥ث اللي كان بيخلي
       القناة تبان واقفة على «اضغط على المشغّل» بعد الرجوع */
    var closedAt = 0;
    try { closedAt = Number(sessionStorage.getItem('aytv.connclosed.v1') || 0); } catch (e) { closedAt = 0; }
    var recent = closedAt && (Date.now() - closedAt) < 90000;
    var waitS = q.live ? (recent ? 8 : 75) : (RETRIES === 0 ? 10 : (RETRIES === 1 ? 20 : 40));
    if (RETRIES * waitS >= 300 || LEAVING) return false;
    RETRIES++;
    TRIED.length = 0; QI = 0;
    /* مراقب التوقف ما يكتبش فوق عدّاد الانتظار */
    try { clearStall(); } catch (e) {}
    var left = waitS;
    /* الشاشة دي مش فيها شريط التنبيه العام، فالعدّاد بيظهر في شريط المشغّل نفسه */
    var say = function () {
      stallSay(left > 0 ? 'بنجهّز التشغيل…' : 'بنعيد المحاولة…');
    };
    say();
    var tick = setInterval(function () {
      left--;
      if (left <= 0 || LEAVING) { clearInterval(tick); say(); return; }
      say();
    }, 1000);
    setTimeout(function () { clearInterval(tick); if (!LEAVING) { clearStall(); tryNext(); } }, waitS * 1000);
    return true;
  }

  function showFinalErr() {
    if (NATIVE_TRYING) return;
    /* الويب فشل على كل العناوين: قبل الكارت، جرّب المشغّل الجوهري مرة واحدة */
    if (hasBridge() && !NATIVE_TRIED && (attempt.url || q.src)) {
      NATIVE_TRIED = 1;
      if (handToNative(attempt.url || q.src, q.title, state.pos)) {
        NATIVE = true;
        document.body.setAttribute('data-native', '1');
        showWaiting();
        return;
      }
    }
    /* الأفلام والمسلسلات: كارت فورًا بعد فشل العنوانين — مفيش انتظار صامت
       طويل (اللايف متجمّد ومالوش علاقة بالسطر ده) */
    if (!q.live && hasBridge()) { showNativeRefused(attempt.url || q.src || ''); return; }
    /* ٥٠٩ بيروح لوحده لما الاتصال القديم يقفل: بنعيد المحاولة ٣ مرات قبل
       ما نعرض كارت الخطأ، وبعدها بس نقول له إنها فشلت */
    /* البانل بيمسك الخط الوحيد حوالي دقيقة بعد آخر تشغيل (max_connections=1)،
       فالمحاولة الأولى بتيجي بدري. بنعيد على مراحل: ٥، ١٠، ١٥، ٢٠ ثانية،
       وبنعدّ له بالثانية عشان يعرف إن التطبيق شغال مش واقف. */
    if (scheduleRetry()) return;
    if (pageNotVideo(probeOf(attempt.url))) { showServerPage(); return; }
    if (!hasBridge() && mixedContent(attempt.url)) { showMixed(); return; }
    var lines = '', i;
    for (i = 0; i < TRIED.length; i++) {
      /* one line per address: its last segment (the extension is what matters)
         and the short reason it failed */
      var seg = String(TRIED[i].u || '').split('?')[0].split('/').pop() || '—';
      lines += '<span class="pe-att">' + plainWhy(TRIED[i].why) + '</span>';
    }
    showPlayErr(triedLine(TRIED.length), lines || 'مفيش عنوان للعمل ده.');
  }

  /* الفيلم/الحلقة: لو مفيش صورة بعد ٨ ثواني، كارت خطأ بسبب واضح بدل الانتظار
     الصامت ١٠+٢٠+٤٠ (٧٠ث) اللي كان بيبان كإن التطبيق واقع على «بنجهّز التشغيل…».
     scheduleRetry مسار اللايف المجمّد فمش بنلمسه: بنعلّم إن المحاولات خلصت
     وبنستدعي نفس كارت الخطأ اللي بيطلع في آخر المسار. */
  /* عدّاد «بنجهّز التشغيل…» بيتعاد رسمه من مؤقّت إعادة المحاولة، فبيمسح نفسه
     فوق كارت الخطأ. بنشيله طول ما الكارت موجود. */
  function hideStallText() {
    var stop = Date.now() + 15000;
    var iv = setInterval(function () {
      if (Date.now() > stop || !document.querySelector('.play-err')) { clearInterval(iv); return; }
      var w = document.querySelector('.play-wait');
      if (w && w.parentNode) w.parentNode.removeChild(w);
    }, 250);
  }

  if (!q.live) {
    setTimeout(function () {
      if (LEAVING || NATIVE) return;
      if (document.querySelector('.play-err')) return;
      var v = document.querySelector('video');
      if (v && !v.paused && v.readyState >= 2 && (v.videoWidth || 0) > 0) return;
      RETRIES = 99;
      try { clearStall(); } catch (e) { }
      /* لو المحاولة الأولى لسه ماسكة: مفيش عناوين جرّبت، فالكارت يقول السبب
         بدل «جُرّبت ٠ عناوين» */
      if (!TRIED.length) {
        /* العنوان بيقول اللي فشل فعلًا: تشغيل الفيلم/الحلقة — مش «الصورة»،
           لأن اللي وقف هو البث مش الملصق */
        showPlayErr(SER || q.ser ? 'الحلقة مش عايزة تشتغل' : 'الفيلم مش عايز يشتغل',
          'الملف مفتحش من السيرفر. دوس «إعادة المحاولة»، ولو رجع تاني يبقى السيرفر مش شغّال.');
        hideStallText();
        return;
      }
      showFinalErr();
      hideStallText();
    }, 8000);
  }

  /* A film or an episode address has to be a real one: host, then /movie/ or
     /series/, then the user, the password, the id and an extension. His panel
     writes a page-shaped path into direct_source (/live/<user>, /movie/<user>)
     and anything that carried it here handed the player a path with no stream
     behind it, which is the 3003 "none of the extractors could read it". A
     live channel gets the same test: /live/<user> alone is a page too. An
     incomplete address is dropped and the id is used instead. */
  /* A panel page is /live/<user> and nothing after it. A real stream can carry
     /live/ deeper in its path — France 24 serves /hls/live/<id>/…/master.m3u8
     and Euronews /live/eds/<name>/<id>/index.m3u8 — and the older test wanted
     the panel's exact /live/user/pass/id shape, so it threw both away, rebuilt
     them from the panel address and the player got a 404 on its own list host.
     Only the page shape is a page. */
  var LIVE_PAGE = /^https?:\/\/[^\/?#]+\/live\/[^\/?#]+\/?([?#]|$)/i;
  function completeAddress(u) {
    var s = String(u || '');
    var film = /^https?:\/\/[^\/]+\/(movie|series)\/[^\/?#]+\/[^\/?#]+\/[^\/?#]+\.[a-z0-9]{2,5}([?#]|$)/i;
    if (/\/(movie|series)\//i.test(s)) return film.test(s);
    if (LIVE_PAGE.test(s)) return false;                   /* /live/<user> alone is a page */
    return true;                                           /* a real address: leave it alone */
  }

  /* An M3U entry carries its own address and there is no panel behind it to
     rebuild one from: the list's host is a text file, not a server. So the
     guard never touches a channel that came from a list. */
  var m3uList = false;
  try { var _ap = window.AYStore ? window.AYStore.active() : null; m3uList = !!(_ap && _ap.type === 'm3u'); } catch (e) {}
  if (q.src && !q.off && !m3uList && !completeAddress(q.src)) {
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

  /* الحلقة التالية لازم تبقى معروفة حتى لو المشغّل الجوهري (VLC) هو اللي
     بيشغّل: الأوفرلاي بتاعتنا هي اللي بتعرض الزرار، وقائمة الحلقات كانت
     بتتبني في مسار «افتح بالمسلسل» بس، فملفات MKV مامعهاش زرار.
     بنبنيها هنا مرة واحدة من غير ما نلمس التشغيل. */
  function ensureEpisodes() {
    if (!q.ser || !q.id || EPS.length) return;
    var pl = window.AYStore ? window.AYStore.active() : null;
    if (!pl || !window.AYData || !window.AYData.seriesInfo) return;
    try {
      window.AYData.seriesInfo(pl, q.ser, function (err, data) {
        if (err || !data || EPS.length) return;
        var eps = [];
        try { eps = allEpisodes(data); } catch (e) { eps = []; }
        if (!eps.length) return;
        var k, at = -1;
        for (k = 0; k < eps.length; k++) if (String(eps[k].id) === String(q.id)) at = k;
        EPS = eps; EPI = at; SERID = String(q.ser);
        try {
          var nx = (at >= 0 && at + 1 < eps.length) ? window.AYData.epCandidates(pl, eps[at + 1])[0] : '';
          window.__ayNextEp = nx || '';
          var pv = (at > 0) ? window.AYData.epCandidates(pl, eps[at - 1])[0] : '';
          window.__ayPrevEp = pv || '';
        } catch (e2) { window.__ayNextEp = ''; window.__ayPrevEp = ''; }
        paintEp();
      });
    } catch (e) {}
  }

  /* الحلقة الجديدة لازم تاخد الشاشة من القديمة. عنصر الفيديو القديم كان
     بيفضل في مكانه، وstartLocal بتقف عند أول سطر (if (vid) return)، فالعنوان
     كان بيقول «الحلقة ٢» والقديمة لسه شغالة. بنقفل المحرك والفيديو الأول،
     ونسجّل وقت الإغلاق عشان مهلة الـ٢.٥ ثانية تشتغل زي أي تبديل تاني. */
  function stopCurrent() {
    try { if (hlsEngine) { hlsEngine.destroy(); hlsEngine = null; } } catch (e) {}
    try { if (tsEngine) { tsEngine.destroy(); tsEngine = null; } } catch (e) {}
    try { if (window.__hls && window.__hls.destroy) { window.__hls.destroy(); window.__hls = null; } } catch (e) {}
    try {
      if (vid) {
        try { vid.pause(); } catch (e) {}
        vid.removeAttribute('src');
        try { vid.load(); } catch (e) {}
        if (vid.parentNode) vid.parentNode.removeChild(vid);
      }
    } catch (e) {}
    vid = null;
    state.playing = false;
    try { sessionStorage.setItem('aytv.connclosed.v1', String(Date.now())); } catch (e) {}
  }

  /* ترجمة الحلقة: من ep.subtitles أو ep.info.subtitles، اللغة المطابقة
     الأول وإلا أول رابط متاح. لو الحلقة مالهاش ترجمة، بترجع '' — مفيش وراثة
     لترجمة الحلقة اللي قبلها (كانت ep2 بتاخد ملف ep1) */
  function episodeSubtitle(ep, fallback) {
    var list = [], i;
    try {
      list = (ep && ep.subtitles) || (ep && ep.info && ep.info.subtitles) || [];
    } catch (e) { list = []; }
    if (typeof list === 'string') list = [list];
    if (!list || !list.length) return fallback || '';
    var want = String((window.AYSubs && window.AYSubs.state) ? (window.AYSubs.state().lang || 'ar') : 'ar').toLowerCase();
    for (i = 0; i < list.length; i++) {
      var it = list[i];
      var u = typeof it === 'string' ? it : (it.url || it.src || '');
      var lg = String((it && (it.lang || it.language)) || '').toLowerCase();
      if (u && lg && lg.indexOf(want.slice(0, 2)) === 0) return u;
    }
    var first = list[0];
    return typeof first === 'string' ? first : ((first && (first.url || first.src)) || fallback || '');
  }

  function playEpisode(ep) {
    var pl = window.AYStore ? window.AYStore.active() : null;
    if (!ep || !pl) return;
    stopCurrent();
    COOLDOWN_DONE = false;
    q.ep = '1';
    q.id = ep.id;
    q.title = ((EPS.length && q.seriesName) || q.title || '') + ' — الحلقة ' + (ep.episode_num || 1);
    q.ext = ep.container_extension || '';
    q.sub = episodeSubtitle(ep, '');   /* ترجمة الحلقة دي بس — مفيش وراثة من اللي قبلها */
    try { document.title = q.title + ' — Yasin Player'; } catch (e) {}
    state.pos = 0;
    var cands = [];
    try { cands = window.AYData.epCandidates(pl, ep); } catch (e) { cands = []; }
    if (!cands || !cands.length) { showPlayErr('مفيش رابط للحلقة', 'البانل ما رجّعش عنوانًا للحلقة.'); return; }
    clearFailures();
    q.src = cands[0];
    startQueue(q.src);
  }

  function nextEpisode() {
    if (EPI < 0 || EPI + 1 >= EPS.length) return false;
    EPI++;
    playEpisode(EPS[EPI]);
    return true;
  }

  function prevEpisode() {
    if (EPI <= 0 || !EPS.length) return false;
    EPI--;
    playEpisode(EPS[EPI]);
    return true;
  }

  /* زرارين السابق/التالي بيظهروا بس لما يبقى فيه حلقة قبل أو بعد —
     زرار ظاهر ومش بيعمل حاجة أسوأ من زرار مش موجود */
  function paintEp() {
    var pv = $('#btn-prev'), nx = $('#btn-next');
    if (pv) pv.hidden = !(EPS.length && EPI > 0);
    if (nx) nx.hidden = !(EPS.length && EPI >= 0 && EPI + 1 < EPS.length);
  }

  function startSeries(sid) {
    /* صفحة المسلسل الأول: المشغّل مايتفتحش على مسلسل قبل ما المستخدم يشوف
       القصة والمواسم ويختار حلقة */
    location.replace('detail.html?id=' + encodeURIComponent(String(sid)) +
      (q.title ? '&title=' + encodeURIComponent(q.title) : '') +
      (q.poster ? '&poster=' + encodeURIComponent(q.poster) : ''));
    return;
  }
  function startSeriesOld(sid) {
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
      q.sub = episodeSubtitle(pick, '');   /* ترجمة الحلقة المختارة بس */
      state.pos = at || 0;
      var cands = [];
      try { cands = window.AYData.epCandidates(pl, pick); } catch (e) { cands = []; }
      if (!cands || !cands.length) { showPlayErr('مفيش رابط للحلقة', 'البانل ما رجّعش عنوانًا للحلقة.'); return; }
      hideWaiting();
      q.src = cands[0];
      startQueue(q.src);
    });
  }

  /* حقل تجربة للحلقات بملف محلي، بيتفتح بـ?devmedia=ser بس: بيحط حلقتين
     من الملف اللي جوه التطبيق مكان رد البانل، عشان مسار «الحلقة التالية»
     يتجرّب من غير البانل خالص. مقفول افتراضيًا ومش بيلمس أي حاجة تانية. */
  if (/[?&]devmedia=ser/.test(location.search) && window.AYData) {
    window.AYData.seriesInfo = function (pl, sid, cb) {
      cb(null, {
        info: { name: 'مسلسل تجريبي', cover: '' },
        episodes: {
          '1': [
            { id: 'devep1', episode_num: 1, container_extension: 'mp4', subtitles: [{ lang: 'ar', url: 'media/sample.ar.srt' }] },
            { id: 'devep2', episode_num: 2, container_extension: 'mp4' }
          ]
        }
      });
    };
    window.AYData.epCandidates = function (pl, ep) {
      var two = String((ep && ep.id) || '') === 'devep2';
      return ['media/sample.mp4' + (two ? '?e=2' : '?e=1')];
    };
    try { document.body.setAttribute('data-devser', '1'); } catch (e) {}
  }

  if (q.ser && !q.id && !q.off) {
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
      showPlayErr(failTitle(), '');
      return;
    }
    if (q.id && q.ep && pl0 && window.AYData && window.AYData.epCandidates) {
      /* الحلقة بتتبني من بيانات البانل نفسها: id وcontainer_extension من
         get_series_info. لو الرقم مش موجود في بيانات المسلسل، منبنيش عنوان
         من الخيال — بنقول للمستخدم. */
      if (q.ser && window.AYData.seriesInfo) {
        showWaiting();
        window.AYData.seriesInfo(pl0, q.ser, function (err, data) {
          var rec = null, eps = [], i;
          try { eps = allEpisodes(data || {}); } catch (e) { eps = []; }
          for (i = 0; i < eps.length; i++) if (String(eps[i].id) === String(q.id)) rec = eps[i];
          hideWaiting();
          if (err || !rec) {
            showPlayErr('الحلقة مش موجودة في بيانات المسلسل',
              'البانل مارجّعش الحلقة <bdi dir="ltr">' + String(q.id) + '</bdi> جوه المسلسل <bdi dir="ltr">' + String(q.ser) + '</bdi>.');
            return;
          }
          EPS = eps; EPI = 0;
          for (i = 0; i < eps.length; i++) if (String(eps[i].id) === String(q.id)) EPI = i;
          q.ext = rec.container_extension || '';
          q.sub = episodeSubtitle(rec, '');
          var ec2 = [];
          try { ec2 = window.AYData.epCandidates(pl0, rec); } catch (e) { ec2 = []; }
          if (ec2.length) startQueue(ec2[0]);
          else showPlayErr('مفيش رابط تشغيل للحلقة دي', 'البانل ما رجّعش عنوانًا للحلقة <bdi dir="ltr">' + String(q.id) + '</bdi>.');
        });
        return;
      }
      var ec = [];
      try { ec = window.AYData.epCandidates(pl0, { id: q.id, container_extension: q.ext || '' }); } catch (e) { ec = []; }
      if (ec.length) { startQueue(ec[0]); }
      else showPlayErr('مفيش رابط تشغيل للحلقة دي', 'البانل ما رجّعش عنوانًا للحلقة <bdi dir="ltr">' + String(q.id) + '</bdi>.');
    } else if (q.id && pl0 && window.AYData && window.AYData.vodById) {
      diagSet('engine', 'جارٍ بناء العنوان');
      showWaiting();
      window.AYData.vodById(pl0, q.id, function (url, it) {
        if (!url) {
          showPlayErr(L('مفيش رابط تشغيل للعمل ده', 'No play link for this title'), L('البانل ما رجّعش عنوانًا للفيلم', 'The panel returned no address for title') + ' <bdi dir="ltr">' + String(q.id) + '</bdi>.');
          return;
        }
        q.src = url;
        attempt.url = url;
        startQueue(url);
      });
    } else {
      /* no address and no id: say it instead of drawing a clock over the poster */
      showPlayErr(L('مفيش رابط تشغيل للعمل ده', 'No play link for this title'), L('الصفحة وصلت بلا عنوان بث.', 'The page opened without a stream address.'));
    }
  }

  var hlsEngine = null, tsEngine = null;

  /* which engine can read this address on this device */
  /* محرّك التشغيل من نوع الرد اللي السيرفر رجّعه: قناة mp2t بلا امتداد مش
     هتشتغل في <video>، لازم mpegts.js. الامتداد لوحده مش كفاية */
  var ENGINE_HINT = '';
  function engineFor(url) {
    var u = String(url || '').split('#')[0];
    if (ENGINE_HINT === 'mpegts' && window.mpegts) return 'mpegts';
    if (ENGINE_HINT === 'hls' && window.Hls && window.Hls.isSupported()) return 'hls';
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

  /* قناة بتقف ومابتقولش: البانل بيسكّر الاتصال بعد شوية، والـmpegts بيسيب
     الصورة واقفة على آخر فريم من غير أي رسالة. المراقب ده بيعد ٨ ثواني من
     غير تقدّم، وبعدها بيعيد الوصل بنفسه مرتين، ولو مافيش فايدة بيقول للمستخدم */
  var stallTimer = 0, stallLast = -1, stallSince = 0, stallTries = 0, stallMsg = null, stallStable = 0;
  /* سلّم إعادة الاتصال (قرار main ٢٣ ديسمبر): المحاولة الأولى أسرع من الثانية،
     وآخر محاولة بتستنى ٨ ثواني. خمس محاولات وبعدها رسالة صريحة للمستخدم. */
  var STALL_LADDER = [800, 2000, 4000, 6000, 8000];
  /* اللايف بيتوقف أسرع من الفيلم: ١٠ ثواني بدون صورة معناها القناة قاطعة،
     أما الفيلم ممكن يكون بيخزن شوية فبنديله ٢٠ ثانية */
  function stallLimit() { return q.live ? 10000 : 20000; }
  function clearStall() { if (stallTimer) { clearInterval(stallTimer); stallTimer = 0; } stallLast = -1; stallSince = 0; stallTries = 0; if (stallMsg && stallMsg.parentNode) stallMsg.parentNode.removeChild(stallMsg); stallMsg = null; }
  function stallSay(txt) {
    if (stallMsg && stallMsg.parentNode) { stallMsg.textContent = txt; return; }
    stallMsg = document.createElement('div');
    stallMsg.className = 'play-wait';
    stallMsg.textContent = txt;
    document.body.appendChild(stallMsg);
  }
  function watchStall() {
    clearStall();
    stallStable = Date.now();
    stallTimer = setInterval(function () {
      try { window.__stall = window.__stall || { ticks: 0, resets: 0, fires: 0, last: -1 }; window.__stall.ticks++; } catch (eD) {}
      if (LEAVING || !vid) { clearStall(); return; }
      var _err = document.querySelector('.play-err');
      if (_err) {
        /* كارت الخطأ اللي بيطلع في نص محاولات السلّم بيتشال: إحنا لسه بنحاول،
           والكارت معناه «خلاص مش راضي» — بيتساب بس بعد ما المحاولات تخلص */
        if (stallTries >= STALL_LADDER.length) { clearStall(); return; }
        if (stallTries > 0 && _err.parentNode) { _err.parentNode.removeChild(_err); }
        else { clearStall(); return; }
      }
      var t = vid.currentTime;
      if (t > stallLast + 0.05) {
        /* الصورة بتتقدّم: بنصفّر العدّاد، ولو فضلت ماشية ٦٠ ثانية بنصفّر المحاولات
           كمان — عشان قناة قطعت مرة بعد ساعة ما تتحسبش زي قناة بتقطع كل دقيقة */
        stallLast = t; stallSince = Date.now();
        try { window.__stall.resets++; window.__stall.last = t; } catch (eD) {}
        if (Date.now() - stallStable > 60000) { stallTries = 0; stallStable = Date.now(); }
        if (stallMsg && stallMsg.parentNode) { stallMsg.parentNode.removeChild(stallMsg); stallMsg = null; }
        return;
      }
      if (!stallSince) { stallSince = Date.now(); return; }
      if (Date.now() - stallSince < stallLimit()) return;
      if (stallTries >= STALL_LADDER.length) {
        clearStall();
        showPlayErr(stopTitle(), 'الصورة وقفت والبانل مابعتش باقي البث. جرّب تاني.');
        return;
      }
      var wait = STALL_LADDER[stallTries];
      try { window.__stall.fires++; } catch (eD) {}
      stallTries++;
      stallSince = Date.now();
      stallSay(stopLine());
      /* إعادة التركيب من نفس الرابط بعد مهلة السلّم: أول محاولة بعد ٠.٨ ثانية،
         والخامسة بعد ٨ ثواني — بدل ما نضرب السيرفر ٥ مرات ورا بعض */
      setTimeout(function () {
        if (LEAVING) return;
        /* إعادة تركيب كاملة من نفس الرابط: مشغّل الـHLS بيتبني من الأول، ومشغّل
           الـts بيتقفل — «startLocal» لوحدها بتعمل <video> جديد من غير مصدر
           فالصورة تفضل سودا */
        try {
          if (tsEngine) { try { tsEngine.destroy(); } catch (e) {} tsEngine = null; }
          startQueue(q.src);
        } catch (e) {}
      }, wait);
    }, 2000);
  }

  /* مشغّل واحد بس في الصفحة. أي محاولة (أول تشغيل، عنوان تالي، إعادة محاولة)
     بتمر من هنا الأول: تقفل المشغّل الأصلي لو شغال، تشيل كل عنصر فيديو،
     وتشيل كل كارت/طبقة. بعدها بس يتركّب مشغّل واحد. */
  function resetStage() {
    try { if (window.AYNative && typeof window.AYNative.stop === 'function') window.AYNative.stop(); } catch (e) {}
    killMedia();
    try {
      var vs = document.querySelectorAll('video'), i;
      for (i = 0; i < vs.length; i++) { try { vs[i].pause(); } catch (e) {} if (vs[i].parentNode) vs[i].parentNode.removeChild(vs[i]); }
      var junk = document.querySelectorAll('.play-err, .play-wait, .hls-warn'), j;
      for (j = 0; j < junk.length; j++) if (junk[j].parentNode) junk[j].parentNode.removeChild(junk[j]);
    } catch (e) {}
    vid = null;
    state.playing = false;
  }

  function startLocal(force) {
    /* سطر «بيتجهّز التشغيل...» يختفي أول ما نبدأ، مش يفضل فوق صورة شغالة */
    hideWaiting();
    /* force = المستخدم طلب المتصفح بنفسه (زر «جرّب في المتصفح») */
    /* مشغّل واحد في الصفحة: كل عنصر فيديو قديم وكروت قديمة تتشال قبل الجديد */
    resetStage();
    diagSet('engine', 'المتصفح');
    NATIVE = false;
    applyAspect();
    document.body.setAttribute('data-native', '0');
    vid = document.createElement('video');
    vid.playsInline = true;
    /* طلب واحد للملف: المتصفح يفتح اتصال واحد ويقرأ منه الميتاداتا وأول
       فريم، بدل طلب ميتاداتا وطلب تشغيل في نفس اللحظة على نفس الملف */
    vid.preload = 'auto';
    /* the four sides, not the `inset` shorthand: a WebView that does not know
       `inset` ignored it and the picture sat in the top corner at its own size
       instead of filling the stage */
    vid.style.cssText = 'position:absolute;top:0;right:0;bottom:0;left:0;width:100%;height:100%;object-fit:contain;background:#000';
    $('#video').appendChild(vid);
    /* The address decides the engine, not the browser's opinion of itself.
       Chrome and the Android WebView play neither MPEG-TS nor HLS on their own,
       so a live channel handed straight to <video> died with «3003». hls.js
       plays the .m3u8 form, mpegts.js plays the raw .ts form, and the element
       keeps whatever it can play natively (mp4, and HLS on iOS). */
    var engine = engineFor(q.src);
    diagSet('engine', engine === 'hls' ? 'hls.js' : engine === 'mpegts' ? 'mpegts.js' : 'المتصفح');
    /* تلفاز + «مشغّل الشاشة» مختار أو السيرفر ده نجح معاه قبل كده: نبدأ بيه */
    if (isTV() && q.src && (enginePref() === 'native' || fmtGet(q.src) === 'native')) {
      NATIVE_STAGE = 1;
      nativePlay(q.src);
      watchNative(q.src, function () { showPlayErr(failTitle(), ''); });
      watchStall();
      return;
    }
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
          /* التشخيص بس: hls.js بيرجّع data.response.code = 0 في فشل المانيفست،
             والحالة الحقيقية في networkDetails.status. بنمرّرها لسجل المحاولة
             عشان الكارت يقول الرقم اللي السيرفر ردّه فعلًا (٥٠٩/٤٠٤) بدل
             «مفيش رد من السيرفر». مفيش أي لمس لبناء الرابط ولا الهيدر ولا
             عدد المحاولات ولا open(). */
          try {
            var _st = (data.response && data.response.code) ||
              (data.networkDetails && data.networkDetails.status) || 0;
            if (_st) { attempt.status = String(_st); diagSet('http', attempt.status); }
          } catch (eSt) {}
          /* بانل بيخدم ts بس: شكل الـm3u8 بيرد 404 أو صفحة، وhls.js بيموت.
             قبل أي كارت، بنجرّب نفس القناة بالـts مرة واحدة — المستخدم مش
             المفروض يعرف يغيّر «واجهة التشغيل» بنفسه */
          /* تلفاز: المشغّل الجوهري قبل التحويل للـts — هو اللي بيفك HEVC/AC3 */
          if (tryNativeStage(q.src, function () {
            if (q.live && !TSFALL) {
              var u2 = String(q.src || '').replace(/\.m3u8(\?|$)/i, '.ts$1');
              if (u2 !== String(q.src || '')) { TSFALL = 1; q.src = u2; diagSet('note', 'القناة: بنجرّب شكل ts'); startQueue(u2); return; }
            }
            showPlayErr(failTitle(), '');
          })) return;
          if (q.live && !TSFALL) {
            var _tsUrl = String(attempt.url || q.src || '').replace(/\.m3u8(\?|$)/i, '.ts$1');
            if (_tsUrl !== String(attempt.url || q.src || '')) {
              TSFALL = 1;
              try { hlsEngine.destroy(); } catch (e2) {}
              hlsEngine = null;
              q.src = _tsUrl;
              diagSet('note', 'القناة: بنجرّب شكل ts');
              startQueue(_tsUrl);
              return;
            }
          }
          /* one Arabic sentence, never the engine's own words — plus the
             reason the engine actually gave, in Arabic */
          var _why = hlsReason(data);
          if (_why) diagSet('why', _why);
          showPlayErr(failTitle(), _why);
        });
        hlsEngine.attachMedia(vid);
        hlsEngine.on(window.Hls.Events.MEDIA_ATTACHED, function () {
          try { hlsEngine.loadSource(q.src); } catch (e) { showPlayErr(failTitle(), ''); }
        });
      } catch (e) { vid.src = srcFor(q.src); }
    } else if (engine === 'mpegts' && window.mpegts) {
      try {
        tsEngine = window.mpegts.createPlayer({ type: 'mse', isLive: !!q.live, url: q.src }, { enableStashBuffer: false });
        tsEngine.attachMediaElement(vid);
        tsEngine.on(window.mpegts.Events.ERROR, function () {
          showPlayErr(failTitle(), '');
        });
        tsEngine.load();
        tsEngine.play();
      } catch (e) { vid.src = srcFor(q.src); }
    } else {
      vid.src = srcFor(q.src);
    }
    watchStall();
    /* the poster is what he sees until the first frame is decoded, and then it
       is gone for good: a rebuffer must not put it back over the picture */
    /* أول ما الصورة تشتغل: نسجّل الامتداد اللي نجح لهذا السيرفر عشان المرة
       الجاية يبدأ بيه بدل ما يعيد تجربة كل الامتدادات */
    var learnOnce = false;
    var learnExt = function () {
      if (learnOnce) return;
      learnOnce = true;
      try {
        if (!window.AYData || !window.AYData.setExt) return;
        var pl = window.AYStore ? window.AYStore.active() : null;
        var u = String(q.src || '');
        var m = /\.([a-z0-9]{2,5})(\?|$)/i.exec(u);
        if (!pl || !m) return;
        window.AYData.setExt(pl, q.live ? 'live' : ((q.ep || q.ser) ? 'series' : 'vod'), m[1].toLowerCase());
      } catch (e) {}
    };
    vid.addEventListener('playing', learnExt, false);
    vid.addEventListener('loadeddata', learnExt, false);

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
      /* الإعداد بيتطبق على العنصر نفسه بعد ما يتولد: قبل كده مفيش فيديو
         نكتب عليه، والقاعدة وحدها مابتغلبش الـinline */
      try { applyAspect(); } catch (eA) {}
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
    /* التشغيل من أول فتح: محاولة فورية، ولو المتصفح رفض من غير لمسة
       (سياسة autoplay في الـWebView) بنحاول تاني مع أول لمسة في أي مكان —
       المستخدم مش لازم يدوس زرار التشغيل كبوابة */
    if (AUTOPLAY) {
      var tryAuto = function () {
        if (!vid || LEAVING || !vid.paused) return;
        state.playing = true;
        var pr = vid.play();
        if (pr && pr.catch) pr.catch(function () {
          state.playing = false; paint();
          var once = function () {
            document.removeEventListener('pointerdown', once, true);
            document.removeEventListener('touchstart', once, true);
            if (vid && vid.paused) { state.playing = true; paint(); var p2 = vid.play(); if (p2 && p2.catch) p2.catch(function () {}); }
          };
          document.addEventListener('pointerdown', once, true);
          document.addEventListener('touchstart', once, true);
        });
        paint();
      };
      setTimeout(tryAuto, 120);
      vid.addEventListener('loadeddata', tryAuto, false);
    }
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
      /* فشل عنوان: العنوان اللي بعده مايتفتحش على طول. أي طلب جديد بيتبني
         فوق اتصال لسه مقفولش = ٥٠٩ من السيرفر، فبنقفل الحالي بالكامل
         وبنستنى نافذة الإغلاق (٧٥ ثانية) قبل المحاولة الجاية */
      if (QI < QUEUE.length) {
        TRIED.push({ u: vid.currentSrc || vid.src || '', why: 'المتصفح لم يقرأ الملف' });
        killMedia();
        if (!q.live && hasBridge()) { showNativeRefused(attempt.url || q.src || ''); return; }
        if (scheduleRetry()) return;
        tryNext();
        return;
      }
      /* الامتداد المتعلَّم فشل: نمسح التعلم لهذا السيرفر ونرجع للمرشحين العاديين */
      try {
        if (window.AYData && window.AYData.forgetExt && window.AYData.getExt) {
          var _pl = window.AYStore ? window.AYStore.active() : null;
          var _kind = q.live ? 'live' : ((q.ep || q.ser) ? 'series' : 'vod');
          var _m = /\.([a-z0-9]{2,5})(\?|$)/i.exec(String(vid && (vid.currentSrc || vid.src) || ''));
          if (_pl && _m && window.AYData.getExt(_pl, _kind) === _m[1].toLowerCase()) window.AYData.forgetExt(_pl, _kind);
        }
      } catch (e) {}
      /* البانل بيرفض (٥٠٩) قبل أي حكم على الكوديك: نعيد الأول بهدوء */
      if (scheduleRetry()) { killMedia(); return; }
      /* a real failure on an HLS address is the one case the MPEGTS offer
         helps; anything else is a decode problem and gets the honest card */
      if (/\.m3u8(\?|$)/i.test(String(vid.currentSrc || vid.src || ''))) {
        showHlsWarn();
        return;
      }
      /* خطأ الشبكة مش خطأ ترميز: البانل بيرفض اتصال زيادة بالكود ٥٠٩،
         فالكارت لازم يقول الحقيقة اللي المستخدم يفهمها (حد الأجهزة) */
      /* المرحلة الجوهرية شغالة: مسارات الفشل التانية ماتقاطعهاش */
      if (NATIVE_TRYING) return;
      var ecode = vid && vid.error ? vid.error.code : 0;
      if (ecode === 2) {
        showPlayErr('السيرفر رفض يشغّل الملف دلوقتي',
          'الملف مفتحش من السيرفر. بنجرّب تاني لوحده.');
        return;
      }
      /* بعد المحاولات كلها: الصيغة سليمة في الغالب، واللي رفض هو السيرفر.
         الكارت بيقول الحاجتين من غير ما يخمّن واحدة. */
      showPlayErr('مش قادر يشغّل الملف ده دلوقتي',
        'الملف مفتحش من السيرفر. بنجرّب تاني لوحده.');
    });
  }

  /* No banner while the player starts. A warning over the picture before the
     first frame is a message he should never see: if the hand-off really does
     not start, the error card says so after the wait, and that is the only
     thing that ever appears. */
  function showWaiting() {
    clearTimeout(nativeWatch);
    /* ١.٥ ثانية من غير أول فريم: «بنشغّل…» بدل شاشة سودة ساكتة */
    clearTimeout(waitSpin);
    waitSpin = setTimeout(function () {
      if (document.querySelector('.play-err') || state.playing) return;
      if (document.querySelector('.play-wait')) return;
      var w = document.createElement('div');
      w.className = 'play-wait';
      w.innerHTML = '<b>بنشغّل…</b><span>بنستنى أول فريم من القناة.</span>';
      document.body.appendChild(w);
    }, 1500);
    nativeWatch = setTimeout(function () {
      /* اللايف: قبل أي حكم — لو لسه فيه عنوان تاني، سلّمه من غير كارت */
      if (q.live && QI < QUEUE.length) { HANDOFFS = 0; NATIVE = false; tryNext(); return; }
      if (!NATIVE || document.querySelector('.play-err') || state.playing) return;
      /* the shell took the address and drew nothing: the next one goes over in
         silence, and only the last one becomes a card */
      if (QI < QUEUE.length) { NATIVE = false; tryNext(); return; }
      showPlayErr('المشغّل قبل الرابط ولم يبدأ التشغيل',
        'انتظرنا ١٢ ثانية بعد تسليم الرابط ولم يبدأ أي فريم.');
    }, 12000);
  }
  function hideWaiting() {
    clearTimeout(waitSpin);
    var w = document.querySelector('.play-wait');
    if (w && w.parentNode) w.parentNode.removeChild(w);
    clearTimeout(nativeWatch);
  }

  /* one honest failure card: what happened, what the bridge answered, the URL
     with the credentials taken out, and two ways forward */
  function showPlayErr(reason, detail, techHtml) {
    if (LEAVING) return;
    hideWaiting();
    /* رسالتين على نفس الشاشة ممنوع: كارت الفشل بيشيل حالة «القناة متوقفة»
       لو كانت ظاهرة، وبرضه العكس تحت */
    try {
      var offBox = document.getElementById('offstate');
      if (offBox && !offBox.hidden) offBox.hidden = true;
      document.body.classList.remove('is-off');
    } catch (eOff) {}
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
      '<span class="pe-d">الحالة: ' + statusLine() + '</span>' +
      (bridgeRaw && bridgeRaw !== '1' && bridgeRaw !== 'no-bridge'
        ? '<span class="pe-d">المشغّل رجع: <bdi dir="ltr">' + String(bridgeRaw).slice(0, 60) + '</bdi></span>' : '') +
      /* «المرحلة: ts» مش سبب فشل — دي معلومة عن المرحلة. السبب بيتكتب لوحده
         لما المشغّل يدّي سبب حقيقي، وإلا السطر بيفضل فاضي بدل ما يقول كدب */
      /* «المرحلة: ts» معلومة مرحلة، مش سبب فشل — مكانهاش في خانة السبب.
         السبب الحقيقي بيتسجل في diagBits.why من هاندلر hls.js */
      (function () {
        var why = String(diagBits.why || '');
        var n = String(diagBits.note || '');
        if (why) return '<span class="pe-d">سبب المشغّل: ' + why.slice(0, 120) + '</span>';
        if (n && n.indexOf('المرحلة:') !== 0 && n.indexOf('القناة:') !== 0) return '<span class="pe-d">سبب المشغّل: ' + n.slice(0, 90) + '</span>';
        return '';
      })();
    /* the address and the status in one tap: a photo of the card, or the text
       of it, tells us which path was tried and what came back */
    var copy = document.createElement('button');
    copy.type = 'button'; copy.className = 'pe-btn'; copy.textContent = 'نسخ كود الخطأ';
    copy.onclick = function () {
      /* من غير أي رابط سيرفر: كود الخطأ والحالة بس */
      var txt = (attempt.status ? 'HTTP ' + attempt.status : 'NO_RESPONSE') + ' | ' + (diagBits.engine || '') + ' | ' + (window.AY_BUILD || '');
      var done = function () { window.AYShell && window.AYShell.toast ? window.AYShell.toast('اتنسخ') : null; copy.textContent = 'اتنسخ'; };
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
    /* جرّب جودة أقل: نفس القناة على أقل نسخة متاحة — مخرج تالت قبل ما
       يقفل الشاشة. لو مفيش نسخة أقل الزرار يقولها بدل ما يكدب */
    var low = document.createElement('button');
    low.type = 'button'; low.className = 'pe-btn'; low.textContent = 'جرّب جودة أقل';
    low.onclick = function () {
      var u = String(q.src || '');
      try {
        pickVariant(u, '360', function (v) {
          if (v && v !== u) {
            QUALITY = '360';
            if (d.parentNode) d.parentNode.removeChild(d);
            startQueue(v);
          } else {
            low.textContent = 'مفيش جودة أقل للقناة دي';
            low.disabled = true;
          }
        });
      } catch (eQ) { low.disabled = true; }
    };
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
    /* على أندرويد المشغّل الأصلي هو الوحيد: مفيش زر يودّي لمشغّل تاني.
       على الكمبيوتر (مفيش جسر) الزر بيفضل زي ما هو. */
    var inapp = null;
    if (!hasBridge()) {
      inapp = document.createElement('button');
      inapp.type = 'button'; inapp.className = 'pe-btn pe-ghost'; inapp.textContent = 'تشغيل داخل التطبيق';
      inapp.onclick = function () {
        if (d.parentNode) d.parentNode.removeChild(d);
        startLocal(true);
        showHlsWarn();
      };
    }
    var moreBtn = document.createElement('button');
    moreBtn.type = 'button'; moreBtn.className = 'pe-btn pe-ghost'; moreBtn.textContent = 'تفاصيل';
    moreBtn.onclick = function () {
      more.hidden = !more.hidden;
      moreBtn.textContent = more.hidden ? 'تفاصيل' : 'إخفاء التفاصيل';
    };
    /* المشغّل الخارجي: على الويب بس، لأن الجسر على أندرويد مش بيعرض مشغّل
       برّه التطبيق. الزر بيفتح نفس رابط البث في تاب جديد — لو المتصفح منعه
       الزر بيقول كده بدل ما يفضل ساكت */
    var ext = null;
    if (!hasBridge()) {
      ext = document.createElement('button');
      ext.type = 'button'; ext.className = 'pe-btn pe-ghost'; ext.textContent = 'افتح في مشغل تاني';
      ext.onclick = function () {
        var u = String(attempt.url || q.src || '');
        var w2 = null;
        try { w2 = window.open(u, '_blank', 'noopener'); } catch (eO) { w2 = null; }
        if (!w2) ext.textContent = 'المتصفح منع الفتح';
      };
    }
    d.appendChild(retry); d.appendChild(low); d.appendChild(moreBtn);
    if (inapp) d.appendChild(inapp);
    if (ext) d.appendChild(ext);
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

  /* ترجمة من ملف على الجهاز: srt أو vtt. الملف بيتقري كـobject URL ويدخل
     على src/subs.js اللي بيفك الملف ويعرضه بنفس الإعدادات (تشغيل/حجم/مكان) */
  function pickSubFile() {
    /* على الجهاز: ملف من الويب بيبقى blob: والـlibVLC مش بيفتح blob. لو الجسر
       عنده منتقي ملفات أصلي، هو اللي يفتحه وياخد مسار حقيقي، وبعدها بيقرا
       window.__aySubUrl (نفس المفتاح اللي بيقراه في مسار الويب) */
    try {
      if (window.AndroidPlayer && typeof window.AndroidPlayer.pickSubtitle === 'function') {
        window.AndroidPlayer.pickSubtitle();
        return;
      }
    } catch (e0) {}
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.srt,.vtt,text/vtt,application/x-subrip';
    inp.style.position = 'fixed'; inp.style.left = '-9999px';
    document.body.appendChild(inp);
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) { if (inp.parentNode) inp.parentNode.removeChild(inp); return; }
      var u = '';
      try { u = URL.createObjectURL(f); } catch (e) { u = ''; }
      if (!u) { toastMsg('مقدرناش نقرا الملف'); return; }
      /* الترجمة لازم تكون مفتوحة عشان السطر يبان فورًا */
      try {
        var s = JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}') || {};
        s.subs = true;
        localStorage.setItem('aytv.settings.v1', JSON.stringify(s));
      } catch (e2) {}
      try { window.__aySubUrl = u; } catch (e4) {}
      try { if (window.AYSubs && window.AYSubs.useUrl) window.AYSubs.useUrl(u); } catch (e3) {}
      toastMsg('تم تحميل الترجمة من «' + String(f.name || '').slice(0, 28) + '»');
      setTimeout(function () { if (inp.parentNode) inp.parentNode.removeChild(inp); }, 800);
    };
    inp.click();
  }
  function toastMsg(m) {
    try { if (window.AYShell && window.AYShell.toast) { window.AYShell.toast(m); return; } } catch (e) {}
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
    /* عنصر الفيديو بياخد object-fit inline من مكان تاني، والقاعدة اللي فوق
       مابتغلبش الـinline — فبنكتبها على العنصر نفسه كمان. من غير كده
       «طريقة عرض الصورة» بتتحفظ ومابتعملش حاجة */
    var vs = document.querySelectorAll('#video video,#video .poster'), vi;
    for (vi = 0; vi < vs.length; vi++) vs[vi].style.objectFit = fit;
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

  /* سبب فشل hls.js بلغة المستخدم: الكود الحقيقي بدل «حصل خطأ» */
  function hlsReason(data) {
    var det = String((data && data.details) || '');
    var st = attempt.status ? ' (HTTP ' + attempt.status + ')' : '';
    if (/manifestParsingError|levelParsingError|manifestIncompatibleCodecsError/i.test(det))
      return 'اللي رجع من السيرفر مش قائمة بث صالحة — غالبًا صفحة خطأ أو رد فاضي' + st + '.';
    if (/manifestLoadError|levelLoadError|levelLoadTimeOut|manifestLoadTimeOut/i.test(det))
      return 'مش قادر يقرا قائمة البث من السيرفر' + st + '.';
    if (/bufferAppendError|bufferAddCodecError|fragParsingError|fragParsingInitSegmentError/i.test(det))
      return 'ترميز القناة مش مدعوم على الجهاز ده (صوت أو صورة) — جرّب جودة أقل.';
    if (/mediaError/i.test(det)) return 'المشغّل الداخلي وقف على البث ده' + st + '.';
    if (/keyLoadError|fragLoadError/i.test(det)) return 'القطعة اللي بعد كده مجتش من السيرفر' + st + '.';
    return '';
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
    vid.muted = (state.vol === 0);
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

  /* الخروج من الشاشة كان بيوقف الصورة بس ويسيب المصدر متصل. على اشتراك
     جهاز واحد (max_connections=1) ده معناه إن الخط يفضل محسوب علينا وإحنا
     بره التطبيق، وأي تشغيل تاني يترفض. بنستنى ٣ ثواني (نقلة سريعة ما تقطعش
     التشغيل) وبعدها نقفل المصدر زي زر الرجوع بالظبط. */
  var BGT = 0, BGCLOSED = false;
  function backgroundClose() {
    clearTimeout(BGT);
    BGT = setTimeout(function () {
      if (LEAVING || document.visibilityState !== 'hidden') return;
      if (!vid && !q.src) return;
      BGCLOSED = true;
      closeConn();
      try { if (vid && vid.parentNode) vid.parentNode.removeChild(vid); } catch (e) {}
      vid = null;
      state.playing = false;
    }, 3000);
  }
  /* رجع للتطبيق: نركّب نفس العنوان من جديد من المكان اللي وقف عنده */
  function foregroundResume() {
    clearTimeout(BGT);
    if (!BGCLOSED) return;
    BGCLOSED = false;
    if (LEAVING || !q.src) return;
    /* المشغّل الأصلي ماسك التسليم: مفيش تسليم تاني لنفس العنوان عند الرجوع
       للصفحة (كان بيبعت العنوان مرتين ويفتح مشغّل ورا التاني) */
    if (NATIVE || HANDOFFS > 0) return;
    COOLDOWN_DONE = false;
    RETRIES = 0;
    startQueue(q.src);
  }
  window.addEventListener('pagehide', stopForBackground, false);
  window.addEventListener('blur', function () { if (document.hidden) { stopForBackground(); backgroundClose(); } }, false);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { stopForBackground(); backgroundClose(); return; }
    foregroundResume();
  }, false);

  /* ---------- controls hide after 8s ---------- */
  /* بند ٧٥ (قرار main ٢٣ ديسمبر): شريط المعلومات `.pinfo` كان بيفضل ثابت
     بخلفية صلبة والناس بتختفي — بقى بيختفي ويرجع **مع نفس اللمسة** اللي
     بترجّع الباقي، ومابيتغيّرش أي مقاس في الصفحة (شفافية بس، مش display)
     فالفيديو مابيتحركش ولا بيتقفّل وهو مخفي. */
  function pinfoEl() { return document.getElementById('pinfo'); }
  function setPinfoHidden(h) {
    var p = pinfoEl();
    if (p) p.classList.toggle('hidden', !!h);
  }
  function showUI() {
    ui.classList.remove('hidden');
    setPinfoHidden(false);
    state.hideAt = Date.now() + 8000;
  }
  function maybeHide() {
    if (Date.now() >= state.hideAt && state.playing) { ui.classList.add('hidden'); setPinfoHidden(true); }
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
  on($('#btn-next'), 'click', function () {
    showUI();
    if (!nextEpisode()) toastMsg('مفيش حلقة بعد دي');
  });
  on($('#btn-prev'), 'click', function () {
    showUI();
    if (!prevEpisode()) toastMsg('مفيش حلقة قبل دي');
  });

  /* مقبض السحب: سحب الدايرة لتحت بيصغّر المشغّل للكارت العائم اللي بيكمل
     شغال فوق الصفحة، بنفس مسار الرجوع */
  var HDL = null;
  function minimizePlayer() {
    showUI();
    toastMsg('المشغّل اتصغّر — بيكمل شغال فوق الصفحة');
    leave();
    setTimeout(function () {
      if (window.history.length > 1) window.history.back();
      else location.href = 'home.html';
    }, 220);
  }
  on($('#handle'), 'pointerdown', function (e) {
    HDL = { y: (e.clientY || 0), moved: 0 };
    try { if (e.pointerId != null && $('#handle').setPointerCapture) $('#handle').setPointerCapture(e.pointerId); } catch (e0) {}
    showUI();
  });
  on($('#handle'), 'pointermove', function (e) {
    if (!HDL) return;
    HDL.moved = Math.max(HDL.moved, Math.abs((e.clientY || 0) - HDL.y));
    if (HDL.moved > 60) { HDL = null; minimizePlayer(); }
  });
  on($('#handle'), 'pointerup', function () { HDL = null; });
  on($('#handle'), 'pointercancel', function () { HDL = null; });

  /* ---------- seek / volume by drag ---------- */
  function seekAt(ev) {
    var r = pbar.getBoundingClientRect();
    var vertical = r.height > r.width;
    var pct;
    if (vertical) {
      var y = (ev.touches ? ev.touches[0].clientY : ev.clientY);
      pct = 1 - Math.min(1, Math.max(0, (y - r.top) / r.height));
    } else {
      /* شريط أفقي: النسبة من الشمال، وبيشتغل مع RTL لأننا بنقيس على المستطيل نفسه */
      var x = (ev.touches ? ev.touches[0].clientX : ev.clientX);
      pct = Math.min(1, Math.max(0, (x - r.left) / r.width));
    }
    state.pos = pct * state.dur;
    apply(); paint();
  }
  function volAt(ev) {
    var r = vbar.getBoundingClientRect();
    var x = (ev.touches ? ev.touches[0].clientX : ev.clientX);
    state.vol = Math.round(100 * (1 - Math.min(1, Math.max(0, (x - r.left) / r.width))));
    if (vid) { vid.volume = state.vol / 100; vid.muted = (state.vol === 0); }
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
  var chosen = {
    subs: (function () { var v = stg('subs', false); return (v === true || v === 'on') ? 'Arabic' : 'off'; })(),
    audio: 'off',
    qual: String(stg('quality', 'auto')),
    speed: '1',
    aspect: String(stg('aspect', 'fit'))
  };
  var sheetTab = 'more';
  /* حالة شيت التنقل: القسم الحالي والعناصر اللي اتجابت */
  var NAV = { mode: '', items: [], busy: false, cur: '' };

  var LISTS = {
    qual: [['auto', 'تلقائي'], ['1080p', '1080p'], ['720p', '720p'], ['480p', '480p'], ['360p', '360p']],
    speed: [['0.5', '0.5×'], ['0.75', '0.75×'], ['1', 'عادي'], ['1.25', '1.25×'], ['1.5', '1.5×'], ['2', '2×']],
    aspect: [['fit', 'ملء الشاشة'], ['stretch', 'تمديد'], ['orig', 'الحجم الأصلي']],
    subs: [['off', 'بدون ترجمة'], ['Arabic', 'عربي'], ['English', 'إنجليزي']],
    audio: [['off', 'إيقاف'], ['Arabic', 'عربي'], ['English', 'إنجليزي']]
  };
  var MORE = [['qual', 'الجودة'], ['speed', 'سرعة التشغيل'], ['aspect', 'نسبة العرض'], ['nav', 'التنقل'],
    ['subs', 'الترجمة'], ['audio', 'الصوت'], ['cast', 'الكاست'], ['lock', 'قفل الشاشة']];

  /* كل سطر في «المزيد» بيقول حالته الحقيقية دلوقتي، مش كلمة عامة زي
     «إيقاف» جانب كل خيار. الحالة بتتقرا من المشغّل نفسه (عنصر الفيديو،
     محرك hls، طبقة الترجمة) — لو الحالة مش معروفة بنقول اللي إحنا متأكدين
     منه بس، ومش بنرسم اختيار لمسار مش موجود. */
  /* اسم مسار الصوت بلغة القارئ: البانل بيسمّي المسارات audio_1/audio_2،
     والاسم ده مابيقولش حاجة لحد */
  function audioName(t, i) {
    var lg = String((t && (t.lang || t.language)) || '').toLowerCase();
    if (/^ar/.test(lg)) return 'عربي';
    if (/^en/.test(lg)) return 'English';
    var nm = String((t && (t.name || t.label)) || '');
    return nm || ('مسار ' + loc(i + 1));
  }

  function audioTracks() {
    var out = [], i, t;
    try {
      if (hlsEngine && hlsEngine.audioTracks && hlsEngine.audioTracks.length > 1) {
        for (i = 0; i < hlsEngine.audioTracks.length; i++) {
          t = hlsEngine.audioTracks[i];
          out.push({ i: i, name: audioName(t, i), on: hlsEngine.audioTrack === i });
        }
        return out;
      }
      if (vid && vid.audioTracks && vid.audioTracks.length > 1) {
        for (i = 0; i < vid.audioTracks.length; i++) {
          t = vid.audioTracks[i];
          out.push({ i: i, name: audioName(t, i), on: !!t.enabled });
        }
      }
    } catch (e) { out = []; }
    return out;
  }

  function applyAudio(i) {
    try {
      if (hlsEngine && hlsEngine.audioTracks && hlsEngine.audioTracks.length > 1) { hlsEngine.audioTrack = i; return true; }
      if (vid && vid.audioTracks && vid.audioTracks.length > 1) {
        for (var k = 0; k < vid.audioTracks.length; k++) vid.audioTracks[k].enabled = (k === i);
        return true;
      }
    } catch (e) {}
    return false;
  }

  /* الجودة: الاختيار بيتطبّق على المستويات الموجودة فعلًا، ولو البث بجودة
     واحدة بنقولها بدل ما نعرض اختيار مالهوش معنى */
  function applyQualPick(v) {
    QUALITY = String(v);
    setSetting('quality', String(v));
    var lv = (hlsEngine && hlsEngine.levels) ? hlsEngine.levels : [], i, pick = -1, want;
    if (!lv.length) return;
    if (v === 'high') { hlsEngine.autoLevelCapping = -1; hlsEngine.currentLevel = lv.length - 1; return; }
    if (v === 'low') { hlsEngine.autoLevelCapping = 0; hlsEngine.currentLevel = 0; return; }
    if (v === 'auto') { hlsEngine.autoLevelCapping = -1; hlsEngine.currentLevel = -1; return; }
    want = Number(String(v).replace(/\D/g, ''));
    for (i = 0; i < lv.length; i++) if (Number(lv[i].height) === want) pick = i;
    if (pick >= 0) { hlsEngine.autoLevelCapping = -1; hlsEngine.currentLevel = pick; }
  }

  function stateOf(k) {
    if (k === 'subs') {
      var s = (window.AYSubs && window.AYSubs.state) ? window.AYSubs.state() : null;
      if (!s) return 'مقفولة';
      if (!s.tracks || (!s.tracks.ar && !s.tracks.en)) return 'مفيش ترجمة';
      if (!s.on) return 'مقفولة';
      return 'مفعّلة · ' + (s.lang === 'en' ? 'English' : 'عربي');
    }
    if (k === 'audio') {
      var n = audioTracks().length;
      return n ? (loc(n) + ' مسارات') : 'مسار واحد';
    }
    if (k === 'cast') return CAST.connected ? ('متصل بـ ' + CAST.connected) : 'مش متصل';
    if (k === 'lock') return LOCK ? 'مقفول' : 'مفتوح';
    if (k === 'qual') {
      var lv = (hlsEngine && hlsEngine.levels) ? hlsEngine.levels.length : 0;
      if (lv === 1) return 'جودة واحدة';
      var m = String(stg('quality', 'auto'));
      if (m === 'high') return 'أعلى جودة';
      if (m === 'low') return 'أقل جودة';
      return labelOf(k);
    }
    return labelOf(k);
  }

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

  /* بند ٦٩: تبويبات الشيت كأزرار مدوّرة — الترجمات · الصوت · جودة الفيديو ·
     المزيد. الشيت كان قائمة مسطّحة طويلة (٨ سطور) وده اللي كان ناقص. */
  var SHEET_TABS = [['subs', 'ترجمة'], ['audio', 'صوت'], ['qual', 'جودة'], ['more', 'المزيد']];
  function tabsHTML(active) {
    var out = '<div class="sheet-tabs">', i;
    for (i = 0; i < SHEET_TABS.length; i++) {
      out += '<button class="stab' + (SHEET_TABS[i][0] === active ? ' is-on' : '') + '" type="button" data-tab="' +
        SHEET_TABS[i][0] + '">' + SHEET_TABS[i][1] + '</button>';
    }
    return out + '</div>';
  }

  function paintSheet() {
    var h = '', i, list;
    try { document.body.setAttribute('data-sheet', sheetTab); } catch (e) {}
    if (sheetTab === 'more') {
      $('#sheet-title').textContent = 'المزيد';
      if (EPS.length && EPI + 1 < EPS.length) {
        h += '<button class="opt row next-ep" type="button" data-k="next-ep"><span>الحلقة التالية</span>' +
          '<b>' + (EPS[EPI + 1].episode_num || EPI + 2) + '</b></button>';
      }
      h += tabsHTML('more');
      h += '<button class="opt row sub-file" type="button" data-k="subfile"><span>ترجمة من ملف</span><b>srt / vtt</b></button>';
      for (i = 0; i < MORE.length; i++) {
        var k = MORE[i][0];
        var val = k === 'multi' ? 'شاشة واحدة' : (k === 'info' ? '' : stateOf(k));
        h += '<button class="opt row" type="button" data-k="' + k + '"><span>' + MORE[i][1] + '</span>' +
          '<b>' + val + '</b></button>';
      }
    } else if (sheetTab === 'audio') {
      $('#sheet-title').textContent = 'الصوت';
      h += tabsHTML('audio');
      var at = audioTracks();
      if (!at.length) {
        h += '<p class="sheet-note">البث ده فيه مسار صوت واحد.</p>';
      } else {
        for (i = 0; i < at.length; i++) {
          h += '<button class="opt' + (at[i].on ? ' is-on' : '') + '" type="button" data-at="' + at[i].i + '">' +
            '<i class="dot"></i><span>' + at[i].name + '</span></button>';
        }
      }
      h += '<button class="opt row' + (state.vol === 0 ? ' is-on' : '') + '" type="button" data-k="audio-off">' +
        '<span>إيقاف الصوت</span><b>' + (state.vol === 0 ? '✓' : '') + '</b></button>';
      /* تأخير الصوت: مخفي على الأجهزة الضعيفة، وبيقول «مش متاح» لو الصوت
         مش مقبوض (CORS) — بدل زرار بيكدب */
      if (!perfLow()) {
        if (audioBlocked) {
          h += '<p class="sheet-note">تأخير الصوت مش متاح على القناة دي.</p>';
        } else {
          h += '<div class="opt row delay-row"><span>تأخير الصوت</span><b id="ad-val">' + fmtAudioDelay(AUDELAY) + '</b>' +
            '<button class="dbtn" type="button" data-ad="-1" aria-label="قدّم الصوت">−</button>' +
            '<button class="dbtn" type="button" data-ad="1" aria-label="أخّر الصوت">+</button></div>';
        }
      }
      h += '<button class="opt row back" type="button" data-k="back"><span>رجوع</span></button>';
    } else if (sheetTab === 'cast') {
      $('#sheet-title').textContent = 'الكاست';
      h += '<div class="sheet-info" id="cast-box"><span>بندوّر على أجهزة على الشبكة…</span></div>' +
        '<button class="opt row" type="button" data-k="cast-scan"><span>دوّر تاني</span><b>تحديث</b></button>';
      setTimeout(castPaint, 30);
    } else if (sheetTab === 'nav') {
      /* بند ٧١: التنقل من جوه المشغّل — قائمة التشغيل · القنوات · الأفلام.
         المشغّل نفسه هو اللي بيتغيّر، مش بنقفل ونروح للتطبيق. */
      $('#sheet-title').textContent = 'التنقل';
      if (NAV.mode === 'pl') {
        var pls = (window.AYStore && window.AYStore.list) ? window.AYStore.list() : [];
        for (i = 0; i < pls.length; i++) {
          h += '<button class="opt row' + (pls[i].id === (NAV.cur || '') ? ' is-on' : '') + '" type="button" data-nav="pl" data-id="' +
            pls[i].id + '"><span>' + (pls[i].name || 'قائمة') + '</span><b>' + (pls[i].type === 'xtream' ? 'Xtream' : 'M3U') + '</b></button>';
        }
        if (!pls.length) h += '<p class="sheet-note">مفيش قوائم متسجلة.</p>';
      } else if (NAV.mode === 'live') {
        if (NAV.busy) h += '<p class="sheet-note">بنجيب القنوات…</p>';
        for (i = 0; i < NAV.items.length; i++) {
          h += '<button class="opt row" type="button" data-nav="live" data-id="' + NAV.items[i].id + '" data-name="' +
            String(NAV.items[i].name || '').replace(/"/g, '&quot;') + '"><span>' + NAV.items[i].name + '</span></button>';
        }
        if (!NAV.busy && !NAV.items.length) h += '<p class="sheet-note">مفيش قنوات في القائمة دي.</p>';
      } else if (NAV.mode === 'vod') {
        if (NAV.busy) h += '<p class="sheet-note">بنجيب الأفلام…</p>';
        for (i = 0; i < NAV.items.length; i++) {
          h += '<button class="opt row" type="button" data-nav="vod" data-id="' + NAV.items[i].id + '" data-name="' +
            String(NAV.items[i].name || '').replace(/"/g, '&quot;') + '"><span>' + NAV.items[i].name + '</span></button>';
        }
        if (!NAV.busy && !NAV.items.length) h += '<p class="sheet-note">مفيش أفلام في القائمة دي.</p>';
      } else {
        h += '<button class="opt row" type="button" data-nav="go" data-id="live"><span>القنوات</span><b>مباشر</b></button>';
        h += '<button class="opt row" type="button" data-nav="go" data-id="vod"><span>الأفلام</span><b>فيديو</b></button>';
        h += '<button class="opt row" type="button" data-nav="go" data-id="pl"><span>قائمة التشغيل</span><b>' +
          ((window.AYStore && window.AYStore.list) ? window.AYStore.list().length : 0) + '</b></button>';
      }
      h += '<button class="opt row back" type="button" data-k="back"><span>رجوع</span></button>';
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
        '<span>الحالة: ' + (attempt.status ? 'HTTP ' + attempt.status : 'مفيش رد') + '</span>' +
        '</div>' +
        '<button class="opt row back" type="button" data-k="back"><span>رجوع</span></button>';
    } else {
      $('#sheet-title').textContent = '';
      for (i = 0; i < MORE.length; i++) if (MORE[i][0] === sheetTab) $('#sheet-title').textContent = MORE[i][1];
      list = LISTS[sheetTab] || [];
      /* الترجمة: بنعرض بس اللغات اللي البث ده فيه ملف ليها فعلًا */
      if (sheetTab === 'subs' && window.AYSubs && window.AYSubs.state) {
        var tr = window.AYSubs.state().tracks || {};
        var offRow = null, oi;
        for (oi = 0; oi < list.length; oi++) if (list[oi][0] === 'off') offRow = list[oi];
        if (!tr.ar && !tr.en) list = offRow ? [offRow] : [];
        else list = list.filter(function (r) { return r[0] === 'off' || (r[0] === 'Arabic' && tr.ar) || (r[0] === 'English' && tr.en); });
      }
      if (sheetTab === 'subs' || sheetTab === 'qual') h += tabsHTML(sheetTab);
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
        /* تأخير الترجمة: السطر اللي بيسبق الصوت أو بيتأخر عنه */
        h += '<div class="opt row delay-row"><span>تأخير الترجمة</span><b id="sd-val">' + fmtDelay(SUBDELAY) + '</b>' +
          '<button class="dbtn" type="button" data-sd="-1" aria-label="قدّم الترجمة">−</button>' +
          '<button class="dbtn" type="button" data-sd="1" aria-label="أخّر الترجمة">+</button></div>';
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
    /* سطر «بنجهّز التشغيل» مايبانش فوق الشيت وهو مفتوح */
    try { document.body.classList.add('sheet-open'); } catch (e) {}
    showUI();
  }
  function closeSheet() {
    NAV.mode = ''; NAV.items = []; NAV.busy = false;
    $('#sheet').classList.remove('is-on');
    $('#sheet').setAttribute('aria-hidden', 'true');
    try { document.body.classList.remove('sheet-open'); } catch (e) {}
  }

  on($('#btn-more'), 'click', function () { openSheet('more'); });

  /* The controls at the top of the screen. They were drawn and never
     connected: he pressed all three and nothing happened, which is exactly
     what he reported. */
  /* بند ٧٣ (قرار main ٢٢ ديسمبر): زرار «تدوير» نفسه بيعمل ملء شاشة + تثبيت
     أفقي في نفس الدوسة — مفيش زرار تالت في الصف العلوي.
     - موبايل: fullscreen، ولو الجهاز رفضه بنرجع للدوران بالـCSS زي الأول.
     - كمبيوتر: fullscreen بس (الدوران ملهوش معنى هناك).
     - الخروج من fullscreen بيرجّع المشغّل زي ما هو: نفس الموضع ونفس التشغيل. */
  function say(m) {
    if (window.AYShell && window.AYShell.toast) window.AYShell.toast(m);
    else if (window.AYToast) window.AYToast(m);
  }
  function isPhone() {
    try {
      return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints || 0) > 1;
    } catch (e) { return false; }
  }
  function cssRotate() {
    document.body.classList.toggle('is-rot');
    say(document.body.classList.contains('is-rot') ? 'الصورة مدوّرة' : 'الصورة في وضعها');
  }
  on($('#btn-rotate'), 'click', function () {
    showUI();
    var el = document.documentElement;
    if (document.fullscreenElement) {
      try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
      var ex = document.exitFullscreen && document.exitFullscreen();
      if (ex && ex.catch) ex.catch(function () {});
      return;
    }
    if (!el.requestFullscreen) { cssRotate(); return; }          /* متصفح بلا fullscreen */
    var pr = el.requestFullscreen();
    if (!pr || !pr.then) { cssRotate(); return; }
    pr.then(function () {
      if (!isPhone()) return;                                     /* كمبيوتر: fullscreen بس */
      try {
        if (screen.orientation && screen.orientation.lock) {
          var lk = screen.orientation.lock('landscape');
          if (lk && lk.catch) lk.catch(function () {});
        }
      } catch (e) {}
      say('ملء الشاشة');
    }).catch(function () { cssRotate(); });                       /* رفض fullscreen: دوران CSS */
  });
  on($('#btn-pip'), 'click', function () {
    showUI();
    var say = function (m) { if (window.AYShell && window.AYShell.toast) window.AYShell.toast(m); else if (window.AYToast) window.AYToast(m); };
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
    var tabBtn = e.target.closest ? e.target.closest('.stab') : null;
    if (tabBtn) { openSheet(tabBtn.getAttribute('data-tab')); return; }
    /* شيت التنقل (بند ٧١) */
    var navBtn = e.target.closest ? e.target.closest('[data-nav]') : null;
    if (navBtn) {
      var nk = navBtn.getAttribute('data-nav'), nid = navBtn.getAttribute('data-id') || '';
      if (nk === 'go') {
        NAV.mode = nid; NAV.items = []; NAV.busy = true;
        var plx = window.AYStore ? window.AYStore.active() : null;
        NAV.cur = plx ? plx.id : '';
        paintSheet();
        if (nid === 'live' && window.AYData) {
          window.AYData.live(plx, function (er, list) {
            NAV.busy = false; NAV.items = (list || []).slice(0, 40).map(function (x) { return { id: x.stream_id || x.id, name: x.name || '' }; });
            if (sheetTab === 'nav') paintSheet();
          });
        } else if (nid === 'vod' && window.AYData) {
          window.AYData.vod(plx, function (er, list) {
            NAV.busy = false; NAV.items = (list || []).slice(0, 40).map(function (x) { return { id: x.stream_id || x.id, name: x.name || '' }; });
            if (sheetTab === 'nav') paintSheet();
          });
        } else { NAV.busy = false; paintSheet(); }
        return;
      }
      if (nk === 'pl') {
        if (window.AYStore && window.AYStore.use) window.AYStore.use(nid);
        NAV.mode = 'live'; NAV.items = []; NAV.busy = true; NAV.cur = nid;
        paintSheet();
        if (window.AYData) {
          window.AYData.live(window.AYStore ? window.AYStore.active() : null, function (er, list) {
            NAV.busy = false; NAV.items = (list || []).slice(0, 40).map(function (x) { return { id: x.stream_id || x.id, name: x.name || '' }; });
            if (sheetTab === 'nav') paintSheet();
          });
        }
        return;
      }
      if (nk === 'live' || nk === 'vod') {
        /* نفس المشغّل بيفتح العنصر الجديد — من غير ما نقفل ونرجع للتطبيق */
        location.href = 'player.html?id=' + encodeURIComponent(nid) +
          '&title=' + encodeURIComponent(navBtn.getAttribute('data-name') || '') + (nk === 'live' ? '&live=1' : '');
        return;
      }
    }
    /* أزرار تأخير الصوت */
    var adBtn = e.target.closest ? e.target.closest('[data-ad]') : null;
    if (adBtn) {
      var adir = Number(adBtn.getAttribute('data-ad')) || 0;
      var prevA = AUDELAY;
      AUDELAY = Math.round((AUDELAY + adir * AUDSTEP) * 100) / 100;
      if (AUDELAY > AUDMAX) AUDELAY = AUDMAX;
      if (AUDELAY < -AUDMAX) AUDELAY = -AUDMAX;
      if (Math.abs(AUDELAY) < 0.01) AUDELAY = 0;
      var okA = audioApply();
      if (!okA && AUDELAY !== 0) {
        AUDELAY = prevA;
        paintSheet();
        if (window.AYShell && window.AYShell.toast) window.AYShell.toast('تأخير الصوت مش متاح على القناة دي');
        return;
      }
      setSetting('audioDelay', AUDELAY);
      var av = document.getElementById('ad-val');
      if (av) av.textContent = fmtAudioDelay(AUDELAY);
      if (window.AYShell && window.AYShell.toast) window.AYShell.toast('تأخير الصوت ' + fmtAudioDelay(AUDELAY));
      return;
    }
    /* أزرار تأخير الترجمة جوّه صف مش زرار، فبتتقري قبل فرع .opt */
    var sdBtn = e.target.closest ? e.target.closest('[data-sd]') : null;
    if (sdBtn) {
      var dir = Number(sdBtn.getAttribute('data-sd')) || 0;
      SUBDELAY = Math.round((SUBDELAY + dir * SUBSTEP) * 100) / 100;
      if (SUBDELAY > SUBMAX) SUBDELAY = SUBMAX;
      if (SUBDELAY < -SUBMAX) SUBDELAY = -SUBMAX;
      if (Math.abs(SUBDELAY) < 0.01) SUBDELAY = 0;
      setSetting('subDelay', SUBDELAY);
      var sv = document.getElementById('sd-val');
      if (sv) sv.textContent = fmtDelay(SUBDELAY);
      if (window.AYShell && window.AYShell.toast) window.AYShell.toast('تأخير الترجمة ' + fmtDelay(SUBDELAY));
      return;
    }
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
    if (k === 'subfile') { closeSheet(); pickSubFile(); return; }
    if (k === 'audio-off') {
      state.vol = 0;
      if (vid) { vid.volume = 0; vid.muted = true; }
      paint(); paintSheet();
      return;
    }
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
      if (window.AYShell && window.AYShell.toast) window.AYShell.toast('تعدد الشاشات بيشتغل في نسخة التلفاز');
      return;
    }
    if (k) { sheetTab = k; paintSheet(); if (k === 'cast') castScan(); return; }
    var atI = b.getAttribute('data-at');
    if (atI != null) {
      if (!applyAudio(Number(atI)) && window.AYShell && window.AYShell.toast) window.AYShell.toast('الجهاز ده مابيسمحش بتبديل الصوت');
      paintSheet();
      return;
    }
    if (v == null) return;
    chosen[sheetTab] = v;
    if (sheetTab === 'qual') applyQualPick(v);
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

  /* ---------- وضع التجربة (?dev=1) ----------
     شاشة صغيرة بتقول: المحرّك، حالة الـHTTP، عدد الاتصالات اللي التطبيق
     فاتحها، وحالة الفيديو. لقطة واحدة تكفي بدل ما حد يبعت لوجات. */
  if (/[?&]dev=1/.test(location.search)) {
    var dv = document.createElement('div');
    dv.id = 'ay-dev';
    dv.style.cssText = 'position:fixed;top:6px;left:6px;z-index:9999;direction:rtl;' +
      'background:rgba(0,0,0,.78);color:#fff;font:11px/1.5 system-ui,sans-serif;' +
      'padding:6px 8px;border-radius:8px;max-width:88%;pointer-events:none;white-space:pre-line';
    document.body.appendChild(dv);
    var dvPath = function (u) {
      var t = safeUrl(u);
      return t.length > 58 ? t.slice(0, 58) + '…' : t;
    };
    setInterval(function () {
      var v = document.querySelector('video');
      var conns = INFLIGHT + (v && v.getAttribute('src') ? 1 : 0);
      var nVid = document.querySelectorAll('video').length;
      var nCard = document.querySelectorAll('.play-err').length;
      dv.textContent = 'مشغّلات: ' + loc(nVid) + ' · كروت: ' + loc(nCard) +
        '\nقائمة: ' + loc(QUEUE.length) + ' · QI: ' + loc(QI) + ' · تسليمات: ' + loc(HANDOFFS) +
        '\nالمحرّك: ' + (diagBits.engine || '—') +
        '\nالاتصالات: ' + loc(conns) +
        '\nالحالة: ' + (attempt.status || '—') +
        '\nrs: ' + (v ? v.readyState : '—') + ' · t: ' + (v ? Math.round(v.currentTime) : '—') +
        '\n' + dvPath(attempt.url || q.src || '');
    }, 700);
  }

  /* ---------- boot ---------- */
  gestures();
  if (q.title) document.title = q.title + ' — Yasin Player';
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
      epi: EPI, eps: EPS.length,
      time: $('#time').textContent
    };
  };
})();
