/* مفاتيح ريموت التلفاز (فرع tv-native-stage).
   Tizen بيبعت 10009 للرجوع و10182 للخروج، وwebOS بيبعت 461 (وبعض الإصدارات 8)،
   والمتصفح بيبعت Escape. التطبيق كله بيفهم Escape، فالملف ده بيوحّدهم عليه
   بدل ما كل شاشة تعرف أرقام كل منصة. وعلى Tizen بيسجّل مفاتيح الوسائط
   (tvinputdevice) وبيخرج من التطبيق على 10182. الأرقام دي معروفة في توثيق
   المنصتين ومتكررة في مشاريع MIT زي ultra-tv — من غير أي كود منهم. */
(function () {
  'use strict';
  var ua = navigator.userAgent || '';
  var TIZEN = /Tizen/i.test(ua);
  var WEBOS = /web0s|webOS|NetCast/i.test(ua);
  var BACK = { 10009: 1, 461: 1, 8: 1 };
  var EXIT = { 10182: 1 };

  function exitApp() {
    try { if (TIZEN && window.tizen && window.tizen.application) { window.tizen.application.getCurrentApplication().exit(); return; } } catch (e) {}
    try { if (WEBOS && window.webOS && window.webOS.platformBack) { window.webOS.platformBack(); return; } } catch (e) {}
    try { window.close(); } catch (e) {}
  }

  /* التطبيق بيسمع Escape؛ بنبعتله واحد لما الريموت يبعت كود المنصة */
  function asEscape() {
    try {
      var ev = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true });
      document.dispatchEvent(ev);
    } catch (e) {}
  }

  document.addEventListener('keydown', function (e) {
    var k = Number(e.keyCode || e.which || 0);
    if (EXIT[k]) { e.preventDefault(); exitApp(); return; }
    if (BACK[k] && e.key !== 'Escape') {
      e.preventDefault();
      window.__ayKeyMapped = k;
      asEscape();
    }
  }, true);

  /* سلوك الريموت من الإعدادات: «تلفاز» الأسهم تخرج من خانة الكتابة،
     و«وسائط» أزرار التشغيل بتوقف وتشغّل الفيديو اللي على الشاشة. */
  function remoteMode() {
    try { return (JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}') || {}).remoteMode || 'standard'; } catch (e) { return 'standard'; }
  }
  document.addEventListener('keydown', function (e) {
    var m = remoteMode(), k = e.key || '';
    if (m === 'media' && /^Media(PlayPause|Play|Pause|Stop)$/.test(k)) {
      var v = document.querySelector('video');
      if (!v) return;
      e.preventDefault();
      try {
        if (k === 'MediaPlay') v.play();
        else if (k === 'MediaPause' || k === 'MediaStop') v.pause();
        else if (v.paused) v.play(); else v.pause();
      } catch (er) {}
      return;
    }
    if (m === 'tv' && /^Arrow(Up|Down|Left|Right)$/.test(k)) {
      var a = document.activeElement;
      if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable)) {
        e.preventDefault();
        try { a.blur(); } catch (er) {}
      }
    }
  }, true);

  /* مفاتيح الوسائط على Tizen لازم تتسجل الأول، وإلا الريموت مش هيبعتها */
  if (TIZEN && window.tizen && window.tizen.tvinputdevice) {
    try {
      ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaFastForward', 'MediaRewind']
        .forEach(function (k) { window.tizen.tvinputdevice.registerKey(k); });
      window.__ayTvKeys = 'registered';
    } catch (e) { window.__ayTvKeys = 'failed'; }
  }
  window.__ayTvKeysInfo = { tizen: TIZEN, webos: WEBOS };
})();
