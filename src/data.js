/* Xtream Codes client. ES5 + XHR on purpose (old Android WebViews).

   Every player_api request goes through one queue: one request open at a
   time, the next starting only after the previous one has been answered or
   given up. Resellers commonly allow a single concurrent connection, and a
   second parallel call is then refused while the first is still running,
   which reads on screen as "the rows fail and the hero works". */
(function (g) {
  'use strict';

  /* host and password in one place: the stored host already carries its scheme,
     and the password lives in AYStore (masked at rest), never on the player object */
  function hostOf(pl) {
    var h = String(pl.host || '').replace(/\/+$/, '');
    if (h && !/^https?:\/\//i.test(h)) h = 'http://' + h;
    return h;
  }
  function cred(pl) {
    var p = '';
    try { p = window.AYStore.password(pl.id) || ''; } catch (e) { p = ''; }
    return p || pl.pass || '';
  }
  function baseUrl(pl) {
    /* العنوان الخام: الوسيط بياخده في طبقة الطلب نفسها (proxy.js) بعد ما
       يكتمل العنوان بـaction — لو لفيناه هنا، الـaction كان هيقع بره u */
    return hostOf(pl) + '/player_api.php?username=' + encodeURIComponent(pl.user) +
      '&password=' + encodeURIComponent(cred(pl));
  }

  /* ---------- the queue ---------- */
  /* The panel states how many connections the subscription allows
     (user_info.max_connections) and how many are busy right now
     (user_info.active_cons). The app never opens more than what is left,
     and never more than one when the panel says nothing. */
  var q = [], LOG = [], LOGMAX = 80;
  var running = 0;
  var capInfo = { max: 0, act: 0, at: 0 };
  var CKEY = 'aytv.cap.v1';

  try {
    var stored = JSON.parse(localStorage.getItem(CKEY));
    if (stored && stored.max > 0 && (Date.now() - (stored.at || 0)) < 86400000) {
      capInfo = stored;
    }
  } catch (e) {}

  function capNow() {
    if (!capInfo.max) return 1;
    return Math.max(1, capInfo.max - (Number(capInfo.act) || 0));
  }
  function learn(j) {
    var ui = j && j.user_info;
    if (!ui) return;
    var m = Number(ui.max_connections), a = Number(ui.active_cons);
    if (!isFinite(m) || m <= 0) return;
    capInfo = { max: m, act: isFinite(a) ? a : 0, at: Date.now() };
    try { localStorage.setItem(CKEY, JSON.stringify(capInfo)); } catch (e) {}
  }

  function note(action, ms, outcome) {
    LOG.push({ a: action || 'info', ms: ms, r: outcome });
    if (LOG.length > LOGMAX) LOG.shift();
  }
  function pump() {
    while (running < capNow() && q.length) {
      var job = q.shift();
      running++;
      job(function release() {
        running--;
        setTimeout(pump, 60);          /* a short gap: some panels count the socket */
      });
    }
  }
  function enqueue(job, front) {
    if (front) q.unshift(job); else q.push(job);
    pump();
  }
  function depth() { return q.length + running; }

  /* ---------- one request ---------- */
  var INFLIGHT = {};
  function get(url, timeout, cb, direct) {
    var xhr = new XMLHttpRequest(), done = false, t0 = Date.now();
    /* نفس الطلب لو اتعاد واللي قبله لسه شغال: القديم بيتلغى، فمافيش طلبات متراكمة ورا بعضها */
    var ikey = url + (direct ? '#d' : '');
    var old = INFLIGHT[ikey];
    if (old) { try { old.abort(); } catch (e9) {} }
    function once(err, text) { if (done) return; done = true; cb(err, text, Date.now() - t0); }
    /* direct=true: الطلب بيخرج من الجهاز نفسه، مش من الوسيط */
    try {
      if (window.AYProxy && window.AYProxy.rawMode) window.AYProxy.rawMode(!!direct);
      xhr.open('GET', url, true);
    } catch (e) {
      try { if (window.AYProxy && window.AYProxy.rawMode) window.AYProxy.rawMode(false); } catch (e1) {}
      once({ status: 0, net: true }); return xhr;
    } finally {
      try { if (window.AYProxy && window.AYProxy.rawMode) window.AYProxy.rawMode(false); } catch (e2) {}
    }
    xhr.timeout = timeout;
    xhr.onload = function () {
      if (xhr.status < 200 || xhr.status >= 300) { once({ status: xhr.status }); return; }
      once(null, xhr.responseText);
    };
    xhr.onerror = function () { once({ status: 0, net: true }); };
    xhr.ontimeout = function () { once({ status: 0, timeout: true }); };
    xhr.onabort = function () { once({ status: 0, abort: true }); };
    INFLIGHT[ikey] = xhr;
    try { xhr.send(); } catch (e) { once({ status: 0, net: true }); }
    return xhr;
  }

  /* a failure worth one more try: the line dropped, the panel was busy, or
     the answer was cut. A 401/403 is a real refusal and is not retried. */
  function transient(err) {
    if (!err) return false;
    if (err.net || err.timeout || err.abort || err.parse) return true;
    if (err.status === 0 || err.status === 408 || err.status === 429) return true;
    return err.status >= 500;
  }

  /* the panel refusing because every connection is busy: this is the
     documented answer, and it deserves its own words on screen */
  /* a connection limit is what the panel says it is. 401 and 403 are refused
     credentials, not a busy account: telling him «كل الاتصالات مستخدمة» for a
     blocked subscription sends him to fix the wrong thing. */
  function isBusy(err, text, j) {
    if (err) return err.status === 429;
    if (j && j.user_info && Number(j.user_info.auth) === 0) return false;
    if (typeof text === 'string' && text.indexOf('USER_ALREADY_CONNECTED') > -1) return true;
    return false;
  }
  function busyError() {
    return { limit: true, max: capInfo.max || 0 };
  }

  /* action: the player_api action, or '' for the account call.
     opts.extra: more query parameters, already encoded.
     opts.tries: attempts (default 2). opts.timeout: ms (default 20000).
     opts.priority: put it at the head of the queue (a screen is waiting on it).
     opts.budget: 'play' for anything a screen needs before it can show. */
  /* ---------- كتالوج كبير: تحليل على دفعات + دمج (فرع tv-native-stage) ----------
     JSON.parse واحد على رد ٢٠ ميجا بيقفل الواجهة ثواني. هنا بنقطّع المصفوفة
     لأجزاء، بنحلّل كل جزء لوحده، وبنفسح للحدث loop بين الأجزاء عشان الشاشة
     ترسم وتستجيب وهي بتستقبل. */
  function parseListProgressively(text, onBlock, done) {
    var s2 = String(text || '');
    var start = s2.indexOf('['), end = s2.lastIndexOf(']');
    if (start < 0 || end <= start) { done(); return; }
    var pos = start + 1, depth = 0, inStr = false, esc = false, itemStart = -1;
    var buf = [], CHUNK = 400;

    function flush() {
      if (!buf.length) return;
      var arr = [];
      try { arr = JSON.parse('[' + buf.join(',') + ']'); } catch (e) { arr = []; }
      buf = [];
      if (arr.length) onBlock(arr);
    }

    function step() {
      var t0 = Date.now();
      while (pos <= end) {
        var c = s2.charAt(pos);
        if (inStr) {
          if (esc) esc = false;
          else if (c === '\\') esc = true;
          else if (c === '"') inStr = false;
          pos++;
          continue;
        }
        if (c === '"') { inStr = true; pos++; continue; }
        if (c === '{') {
          if (depth === 0) itemStart = pos;
          depth++; pos++; continue;
        }
        if (c === '}') {
          depth--;
          if (depth === 0 && itemStart >= 0) {
            buf.push(s2.slice(itemStart, pos + 1));
            itemStart = -1;
            pos++;
            /* pos لازم يتعدّى القوس قبل الخروج، وإلا الدفعة الجاية تبدأ
               بـ} وتقلّل العمق لواحد زيادة فيتوقف التحليل */
            if (buf.length >= CHUNK) { flush(); break; }
            continue;
          }
          pos++; continue;
        }
        pos++;
        /* كل ١٢ مللي بنسيب الواجهة تتنفس */
        if ((pos & 0x3ff) === 0 && Date.now() - t0 > 12) { flush(); break; }
      }
      if (pos <= end) { setTimeout(step, 0); return; }
      flush();
      done();
    }
    setTimeout(step, 0);
  }

  /* الدمج بدل المسح: العنصر اللي موجود بنفس الـid بنعيد استخدامه (بترتيب
     الرد الجديد) وبنحدّث حقوله، والجديد بيتضاف، واللي اتشال بيختفي */
  var LISTCACHE = {};
  function listKey(it) { return String((it && (it.stream_id || it.series_id || it.id)) || ''); }
  function mergeList(kind, list) {
    var prev = LISTCACHE[kind];
    if (!prev || !prev.length) { LISTCACHE[kind] = list.slice(); return list; }
    var byId = {}, i, k;
    for (i = 0; i < prev.length; i++) { k = listKey(prev[i]); if (k) byId[k] = prev[i]; }
    var out = [];
    for (i = 0; i < list.length; i++) {
      k = listKey(list[i]);
      if (!k) continue;
      var old = byId[k];
      if (old) {
        var o = {}, kk;
        for (kk in old) if (old.hasOwnProperty(kk)) o[kk] = old[kk];
        for (kk in list[i]) if (list[i].hasOwnProperty(kk)) o[kk] = list[i][kk];
        out.push(o);
      } else out.push(list[i]);
    }
    LISTCACHE[kind] = out;
    return out;
  }

  function api(pl, action, cb, opts) {
    opts = opts || {};
    var tries = opts.tries || 2;
    /* مهلة واحدة لكل طلب: 20 ثانية. الطلبات بقت بتعدّي على الوسيط (Cloudflare)
       وده بيزوّد زمن الرد، وسيرفرات كتير مش سريعة — 8 ثواني كانت بتخلّي
       الشاشة تفشل وسيرفر شغال لسه بيرد. محاولة تانية بعد ثانيتين. */
    var timeout = opts.timeout || 20000;
    var url = baseUrl(pl) + (action ? '&action=' + action : '') + (opts.extra || '');
    var attempt = 0;
    /* الوسيط ممكن يكون هو السبب: سيرفرات المزوّدين بترفض شبكات السيرفرات
       (403) أو بتقبل نفس الطلب من جهاز المستخدم. لما الوسيط يفشل، بنجرّب
       الطلب المباشر مرة واحدة قبل ما نقول للمستخدم إن السيرفر رفض. */
    var directTried = false;
    enqueue(function (release) {
      function go() {
        attempt++;
        var viaDirect = directTried;
        get(url, timeout, function (err, text, ms) {
          if (err) {
            note(action, ms, (viaDirect ? 'direct ' : '') + (err.status ? 'http ' + err.status : (err.timeout ? 'timeout' : 'net')));
            if (isBusy(err)) { release(); cb(busyError()); return; }
            if (!viaDirect && window.AYProxy && window.AYProxy.need && window.AYProxy.need(url)) {
              directTried = true;
              setTimeout(go, 0);
              return;
            }
            if (transient(err) && attempt < tries) { setTimeout(go, 2000); return; }
            release();
            cb(err);
            return;
          }
          if (typeof text === 'string' && text.indexOf('USER_ALREADY_CONNECTED') > -1) {
            note(action, ms, 'busy');
            release();
            cb(busyError());
            return;
          }
          var j = null, tp = performance.now();
          /* رد كبير: تحليل على دفعات، وكل دفعة بتتبعت للشاشة عشان ترسم */
          if (opts.stream && typeof text === 'string' && text.length > 1200000) {
            var acc = [];
            parseListProgressively(text, function (block) {
              for (var bi = 0; bi < block.length; bi++) acc.push(block[bi]);
              if (opts.onBlock) { try { opts.onBlock(block, acc.length); } catch (eB) {} }
            }, function () {
              if (window.AYPerf && window.AYPerf.parse) window.AYPerf.parse(performance.now() - tp);
              learn(acc);
              note(action, ms, 'ok ' + acc.length + ' (stream)');
              release();
              cb(null, acc);
            });
            return;
          }
          try { j = JSON.parse(text); } catch (e) { j = null; }
          if (window.AYPerf && window.AYPerf.parse) window.AYPerf.parse(performance.now() - tp);
          if (j === null) {
            note(action, ms, 'unparsable');
            /* رد مش JSON ساعات بيكون صفحة حجب من الوسيط نفسه: بنجرّب مباشر */
            if (!viaDirect && window.AYProxy && window.AYProxy.need && window.AYProxy.need(url)) {
              directTried = true;
              setTimeout(go, 0);
              return;
            }
            if (attempt < tries) { setTimeout(go, 2000); return; }
            release();
            cb({ parse: true });
            return;
          }
          learn(j);
          /* the panel says the login is wrong: that is not a connection limit,
             and telling him «كل الاتصالات مستخدمة» for a bad password sends him
             to fix the wrong thing */
          if (j.user_info && Number(j.user_info.auth) === 0) {
            note(action, ms, 'auth 0');
            release();
            cb({ auth: true, status: Number(j.user_info.status || 0) });
            return;
          }
          if (!j || (!Array.isArray(j) && !opts.obj && !j.user_info)) {
            note(action, ms, 'empty');
            release();
            cb({ empty: true });
            return;
          }
          note(action, ms, Array.isArray(j) ? 'ok ' + j.length : 'ok');
          release();
          cb(null, j);
        }, viaDirect);
      }
      go();
    }, opts.priority);
  }

  /* the stream address for a channel: the server's own direct link when it
     gives one, otherwise the panel's standard /live/user/pass/id.m3u8 shape */
  /* A panel can put a live-shaped link in a film's or an episode's
     direct_source field — his panel does exactly that, which is how a film
     reached ExoPlayer on the live path and died with 3003. A direct link is
     only used when it is the right kind of link for the item. */
  function sameKindDirect(u, kind) {
    if (!u) return false;
    var s = String(u), m = s.match(/^https?:\/\/[^\/]+(\/[^?#]*)/i), p = m ? m[1] : s;
    if (kind === 'movie') return /\/movie\//i.test(p);
    if (kind === 'series') return /\/series\//i.test(p);
    /* live needs the same proof as a film: user, password, id. His panel puts
       host/live/<user> in direct_source, which has the word live in it and
       nothing else, so a bare path test let it through and the player got a
       page address instead of a stream. */
    if (kind === 'live') return /^https?:\/\/[^\/]+\/live\/[^\/?#]+\/[^\/?#]+\/[^\/?#]+(\.[a-z0-9]{2,5})?([?#]|$)/i.test(s);
    return true;
  }

  /* LIVE: /live/<user>/<pass>/<id>.<m3u8|ts>. Its own builder, its own
     extension rule (the interface switch), never used for anything else. */
  function liveAddress(pl, ch) {
    if (ch && sameKindDirect(ch.direct_source, 'live')) return ch.direct_source;
    var host = hostOf(pl);
    /* the panel serves the same channel as HLS or as MPEGTS, and which one
       works is a per-device fact, so the switch decides the address */
    var ext = '.m3u8';
    try {
      if (window.AYShell && window.AYShell.setting && window.AYShell.setting('streamIface', 'm3u8') === 'ts') ext = '.ts';
    } catch (e) {}
    return host + '/live/' + encodeURIComponent(pl.user) + '/' +
      encodeURIComponent(cred(pl)) + '/' + ch.stream_id + ext;
  }
  /* an M3U channel carries its own address; a panel channel has to be built */
  function liveUrlFor(pl, ch) {
    if (ch && ch.url) return ch.url;
    /* a MAC portal hands the address itself, in the channel's own cmd */
    if (pl && pl.type === 'mac' && ch && ch.cmd && window.AYMac) return window.AYMac.urlOf(ch.cmd);
    return liveAddress(pl, ch);
  }
  var liveUrl = liveUrlFor;

  /* how many listings to ask for per channel: a guide row shows a few hours,
     and six entries rarely covers them */
  /* panels send the listing title and description base64-encoded; printed raw
     they read as a block of letters. Decode when the bytes really are text and
     keep the original when they are not. */
  function epgText(v) {
    var s = String(v == null ? '' : v);
    if (!/^[A-Za-z0-9+\/=]{8,}$/.test(s)) return s;
    try {
      var bin = atob(s), out = '';
      for (var i = 0; i < bin.length; i++) out += '%' + ('00' + bin.charCodeAt(i).toString(16)).slice(-2);
      var t = decodeURIComponent(out);
      return /[\u0600-\u06FFA-Za-z]/.test(t) && t.indexOf('\uFFFD') < 0 ? t : s;
    } catch (e) { return s; }
  }
  var EPG_LIMIT = 24;

  /* the same address from the channel id alone, for a player that arrived
     without one: the shape is fixed by the panel's interface switch */
  function liveById(pl, id) {
    if (!pl || !id) return '';
    var ext = '.m3u8';
    try {
      if (window.AYShell && window.AYShell.setting && window.AYShell.setting('streamIface', 'm3u8') === 'ts') ext = '.ts';
    } catch (e) {}
    return hostOf(pl) + '/live/' + encodeURIComponent(pl.user) + '/' +
      encodeURIComponent(cred(pl)) + '/' + encodeURIComponent(id) + ext;
  }

  /* the film's own address on the panel: /movie/user/pass/id.ext, with the
     server's direct link when it sends one */
  /* The addresses a film could live at, in the order worth trying. A panel
     stores one file per title under its own extension, and the extension is
     not always in the list: the film info carries it, the list often does not.
     Guessing mkv when the panel holds mp4 answers 404 on every film, so the
     candidates are built from what the panel actually said, and the plain mp4
     and mkv shapes are kept as the last resort to try, not as an answer. */
  /* خريطة host→امتداد: أول امتداد ينجح على سيرفر معيّن بيتسجّل، والمرة
     الجاية يبدأ بيه. لو السيرفر رفضه بعد كده، بنمسحه ونرجع للمرشحين العاديين. */
  var EXTMAP = 'aytv.extmap.v1';
  function extMap() {
    try { return JSON.parse(localStorage.getItem(EXTMAP) || '{}') || {}; } catch (e) { return {}; }
  }
  function hostKey(pl) { return String(hostOf(pl) || '').toLowerCase(); }
  function getExt(pl, kind) {
    var m = extMap(), h = m[hostKey(pl)];
    return (h && h[kind || 'vod']) ? String(h[kind || 'vod']) : '';
  }
  function setExt(pl, kind, ext) {
    if (!ext) return;
    try {
      var m = extMap(), h = m[hostKey(pl)] || {};
      if (h[kind || 'vod'] === ext) return;
      h[kind || 'vod'] = String(ext);
      m[hostKey(pl)] = h;
      localStorage.setItem(EXTMAP, JSON.stringify(m));
    } catch (e) {}
  }
  function forgetExt(pl, kind) {
    try {
      var m = extMap(), h = m[hostKey(pl)] || {};
      if (!h[kind || 'vod']) return;
      delete h[kind || 'vod'];
      m[hostKey(pl)] = h;
      localStorage.setItem(EXTMAP, JSON.stringify(m));
    } catch (e) {}
  }

  function vodCandidates(pl, it) {
    var out = [], seen = {}, ext = [], host = hostOf(pl);
    function push(u) {
      if (!u) return;
      if (seen[u]) return;
      seen[u] = 1; out.push(u);
    }
    /* the panel's direct link is not a candidate for a film */
    var list = [];
    var learned = getExt(pl, 'vod');
    if (learned) list.push(learned);
    var given = (it && it.container_extension) ? String(it.container_extension).replace(/^\./, '').toLowerCase() : '';
    if (given && list.indexOf(given) < 0) list.push(given);
    if (list.indexOf('mp4') < 0) list.push('mp4');
    if (list.indexOf('mkv') < 0) list.push('mkv');
    for (var i = 0; i < list.length; i++) {
      /* one builder for the film path: the candidate is the same address with
         another extension, never a hand-built copy */
      push(vodAddress(pl, { stream_id: it && (it.stream_id != null ? it.stream_id : it.id), container_extension: list[i] }));
    }
    return out;
  }

  /* ask each candidate what it answers, and hand back the first one that is
     really there. One short range request per candidate, never a full file. */
  function resolveList(cands, cb) {
    var i = 0, log = [], soft = '';
    function next() {
      if (i >= cands.length) {
        /* ٤٠٣ ساعات بيبقى بسبب الهيدر مش الملف: بيفضل مرشح يتسلّم */
        if (soft) { cb(soft, log); return; }
        /* nothing answered a plain success: if any check could not run, the
           address is not proven wrong, so the first candidate still goes to
           the player instead of refusing to play */
        cb(cands[0] || '', log);
        return;
      }
      var u = cands[i++];
      probe(u, function (status) {
        log.push({ u: u, s: status });
        if (status === 200 || status === 206) { cb(u, log); return; }
        if (status === 403 && !soft) soft = u;
        if (!status) { cb(soft || u, log); return; }
        next();
      });
    }
    next();
  }

  function vodResolve(pl, it, cb) {
    resolveList(vodCandidates(pl, it), function (u, log) { cb(u, u, log); });
  }

  /* an episode lives under /series/ and carries the same trap: the season list
     often has no extension, and a made-up one answers 404 for every episode */
  function epCandidates(pl, ep) {
    var out = [], seen = {}, host = hostOf(pl), list = [];
    function push(u) { if (!u || seen[u]) return; seen[u] = 1; out.push(u); }
    /* nor for an episode */
    var learnedS = getExt(pl, 'series');
    if (learnedS) list.push(learnedS);
    /* mp4 قبل امتداد البانل: بانل أحمد بيكتب mkv على حلقات السيرفر بيرد عليها
       404، والفيلم اللي اشتغل عنده كان mp4. كل مرشح بيتفحص قبل التسليم */
    if (list.indexOf('mp4') < 0) list.push('mp4');
    var given = (ep && ep.container_extension) ? String(ep.container_extension).replace(/^\./, '').toLowerCase() : '';
    if (given && list.indexOf(given) < 0) list.push(given);
    if (list.indexOf('mkv') < 0) list.push('mkv');
    if (list.indexOf('ts') < 0) list.push('ts');
    for (var i = 0; i < list.length; i++) {
      push(epAddress(pl, { id: ep && (ep.id != null ? ep.id : ep.stream_id), container_extension: list[i] }));
    }
    /* آخر مرشح: direct_source بتاع الحلقة، بس لو شكله عنوان بث فعلي
       (/series/user/pass/id.ext) — البانل بيكتب فيه مسار صفحة، وده مش عنوان */
    /* بلا امتداد كمان: بانل بيسيب الحقل فاضي والعنوان الصح بيبقى من غير امتداد */
    push(epAddress(pl, { id: ep && (ep.id != null ? ep.id : ep.stream_id) }));
    var ds = ep && ep.direct_source ? String(ep.direct_source) : '';
    if (ds && /^https?:\/\/[^\/]+\/series\/[^\/?#]+\/[^\/?#]+\/[^\/?#]+\.[a-z0-9]{2,5}(\?|$)/i.test(ds)) push(ds);
    return out;
  }

  /* EPISODE: /series/<user>/<pass>/<id>.<ext>, the panel's own extension */
  function epAddress(pl, ep) {
    /* same rule for episodes: built from the panel's data, never direct_source */
    var host = hostOf(pl);
    var given = (ep && ep.container_extension) ? String(ep.container_extension).replace(/^\./, '').toLowerCase() : '';
    /* مفيش امتداد من البانل = مفيش تخمين: العنوان بيتبني من غير امتداد،
       والمرشحين (mp4/mkv/ts) بيتجرّبوا واحد واحد بعد كده */
    if (!given) note('ep.no-ext', 0, 'id ' + String(ep && (ep.id != null ? ep.id : ep.stream_id)));
    var id = ep && (ep.id != null ? ep.id : ep.stream_id);
    return host + '/series/' + encodeURIComponent(pl.user) + '/' +
      encodeURIComponent(cred(pl)) + '/' + encodeURIComponent(id) + (given ? '.' + given : '');
  }

  function epResolve(pl, ep, cb) {
    resolveList(epCandidates(pl, ep), function (u, log) { cb(u, u, log); });
  }

  /* A status we can trust, or nothing at all. The two are not the same thing:
     the app is served over https and a reseller panel is usually plain http,
     so a request from the page is blocked before any status comes back, and a
     panel that answers without a CORS header is unreadable from here as well.
     Reading "no answer" as "the address is wrong" made every candidate fail
     and left the player with nothing to play. */
  function probe(u, done) {
    var N = window.AYNative;
    if (N && typeof N.httpGet === 'function') {
      var raw = null;
      /* نفس الهيدرز اللي المشغّل بيبعتها: UA بتاع الـWebView وReferer أصل البانل.
         من غيرهم السيرفر ممكن يرد 403 ويفوّت علينا عنوان شغال. */
      var hdr = '';
      try {
        var h = /^(https?:\/\/[^\/]+)/i.exec(String(u)) || [];
        hdr = JSON.stringify({ 'User-Agent': navigator.userAgent, 'Referer': (h[1] || '') + '/' });
      } catch (e) { hdr = ''; }
      try { raw = hdr ? N.httpGet(u, hdr) : N.httpGet(u); } catch (e) {
        try { raw = N.httpGet(u); } catch (e2) { raw = null; }
      }
      done(readStatus(raw));
      return;
    }
    /* no shell: a plain browser, where the page can only read its own origin.
       An unreadable answer is reported as unknown, never as a failure. */
    var x, finished = false;
    function end(st) { if (finished) return; finished = true; done(st); }
    try {
      x = new XMLHttpRequest();
      x.open('GET', u, true);
      try { x.setRequestHeader('Range', 'bytes=0-2047'); } catch (e) {}
      x.timeout = 6000;
      x.onload = function () { end(x.status); };
      x.onerror = function () { end(0); };
      x.ontimeout = function () { end(0); };
      x.send();
    } catch (e) { end(0); }
  }

  /* the shell's httpGet is OkHttp behind the bridge: it has no mixed-content
     rule and no CORS. It answers either a status, a small text body, or a JSON
     object with the status in it; anything unreadable counts as unknown. */
  function readStatus(raw) {
    if (raw === null || raw === undefined || raw === '') return 0;
    if (typeof raw === 'number') return raw;
    var t = String(raw).trim();
    if (/^[0-9]{3}$/.test(t)) return Number(t);
    var m = t.match(/"?status"?\s*[:=]\s*([0-9]{3})/i);
    if (m) return Number(m[1]);
    if (t.charAt(0) === '{') return 0;
    return 200;
  }


  /* Before an address is handed to the player: does it answer, is it the right
     kind of body, and does an HLS playlist really start with #EXTM3U. A page
     that cannot read the answer says "unreadable", never "failed". */
  function checkPlayable(u, cb) {
    var out = { url: u, status: '', type: '', ok: true, why: '' };
    if (!u) { out.ok = false; out.why = 'no-address'; cb(out); return; }
    var isHls = /\.m3u8(\?|$)/i.test(String(u));
    try {
      var x = new XMLHttpRequest();
      x.open('GET', u, true);
      x.setRequestHeader('Range', 'bytes=0-2047');
      x.timeout = 7000;
      x.onload = function () {
        out.status = String(x.status);
        try { out.type = String(x.getResponseHeader('content-type') || ''); } catch (e) { out.type = ''; }
        if (x.status !== 200 && x.status !== 206) { out.ok = false; out.why = 'http ' + x.status; }
        else if (isHls) {
          var head = String(x.responseText || '').replace(/^\s+/, '');
          if (head.indexOf('#EXTM3U') !== 0) { out.ok = false; out.why = 'hls-not-playlist'; }
        } else if (out.type && !/^(video\/|audio\/|application\/octet-stream|binary\/octet-stream)/i.test(out.type)) {
          out.ok = false; out.why = 'type ' + out.type;
        }
        cb(out);
      };
      x.onerror = x.ontimeout = function () {
        out.status = 'unreadable'; out.type = ''; out.ok = true; out.why = 'unreadable';
        cb(out);
      };
      x.send();
    } catch (e) {
      out.status = 'unreadable'; out.ok = true; out.why = 'unreadable'; cb(out);
    }
  }

  /* VOD: /movie/<user>/<pass>/<id>.<ext>, and the extension is the one the
     panel reports for this item — never a guess, never the live path. */
  function vodAddress(pl, it) {
    /* no direct_source for films at all: there is no rule that tells a valid
       one from a broken one, so the address is always built from the panel's
       own data with the container it reports */

    var host = hostOf(pl);
    var given = (it && it.container_extension) ? String(it.container_extension).replace(/^\./, '').toLowerCase() : '';
    /* the panel's own extension; when it sends none, mkv (the same fallback
       the native player uses) and a line in the log saying so */
    var ext = given || 'mkv';
    if (!given) note('vod.no-ext', 0, 'id ' + String(it && (it.stream_id != null ? it.stream_id : it.id)));
    var id = it && (it.stream_id != null ? it.stream_id : it.id);
    return host + '/movie/' + encodeURIComponent(pl.user) + '/' +
      encodeURIComponent(cred(pl)) + '/' + encodeURIComponent(id) + '.' + ext;
  }
  var vodUrl = vodAddress;

  /* the address for a film we only hold an id for: ask the panel for that
     film's own record, take its container, then verify the address */
  function vodById(pl, id, cb) {
    api(pl, 'get_vod_info', function (err, j) {
      var md = (j && (j.movie_data || j.info)) || {};
      var it = { stream_id: id, container_extension: md.container_extension || '',
        direct_source: md.direct_source || '' };
      vodResolve(pl, it, function (u) { cb(u || '', it); });
    }, { obj: true, priority: 'high', budget: 'play', tries: 1 });
  }

  /* A list streamed in pieces: every complete object that arrives is handed
     over at once, so a slow line can start showing posters before the whole
     payload lands. Falls back to a plain request when the answer is not an
     array (an error object, for example). */
  function streamList(pl, action, onChunk, cb) {
    var url = baseUrl(pl) + '&action=' + action;
    var FIRST = 6, BATCH = 12, next = FIRST;
    var buf = '', out = [], sent = 0, finished = false;
    var pos = 0, depthN = 0, start = -1, inStr = false, esc = false;
    var t0 = Date.now(), rel = null;

    function take(frag) {
      var o = null;
      try { o = JSON.parse(frag); } catch (e) { o = null; }
      if (o && o.name) out.push(o);
    }
    function drain() {
      for (; pos < buf.length; pos++) {
        var ch = buf.charAt(pos);
        if (inStr) {
          if (esc) esc = false;
          else if (ch === '\\') esc = true;
          else if (ch === '"') inStr = false;
          continue;
        }
        if (ch === '"') { inStr = true; continue; }
        if (ch === '{') { if (depthN === 0) start = pos; depthN++; continue; }
        if (ch === '}') {
          if (depthN > 0) depthN--;
          if (depthN === 0 && start >= 0) {
            take(buf.slice(start, pos + 1));
            start = -1;
            if (out.length - sent >= next) {
              onChunk(out.slice(sent));
              sent = out.length;
              next = BATCH;
            }
          }
          continue;
        }
      }
    }
    function done(err, list) {
      if (finished) return;
      finished = true;
      if (rel) rel();
      if (err) note(action, Date.now() - t0, err.status ? 'http ' + err.status : 'net');
      else note(action, Date.now() - t0, 'ok ' + out.length);
      cb(err, list);
    }

    enqueue(function (release) {
      rel = release;
      var xhr = new XMLHttpRequest();
      try { xhr.open('GET', url, true); } catch (e) { done({ status: 0, net: true }); return; }
      xhr.timeout = 30000;
      xhr.onprogress = function () {
        if (xhr.responseText && xhr.responseText.length > buf.length) {
          buf = xhr.responseText;
          drain();
        }
      };
      xhr.onload = function () {
        if (finished) return;
        if (xhr.status < 200 || xhr.status >= 300) { done({ status: xhr.status }); return; }
        buf = xhr.responseText || '';
        drain();
        if (!out.length) {
          var j = null, t0 = (window.performance || {}).now ? performance.now() : 0;
          try { j = JSON.parse(buf); } catch (e) { j = null; }
          if (window.AYPerf && t0) window.AYPerf.parse(performance.now() - t0);
          if (!Array.isArray(j) || !j.length) { done({ empty: true }); return; }
          for (var k = 0; k < j.length; k++) if (j[k] && j[k].name) out.push(j[k]);
        }
        if (out.length > sent) { onChunk(out.slice(sent)); sent = out.length; }
        done(null, out);
      };
      xhr.onerror = xhr.ontimeout = function () { done({ status: 0, net: true }); };
      try { xhr.send(); } catch (e) { done({ status: 0, net: true }); }
    });
  }

  /* Xtream panels disagree on the poster key: the same field arrives as
     stream_icon, poster, cover or icon depending on the panel and the action.
     A card built from the one the app happened to expect came out blank, so
     every item leaves here with all of them filled from whichever one it has. */
  function posterOf(x) {
    var u = x.stream_icon || x.poster || x.cover || x.icon || x.cover_big || '';
    try { return (u && window.AYProxy && window.AYProxy.img) ? window.AYProxy.img(u) : u; } catch (e) { return u; }
  }
  function listOf(j) {
    if (!Array.isArray(j)) return [];
    var out = [], i, x;
    for (i = 0; i < j.length; i++) {
      x = j[i];
      if (!x) continue;
      /* a panel that sends no name still sends a number: an unnamed channel is
         a channel, and dropping it is how a list of 900 came out as 40 */
      if (!x.name) x.name = x.title || (x.num ? 'قناة ' + x.num : (x.stream_id ? 'قناة ' + x.stream_id : ''));
      if (!x.name) continue;
      if (!x.stream_icon) x.stream_icon = posterOf(x);
      if (!x.cover) x.cover = posterOf(x);
      /* قناة من غير شعار من البانل: نجيب لها شعار من مكتبة iptv-org
         (ملك عام) — الفهرس محلي، فمفيش طلب شبكة لكل قناة */
      if (!x.stream_icon && window.AYLogos) { try { x.stream_icon = window.AYLogos.lookup(x.name) || ''; } catch (e) {} }
      /* وضع الأطفال: قناة اسمها للكبار ماتوصلش للقائمة خالص — الفلتر هنا في
         طبقة البيانات عشان كل الصفحات تشوف نفس القائمة النضيفة */
      /* إعداد «إخفاء البالغين» بيقول إنه يخفي +18 من القنوات والأفلام
         والمسلسلات، والفلتر ده كان شغال في وضع الأطفال بس — فالقناة كانت
         بتفضل ظاهرة مع إن الإعداد متحدد. بقى الإعداد بيفلتر هنا كمان. */
      var _adultOff = false;
      try { _adultOff = !!(window.AYShell && window.AYShell.setting && window.AYShell.setting('hideAdult', false)); } catch (eA) {}
      if (window.AYKids && (window.AYKids.on() || _adultOff) &&
          (window.AYKids.adult(x.name) || window.AYKids.adult(x.category_name))) continue;
      /* شارة HD: البانل مابيبعتش جودة، والاسم هو اللي بيقولها. قبل كده
         live.js كان بيقرا ch.hd ومفيش حاجة بتحطها، فالشارة عمرها ما ظهرت */
      if (x.hd === undefined) {
        x.hd = /(^|[^a-z0-9])(hd|fhd|uhd|4k)([^a-z0-9]|$)/i.test(String(x.name || ''));
      }
      out.push(x);
    }
    return out;
  }

  function vod(pl, cb, opts) {
    api(pl, 'get_vod_streams', function (err, j) {
      if (err || !Array.isArray(j)) { cb(err || { empty: true }); return; }
      cb(null, mergeList('vod', listOf(j)));
    }, opts);
  }


  function series(pl, cb, opts) {
    api(pl, 'get_series', function (err, j) {
      if (err || !Array.isArray(j)) { cb(err || { empty: true }); return; }
      cb(null, listOf(j));
    }, opts);
  }

  /* The series list one category at a time, the same shape as the film walk:
     a small answer per category fills the screen early on a weak line, and a
     category that fails does not stop the others. */
  function seriesByCats(pl, cats, onBatch, cb) {
    var ids = [], k;
    for (k = 0; k < (cats || []).length; k++) {
      if (cats[k] && cats[k].category_id != null && cats[k].category_id !== '') ids.push(String(cats[k].category_id));
    }
    if (!ids.length) { series(pl, cb); return; }
    var all = [], seen = {}, sigPrev = '', fails = 0, i = 0, stopped = false;
    function finish(err) { if (stopped) return; stopped = true; cb(err, all); }
    function next() {
      if (stopped) return;
      if (i >= ids.length) { finish(null); return; }
      var cid = ids[i++];
      api(pl, 'get_series', function (err, j) {
        if (stopped) return;
        if (err) {
          fails++;
          if (fails >= 2 && !all.length) { finish(err); return; }
          next();
          return;
        }
        var items = listOf(j), added = 0, n;
        var sig = items.length ? items[0].series_id + ':' + items[items.length - 1].series_id + ':' + items.length : '';
        if (sig && sig === sigPrev) { whole(); return; }
        sigPrev = sig;
        for (n = 0; n < items.length; n++) {
          var id = String(items[n].series_id);
          if (seen[id]) continue;
          seen[id] = 1;
          all.push(items[n]);
          added++;
        }
        if (added && onBatch) onBatch(all.slice());
        next();
      }, { extra: '&category_id=' + encodeURIComponent(cid) });
    }
    function whole() {
      series(pl, function (err, items) {
        if (stopped) return;
        if (err || !items || !items.length) { finish(err || { empty: true }); return; }
        all = items;
        if (onBatch) onBatch(all.slice());
        finish(null);
      });
    }
    next();
  }

  /* The film list one category at a time. A single get_vod_streams for the
     whole panel is one big response that a weak line waits on for a long
     time; per category each answer is small, and the screen fills as they
     arrive. A category that fails does not stop the others. */
  function vodByCats(pl, cats, onBatch, cb) {
    var ids = [], k;
    for (k = 0; k < (cats || []).length; k++) {
      if (cats[k] && cats[k].category_id != null && cats[k].category_id !== '') ids.push(String(cats[k].category_id));
    }
    if (!ids.length) { vod(pl, cb); return; }

    var all = [], seen = {}, sigPrev = '', fails = 0, i = 0, stopped = false;
    function finish(err) { if (stopped) return; stopped = true; cb(err, all); }

    function next() {
      if (stopped) return;
      if (i >= ids.length) { finish(null); return; }
      var cid = ids[i++];
      api(pl, 'get_vod_streams', function (err, j) {
        if (stopped) return;
        if (err) {
          fails++;
          /* nothing on screen yet and two categories refused: the panel is
             not answering, let the screen show its retry card */
          if (fails >= 2 && !all.length) { finish(err); return; }
          next();
          return;
        }
        var items = listOf(j), added = 0, n;
        /* a panel that ignores category_id answers every category with the
           whole list: caught on the second identical answer, then one plain
           request is used instead of twenty copies */
        var sig = items.length ? items[0].stream_id + ':' + items[items.length - 1].stream_id + ':' + items.length : '';
        if (sig && sig === sigPrev) { wholeList(); return; }
        sigPrev = sig;
        for (n = 0; n < items.length; n++) {
          var id = String(items[n].stream_id);
          if (seen[id]) continue;
          seen[id] = 1;
          all.push(items[n]);
          added++;
        }
        if (added && onBatch) onBatch(all.slice());
        next();
      }, { extra: '&category_id=' + encodeURIComponent(cid) });
    }
    function wholeList() {
      vod(pl, function (err, items) {
        if (stopped) return;
        if (err || !items || !items.length) { finish(all.length ? null : (err || { empty: true })); return; }
        all = items;
        if (onBatch) onBatch(all.slice());
        finish(null);
      });
    }
    next();
  }

  /* تحديث القوايم: بيمسح نسخ القوايم المحفوظة بس (مش المفضلة ولا نقط التوقف)،
     فأول ما أي شاشة تطلب القايمة تاني بتجيبها من السيرفر. */
  function clearListCache() {
    var kill = [], i, k;
    try {
      for (i = 0; i < localStorage.length; i++) {
        k = localStorage.key(i);
        if (k && k.indexOf('aytv.cache.') === 0) kill.push(k);
      }
      for (i = 0; i < kill.length; i++) localStorage.removeItem(kill[i]);
    } catch (e) {}
    return kill.length;
  }

  g.AYData = {
    clearListCache: clearListCache,
    api: api,
    hostOf: hostOf,
    liveUrl: liveUrl,
    liveById: liveById,
    streamList: streamList,
    vodByCats: vodByCats,
    seriesByCats: seriesByCats,
    queueDepth: depth,
    cap: capNow,
    capMax: function () { return capInfo.max || 0; },
    learnAccount: function (pl, cb) {
      api(pl, '', function (err, j) { cb(err, j); }, { priority: true, budget: 'play', tries: 1 });
    },
    log: function () { return LOG.slice(); },
    clearLog: function () { LOG = []; },

    liveCats: function (pl, cb) {
      if (pl && pl.type === 'm3u' && window.AYM3U) {
        window.AYM3U.load(pl, function (err, list, meta) {
          if (err) { cb(err, []); return; }
          /* التصنيفات بتتحسب مرة واحدة بعد ما التحميل يخلص: حسابها مع كل دفعة
             تقدّم كان بيعيد اللف على ١١٩ ألف عنصر كل ٢٠٠ms (مهمة طويلة) */
          if (meta && meta.progress) return;
          cb(null, window.AYM3U.groups(list));
        });
        return;
      }
      /* آخر تصنيفات ناجحة بتتحفظ، فلو البانل رد فاضي أو الشبكة وقعت الشرايط
         مابتختفيش من الشاشة (كانت بتفضل فاضية تماماً) */
      var ck = 'aytv.livecats.v1.' + ((pl && pl.id) || 'x');
      var cached = null;
      try { cached = JSON.parse(localStorage.getItem(ck) || 'null'); } catch (e) { cached = null; }
      api(pl, 'get_live_categories', function (err, list) {
        if (!err && Array.isArray(list) && list.length) {
          try { localStorage.setItem(ck, JSON.stringify(list)); } catch (e) {}
          cb(err, list);
          return;
        }
        if (cached && cached.length) { cb(null, cached); return; }
        /* البانل مابيرجّعش فئات: الشريط مايختفيش — «الكل» تفضل، والفئات
           بتتشتق من category_id اللي جوه القنوات نفسها (مرة واحدة بس) */
        api(pl, 'get_live_streams', function (e2, streams) {
          var out = [{ category_id: '0', category_name: 'الكل' }], seen = {}, i, c, id;
          if (!e2 && Array.isArray(streams)) {
            for (i = 0; i < streams.length && i < 20000; i++) {
              c = streams[i] || {};
              id = String(c.category_id == null ? '' : c.category_id);
              if (!id || seen[id]) continue;
              seen[id] = 1;
              out.push({ category_id: id, category_name: String(c.category_name || ('قسم ' + id)) });
            }
          }
          if (out.length > 1) { try { localStorage.setItem(ck, JSON.stringify(out)); } catch (e3) {} }
          cb(null, out);
        });
      });
    },
    liveAddress: liveAddress,
    vodAddress: vodAddress,
    epAddress: epAddress,
    vodById: vodById,
    checkPlayable: checkPlayable,
    vodUrl: vodUrl,
    vodCandidates: vodCandidates,
    getExt: getExt, setExt: setExt, forgetExt: forgetExt, resolveList: resolveList, probe: probe,
    vodResolve: vodResolve,
    epCandidates: epCandidates,
    epResolve: epResolve,
    live: function (pl, cb) {
      /* a MAC portal answers its own protocol, not player_api */
      if (pl && pl.type === 'mac' && window.AYMac) {
        window.AYMac.session(pl, function (err, sess) {
          if (err) { cb(err); return; }
          window.AYMac.channels(sess, function (e2, list) {
            if (e2 || !list) { cb(e2 || { empty: true }); return; }
            cb(null, list);
          });
        });
        return;
      }
      /* an M3U link is a file, not a panel: read it instead of asking a server
         that is not there for a channel list it never had */
      if (pl && pl.type === 'm3u' && window.AYM3U) {
        /* القايمة بتوصل على دفعات: أول ٢٠٠ عنصر بسرعة، والباقي أثناء التحميل */
        window.AYM3U.load(pl, function (err, list, meta) {
          if (err) { cb(err); return; }
          cb(null, list, meta || {});
        });
        return;
      }
      var accLive = [];
      /* فهرس الشعارات لازم يبقى جاهز قبل أول قايمة، وإلا القنوات بتتحفظ من
         غير شعار ومفيش حاجة بترجع تملأها. بنستناه بحد أقصى ٩٠٠ مللي */
      var firstCall = function () {
      api(pl, 'get_live_streams', function (err, list) {
        if (err || !Array.isArray(list)) { cb(err || { empty: true }); return; }
        cb(null, mergeList('live', listOf(list)));
      }, {
        stream: true,
        /* كل دفعة بتتراكم: الشاشة بتشوف اللي وصل لحد دلوقتي بدل ما تمسحه */
        onBlock: function (block) {
          for (var i = 0; i < block.length; i++) accLive.push(block[i]);
          cb(null, listOf(accLive), { progress: true });
        }
      });
      };
      if (window.AYLogos && !window.AYLogos.loaded) {
        var started = false;
        var run = function () { if (started) return; started = true; firstCall(); };
        var to = setTimeout(run, 900);
        try { window.AYLogos.load(function () { clearTimeout(to); run(); }); } catch (e) { clearTimeout(to); run(); }
      } else firstCall();
    },
    /* the listings for one channel; a panel may answer with epg_listings */
    epg: function (pl, id, cb) {
      /* six programmes is what the panel answers by default, and six leaves a
         third of the guide row empty. Ask for a day's worth: the guide draws the
         hours it has, and the rest of the row fills in. */
      api(pl, 'get_short_epg', function (err, j) {
        if (err) { cb(err); return; }
        var list = (j && j.epg_listings) || (Array.isArray(j) ? j : []);
        if (!Array.isArray(list)) list = [];
        cb(null, list.map(function (r) {
          if (!r || typeof r !== 'object') return r;
          var t = epgText(r.title), d = epgText(r.description);
          if (t === r.title && d === r.description) return r;
          var c = {}, k; for (k in r) c[k] = r[k];
          c.title = t; c.description = d; return c;
        }));
      }, { extra: '&stream_id=' + encodeURIComponent(id) + '&limit=' + EPG_LIMIT, tries: 1, obj: true, priority: true, budget: 'play' });
    },
    vod: vod,
    series: function (pl, cb) {
      api(pl, 'get_series', function (err, list) {
        if (err || !Array.isArray(list)) { cb(err || { empty: true }); return; }
        cb(null, mergeList('series', listOf(list)));
      });
    },
    vodInfo: function (pl, id, cb) {
      api(pl, 'get_vod_info', function (err, j) {
        if (err) { cb(err); return; }
        if (!j || !j.info) { cb({ empty: true }); return; }
        cb(null, j);
      }, { extra: '&vod_id=' + encodeURIComponent(id), obj: true, priority: true, budget: 'play' });
    },
    /* A series page is opened from a tap that has to feel instant. The answer
       is kept for the session, so the second tap on the same series paints from
       the device and the network only refreshes what is already on screen. */
    seriesInfo: function (pl, id, cb) {
      var key = 'aytv.cache.ser.' + String(pl && pl.id ? pl.id : '') + '.' + String(id);
      var hit = null, answered = false;
      try { hit = JSON.parse(sessionStorage.getItem(key) || 'null'); } catch (e) { hit = null; }
      if (hit && hit.data) { answered = true; cb(null, hit.data); }
      api(pl, 'get_series_info', function (err, j) {
        if (err) { if (!answered) cb(err); return; }
        if (!j) { if (!answered) cb({ empty: true }); return; }
        try { sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), data: j })); } catch (e) {}
        if (!answered) { answered = true; cb(null, j); }
      }, { extra: '&series_id=' + encodeURIComponent(id), obj: true, priority: true, budget: 'play' });
    },

    /* warm the cache for a series the screen is about to offer: called while he
       is still on the previous page, so the tap lands on data already here */
    prefetchSeries: function (pl, ids) {
      var i;
      if (!ids || !ids.length) return;
      for (i = 0; i < ids.length && i < 6; i++) {
        (function (id) {
          var key = 'aytv.cache.ser.' + String(pl && pl.id ? pl.id : '') + '.' + String(id);
          try { if (sessionStorage.getItem(key)) return; } catch (e) {}
          api(pl, 'get_series_info', function (err, j) {
            if (err || !j) return;
            try { sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), data: j })); } catch (e) {}
          }, { extra: '&series_id=' + encodeURIComponent(id), obj: true, budget: 'idle', tries: 1 });
        })(ids[i]);
      }
    },
    seriesCats: function (pl, cb) {
      api(pl, 'get_series_categories', function (err, list) {
        cb(err, Array.isArray(list) ? list : []);
      });
    },
    vodCats: function (pl, cb) {
      api(pl, 'get_vod_categories', function (err, list) {
        cb(err, Array.isArray(list) ? list : []);
      });
    }
  };
})(window);
