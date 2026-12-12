/* Yasin Play - what the device actually felt.
   Records the first card on screen, the longest single task, and the slowest
   parse, so a real device can report numbers instead of impressions. Values
   are kept on the device and shown in the player's diagnostic card. */
(function (g) {
  'use strict';
  /* the dist build rewrites the next line with its own stamp: the commit it
     was cut from and the minute it was cut */
  if (!g.AY_BUILD) g.AY_BUILD = 'edced48 1356';
  var KEY = 'aytv.perf.v1';
  var P = { firstCard: 0, longest: 0, longestAt: 0, parse: 0, fcp: 0, lcp: 0, page: '' };
  try { P.page = (location.pathname.split('/').pop() || 'index.html'); } catch (e) {}

  function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} }
  function obs(type, fn) {
    try { new PerformanceObserver(function (l) { l.getEntries().forEach(fn); }).observe({ type: type, buffered: true }); }
    catch (e) {}
  }
  obs('longtask', function (e) {
    if (e.duration > P.longest) { P.longest = Math.round(e.duration); P.longestAt = Math.round(e.startTime); save(); }
  });
  obs('paint', function (e) { if (e.name === 'first-contentful-paint' && !P.fcp) { P.fcp = Math.round(e.startTime); save(); } });
  obs('largest-contentful-paint', function (e) { P.lcp = Math.round(e.startTime); save(); });

  function mark() {
    if (P.firstCard) return;
    P.firstCard = Math.round(performance.now());
    save();
  }
  function parse(ms) { P.parse = Math.max(P.parse, Math.round(ms)); save(); }
  function last() {
    try { return JSON.parse(localStorage.getItem(KEY)) || P; } catch (e) { return P; }
  }
  function line() {
    var q = last();
    if (!q || !q.firstCard) return '';
    return 'أول بطاقة ' + q.firstCard + ' مللي · أطول مهمة ' + (q.longest || 0) + ' مللي';
  }
  g.AYPerf = { mark: mark, parse: parse, last: last, line: line, data: P };
})(window);
