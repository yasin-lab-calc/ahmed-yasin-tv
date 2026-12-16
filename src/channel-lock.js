/* قفل قنوات بكود — من برّه مسار اللايف تمامًا: بنعترض الدوسة قبل ما الصفحة
   تفتح المشغّل، وبنوديه صفحة الكود (lock.html) وهي اللي بتكمّل للمشغّل.
   مفيش أي تعديل في live.js ولا في player.js. */
(function () {
  'use strict';
  function list() {
    try { return JSON.parse(localStorage.getItem('aytv.chanlock.v1') || '[]') || []; } catch (e) { return []; }
  }
  function pinOn() {
    try { var L = JSON.parse(localStorage.getItem('aytv.lock.v1') || 'null'); return !!(L && L.on && L.h); } catch (e) { return false; }
  }
  function unlocked() {
    try { return sessionStorage.getItem('aytv.chan.open') === '1'; } catch (e) { return false; }
  }
  function isLocked(id) {
    var L = list(), i;
    for (i = 0; i < L.length; i++) if (String(L[i]) === String(id)) return true;
    return false;
  }
  /* بنلاقي القناة من العنصر اللي ات داس عليه: data-id + data-kind=live،
     أو لينك للمشغّل فيه live=1 */
  function channelOf(el) {
    var n = el, guard = 0;
    while (n && n.getAttribute && guard++ < 8) {
      var id = n.getAttribute('data-id');
      var kind = n.getAttribute('data-kind');
      if (id && (!kind || kind === 'live' || kind === 'ch')) return { id: id, name: n.getAttribute('data-name') || '' };
      var href = n.getAttribute('href');
      if (href && href.indexOf('player.html') >= 0 && /[?&]live=1/.test(href)) {
        var m = /[?&]id=([^&]+)/.exec(href);
        return { id: m ? decodeURIComponent(m[1]) : '', name: '' };
      }
      n = n.parentNode;
    }
    return null;
  }

  document.addEventListener('click', function (e) {
    if (unlocked() || !pinOn()) return;
    var ch = channelOf(e.target);
    if (!ch || !ch.id || !isLocked(ch.id)) return;
    e.preventDefault();
    e.stopPropagation();
    var next = 'player.html?live=1&id=' + encodeURIComponent(ch.id) +
      (ch.name ? '&title=' + encodeURIComponent(ch.name) : '');
    location.href = 'lock.html?next=' + encodeURIComponent(next);
  }, true);
})();
