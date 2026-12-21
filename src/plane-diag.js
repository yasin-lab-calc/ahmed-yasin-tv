/* تشخيص مقاس الصورة على التلفاز (فرع tv-native-stage).
   - التلفاز بيرسم طبقة الفيديو من **صندوق العنصر**، وobject-fit لوحده مش موثوق
     على webOS: فبنحسب الصندوق بالبكسل ونحطه على العنصر نفسه (نفس نوع ملء
     الصورة اللي في الإعدادات).
   - وأول ٢٠ ثانية من التشغيل بنطبع فوق الصورة أرقام المقاس (نافذة/شاشة/dpr/
     صندوق الفيديو) — صورة واحدة من المستخدم بتحسم مشكلة مقاس من غير تخمين. */
(function () {
  'use strict';
  if (!/player\.html$/i.test(location.pathname)) return;

  var TV = /Android ?TV|Google ?TV|Leanback|BRAVIA|AFT[MBSP]|Smart-?TV|NetCast|webOS\.TV|Tizen|HbbTV/i.test(navigator.userAgent || '');
  var box = null, done = false, timer = 0;

  function vid() { return document.querySelector('#video video') || document.querySelector('video'); }
  function pref(k, d) {
    try { return (JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}') || {})[k] || d; } catch (e) { return d; }
  }

  /* مقاس الصندوق: نفس معنى fit/stretch/orig اللي في الإعدادات */
  function sizeBox() {
    var v = vid();
    var stage = document.getElementById('video') || (v && v.parentNode);
    if (!v || !stage || !v.videoWidth || !v.videoHeight) return;
    var r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var mode = pref('aspect', 'fit');
    var w = r.width, h = r.height, left = 0, top = 0;
    if (mode !== 'stretch') {
      var ar = v.videoWidth / v.videoHeight, boxAr = r.width / r.height;
      if (mode === 'orig') { w = v.videoWidth; h = v.videoHeight; }
      else if (ar > boxAr) { h = Math.round(r.width / ar); } else { w = Math.round(r.height * ar); }
      left = Math.round((r.width - w) / 2);
      top = Math.round((r.height - h) / 2);
    }
    v.style.width = Math.round(w) + 'px';
    v.style.height = Math.round(h) + 'px';
    v.style.right = 'auto'; v.style.bottom = 'auto';
    v.style.left = left + 'px'; v.style.top = top + 'px';
  }

  function show() {
    if (done || !TV) return;
    var v = vid();
    if (!v || v.paused || !v.videoWidth) return;
    done = true;
    sizeBox();
    var r = v.getBoundingClientRect();
    box = document.createElement('div');
    box.id = 'plane-diag';
    box.style.cssText = 'position:fixed;inset-inline:8px;top:8px;z-index:2147483600;direction:ltr;' +
      'font:600 11px/1.45 ui-monospace,monospace;color:#0A0A0D;background:rgba(243,212,136,.92);' +
      'border-radius:8px;padding:6px 8px;pointer-events:none;white-space:pre-wrap';
    box.textContent = 'win ' + window.innerWidth + 'x' + window.innerHeight +
      '  screen ' + ((window.screen && screen.width) || 0) + 'x' + ((window.screen && screen.height) || 0) +
      '  dpr ' + (window.devicePixelRatio || 1) +
      '\nvideo box ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' at ' + Math.round(r.left) + ',' + Math.round(r.top) +
      '  intrinsic ' + v.videoWidth + 'x' + v.videoHeight + '  aspect ' + pref('aspect', 'fit');
    document.body.appendChild(box);
    clearTimeout(timer);
    timer = setTimeout(function () { if (box && box.parentNode) box.parentNode.removeChild(box); box = null; }, 20000);
  }

  var v0 = null;
  setInterval(function () {
    var v = vid();
    if (v && v !== v0) {
      v0 = v;
      v.addEventListener('playing', show, false);
      v.addEventListener('loadedmetadata', function () { if (TV) sizeBox(); }, false);
      v.addEventListener('resize', function () { if (TV) sizeBox(); }, false);
    }
  }, 500);
  window.addEventListener('resize', function () { if (TV) sizeBox(); }, false);
  window.addEventListener('orientationchange', function () { if (TV) sizeBox(); }, false);
  window.__ayPlaneDiag = { size: sizeBox, show: show, tv: TV };
})();
