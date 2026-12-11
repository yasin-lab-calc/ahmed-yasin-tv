/* Why the app left.
   His phone closes the app and nothing says why: an ANR, the system killing it
   for memory, or an uncaught error all look the same from the outside. This
   keeps a small record on the device of how the last few sessions ended, so
   the answer is on the screen instead of in a guess.

   What it stores is the verdict, the time, the build and the heap reading.
   Never the server address, the username or the password: every message goes
   through scrub() first, and no URL is kept whole. ES5 on purpose. */
(function (g) {
  'use strict';
  var KEY = 'aytv.exit.v1';
  var KEEP = 12;
  var HEART = 20000;
  var started = false;

  function read() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY));
      if (d && d.v === 1) return d;
    } catch (e) {}
    return { v: 1, cur: null, prev: [] };
  }
  function write(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
  }

  /* the same scrub runs on the way in and on the way out, so a name or a
     password can never reach the stored record even if a message carries one */
  function scrub(s) {
    s = String(s == null ? '' : s);
    s = s.replace(/(username|password|user|pass)=[^&\s"'<>]+/gi, '$1=***');
    var pl = null;
    try { pl = g.AYStore && g.AYStore.active ? g.AYStore.active() : null; } catch (e) { pl = null; }
    if (pl) {
      var bits = [pl.host, String(pl.host || '').replace(/^https?:\/\//i, ''), pl.user];
      try { bits.push(g.AYStore.password(pl.id)); } catch (e) {}
      for (var i = 0; i < bits.length; i++) {
        var b = String(bits[i] || '');
        if (b.length >= 4) s = s.split(b).join('***');
      }
    }
    /* a bare address carries the host; the log keeps the fact, not the place */
    s = s.replace(/https?:\/\/[^\s"'<>]+/g, function (u) {
      return u.replace(/^(https?:\/\/[^\/?#]+).*$/, '$1/…');
    });
    return s.slice(0, 220);
  }

  function heap() {
    try {
      if (g.performance && performance.memory) {
        return { used: performance.memory.usedJSHeapSize, limit: performance.memory.jsHeapSizeLimit };
      }
    } catch (e) {}
    return null;
  }

  /* the verdict, in the words he reads */
  function verdict(rec) {
    if (!rec) return '';
    if (rec.clean) return 'خروج طبيعي';
    var why = String(rec.why || '');
    if (why.indexOf('exception') === 0) return 'خطأ غير معالج — ' + why.slice(10).trim();
    if (why.indexOf('rejection') === 0) return 'خطأ في طلب غير معالج — ' + why.slice(9).trim();
    if (why.indexOf('freeze') === 0) return 'تجمّد طويل (زي ANR) — ' + why.slice(6).trim();
    if (rec.mem && rec.limit && rec.mem > rec.limit * 0.8) return 'غالبًا الذاكرة خلصت (OOM)';
    if (rec.mem && rec.limit) return 'اتقفل من غير رسالة — الذاكرة كانت ' + Math.round(rec.mem / rec.limit * 100) + '%';
    return 'اتقفل من غير رسالة (النظام أو المستخدم قفله)';
  }

  function stamp(ts) {
    if (!ts) return '—';
    var d = new Date(Number(ts)), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '/' + p(d.getMonth() + 1) + '/' + p(d.getDate()) + ' ' +
      p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function lines() {
    var d = read(), out = [], i, r;
    for (i = 0; i < d.prev.length; i++) {
      r = d.prev[i];
      out.push('\u200F' + stamp(r.s) + ' · ' + verdict(r) + (r.build ? ' · نسخة \u200E' + r.build + '\u200E' : ''));
    }
    if (d.cur) out.unshift('\u200Fالجلسة الحالية بدأت ' + stamp(d.cur.s) + ' ولم تنتهِ بعد.');
    return out;
  }

  function text() {
    var d = read(), out = ['سجل الخروج — ' + (d.prev.length ? d.prev.length + ' جلسة' : 'لا يوجد سجل بعد')];
    var l = lines(), i;
    for (i = 0; i < l.length; i++) out.push(l[i]);
    return out.join('\n');
  }

  function close(why) {
    var d = read();
    if (!d.cur) return;
    if (why) { d.cur.why = scrub(why); d.cur.clean = false; }
    d.cur.e = Date.now();
    /* the build stamp is written by perf.js, which loads after this file on
       purpose: it is read here, when the session ends, not at the start */
    if (!d.cur.build && g.AY_BUILD) d.cur.build = g.AY_BUILD;
    var h = heap();
    if (h) { d.cur.mem = h.used; d.cur.limit = h.limit; }
    write(d);
  }

  function start() {
    if (started) return;
    started = true;
    var d = read();
    /* the session that was open last time never said goodbye: that is the
       exit we are looking for, so it is closed here with what it left */
    if (d.cur) {
      d.cur.clean = !!d.cur.clean;
      d.prev.unshift(d.cur);
      while (d.prev.length > KEEP) d.prev.pop();
    }
    d.cur = { s: Date.now(), build: (g.AY_BUILD || ''), mem: 0, limit: 0, why: '', clean: false };
    write(d);

    /* a real goodbye */
    /* a normal unload is only "clean" when nothing went wrong first: an error
       that was caught before the page unloaded is still why the app went */
    function bye() {
      close('');
      var x = read();
      if (x.cur && !x.cur.why) { x.cur.clean = true; write(x); }
    }
    g.addEventListener('pagehide', bye, false);
    g.addEventListener('beforeunload', bye, false);
    try {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden') bye();
      }, false);
    } catch (e) {}

    /* an error the app never caught */
    g.addEventListener('error', function (e) {
      if (!e) return;
      close('exception ' + (e.message || 'خطأ'));
    }, false);
    g.addEventListener('unhandledrejection', function (e) {
      close('rejection ' + (e && e.reason ? (e.reason.message || e.reason) : ''));
    }, false);

    /* a freeze: nothing on the main thread for this long is what an ANR is
       made of, and the device may kill the app right after it */
    try {
      new PerformanceObserver(function (list) {
        list.getEntries().forEach(function (e) {
          if (e.duration >= 5000) close('freeze ' + Math.round(e.duration / 1000) + ' ث');
        });
      }).observe({ type: 'longtask' });
    } catch (e) {}

    /* a heartbeat, so the record says how heavy the app was before it went */
    setInterval(function () {
      var x = read(), h = heap();
      if (!x.cur || !h) return;
      x.cur.mem = h.used; x.cur.limit = h.limit;
      write(x);
    }, HEART);
  }

  g.AYExit = {
    start: start,
    text: text,
    lines: lines,
    clear: function () {
      var d = read();
      write({ v: 1, cur: d.cur, prev: [] });
    }
  };

  /* every page that loads this file records from the first moment */
  start();
})(window);
