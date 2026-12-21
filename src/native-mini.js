/* عقد المشغّل العائم مع الشل (وكيل الـAPK):
     window.AYNative.playMini(url, title, posMs, headers) -> "1" أو سبب الفشل
     window.AYNative.closeMini() -> "1"
     window.AYNative.miniState() -> {"active":bool,"title":"…","pos":ms,"live":bool}

   القاعدة اللي العقد بيطلبها: مفيش تشغيل مزدوج. الصفحة بتسلّم للشل عند الخروج
   من صفحة المشاهدة وبس؛ ولحظة ما الصفحة نفسها تبدأ تشغيل، بتقفل نافذة الشل.
   الهيدرز بنفس شكل playLocalEx: سطور "Key: Value". */
(function () {
  'use strict';
  var N = window.AYNative || null;
  if (!N || typeof N.playMini !== 'function') return;

  var NOW = 'aytv.now.v1';
  var handed = false, closedOnce = false;

  function readNow() {
    try { return JSON.parse(localStorage.getItem(NOW) || 'null'); } catch (e) { return null; }
  }
  function vid() { return document.querySelector('video'); }

  /* نفس هيدرز المشغّل الجوهري، سطور نصية */
  function headerLines(url) {
    var lines = [
      'Accept: video/*,*/*;q=0.8',
      'Accept-Encoding: identity',
      'Range: bytes=0-',
      'User-Agent: VLC/3.0.18 LibVLC/3.0.18'
    ];
    try {
      var m = /^(https?:\/\/[^\/]+)/i.exec(String(url || ''));
      if (m) lines.push('Referer: ' + m[1] + '/');
    } catch (e) {}
    return lines.join('\n');
  }

  function log(o) {
    try {
      var a = JSON.parse(localStorage.getItem('aytv.mini.log.v1') || '[]');
      a.unshift(o); localStorage.setItem('aytv.mini.log.v1', JSON.stringify(a.slice(0, 20)));
    } catch (e) {}
  }

  function closeMini(why) {
    try {
      if (typeof N.closeMini !== 'function') return;
      var r = N.closeMini();
      log({ t: Date.now(), ev: 'closeMini', why: why, r: String(r) });
    } catch (e) { log({ t: Date.now(), ev: 'closeMini', why: why, r: 'throw' }); }
  }

  /* الصفحة بدأت تشغيل: النافذة العائمة تتقفل عشان مايبقاش صوتين */
  document.addEventListener('play', function (e) {
    if (closedOnce) return;
    var t = e.target;
    if (!t || t.tagName !== 'VIDEO') return;
    closedOnce = true;
    closeMini('page-playing');
  }, true);

  /* الخروج من صفحة المشاهدة: الشل يفتح النافذة من نفس اللقطة */
  function handOff() {
    if (handed) return;
    handed = true;
    var rec = readNow();
    if (!rec || !rec.src) { closeMini('leave-no-stream'); return; }
    var v = vid();
    var posMs = 0;
    if (v && isFinite(v.currentTime) && v.currentTime > 0) posMs = Math.round(v.currentTime * 1000);
    else posMs = Math.round((Number(rec.pos) || 0) * 1000);
    /* وقبل أي حاجة: الصفحة تبطّل تشغيل، عشان مايبقاش فيه اتنين شغالين */
    try { if (v && !v.paused) v.pause(); } catch (e) {}
    if (!rec.live && posMs < 2000) { closeMini('leave-early'); return; }
    var r;
    try { r = N.playMini(String(rec.src), String(rec.title || ''), String(posMs), headerLines(rec.src)); }
    catch (e) { r = 'throw'; }
    log({ t: Date.now(), ev: 'playMini', r: String(r), pos: posMs, live: !!rec.live, title: String(rec.title || '') });
  }
  window.addEventListener('pagehide', handOff, false);

  /* الحالة: لو الشل فاتح نافذة بالفعل، الصفحة مابتعملش حاجة تانية */
  window.AYMini = {
    state: function () {
      try {
        var s = (typeof N.miniState === 'function') ? N.miniState() : null;
        if (typeof s === 'string') { try { s = JSON.parse(s); } catch (e) { return null; } }
        return s || null;
      } catch (e) { return null; }
    },
    handOff: handOff,
    close: closeMini
  };
})();
