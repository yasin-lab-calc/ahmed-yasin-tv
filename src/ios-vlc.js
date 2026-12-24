/* «افتح في VLC» — للآيفون والآيباد في نسخة المتصفح بس.

   السبب: سفاري على iOS مابيشغّلش mkv ولا ts، وبعض ملفات الأفلام صوتها AC3
   فبتطلع صورة من غير صوت. المشغّل بيعرض كارت خطأ صح، بس مفيش قدام المستخدم
   غير إنه يستسلم. الزرار ده بيدّيه طريق: VLC لو متسطب، أو نسخ الرابط.

   ملف مستقل عن player.js بقصد: مسار التشغيل متجمّد، وأي تعديل جوّاه بيتوقف
   عنده البناء. هنا بنراقب ظهور كارت الخطأ ونضيف الزرار جوّاه — من غير أي لمس
   لدوال الرابط ولا المحاولات ولا فتح المشغّل.

   متى يظهر:
   • الصيغة مش مدعومة على iOS من الأول (mkv · ts) — يظهر مع الكارت فورًا.
   • التشغيل فشل في المتصفح (كارت خطأ ظهر) — يظهر معاه.
   • mp4/hls شغال — مايظهرش خالص. */
(function () {
  'use strict';
  var ua = navigator.userAgent || '';
  var iOS = /iPad|iPhone|iPod/.test(ua) ||
    (/Macintosh/.test(ua) && 'ontouchstart' in document.documentElement && navigator.maxTouchPoints > 1);
  if (!iOS) return;
  if (window.__ayVlc) return;
  window.__ayVlc = 1;

  /* الصيغ اللي سفاري على iOS مايعرفهاش. m3u8 بيعرفه (HLS أصلي) فمش هنا. */
  var BAD_EXT = /\.(mkv|ts|avi|flv|wmv|mov\?|m4v)(\?|#|$)/i;
  var DONE = 'aytv.vlc.row';

  function srcNow() {
    try {
      var v = document.querySelector('video');
      if (v) {
        var s = v.currentSrc || v.getAttribute('src') || '';
        /* hls.js بيركّب بلاي‑باك ببلوب، وده مالوش لازمة لمشغّل خارجي —
           بنكمّل للرابط اللي في العنوان بدل ما نرجّع فاضي */
        if (s && !/^blob:/i.test(s)) return s;
      }
    } catch (e) {}
    try {
      var q = new URLSearchParams(location.search);
      var p = q.get('src') || '';
      if (p) return p;   /* URLSearchParams بيفك الترميز بنفسه */
    } catch (e2) {}
    try {
      if (window.AY_PLAY_SRC) return String(window.AY_PLAY_SRC);
    } catch (e3) {}
    return '';
  }

  function copyText(txt, btn) {
    var done = function () { if (btn) btn.textContent = 'اتنسخ'; };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(done, function () { legacy(); });
        return;
      }
    } catch (e) {}
    legacy();
    function legacy() {
      try {
        var ta = document.createElement('textarea');
        ta.value = txt;
        ta.setAttribute('readonly', 'readonly');
        ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, txt.length);
        var ok = document.execCommand && document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) done(); else if (btn) btn.textContent = 'انسخه من العنوان';
      } catch (e) { if (btn) btn.textContent = 'انسخه من العنوان'; }
    }
  }

  function vlcHref(u) {
    return 'vlc-x-callback://x-callback-url/stream?url=' + encodeURIComponent(u);
  }

  var STORE = 'https://apps.apple.com/us/app/vlc-media-player/id650377962';

  function whyText(url) {
    return BAD_EXT.test(String(url || '')) ? 'الملف مش مدعوم على الآيفون'
      : 'المتصفح على الآيفون مش قادر يشغّله — غالبًا الصوت بصيغة مش مدعومة';
  }

  /* سطر سبب بسيط فوق الأزرار — مرة واحدة بس */
  function addWhy(card, url) {
    if (!card || card.querySelector('.pe-vlc-why')) return;
    var w = document.createElement('div');
    w.className = 'pe-vlc-why';
    w.textContent = whyText(url);
    card.appendChild(w);
  }

  function addRow(card, url) {
    if (!card || !url) return;
    if (card.querySelector('.pe-vlc')) return;
    addWhy(card, url);
    var row = document.createElement('div');
    row.className = 'pe-vlc';
    row.setAttribute('data-url', url);
    var a = document.createElement('a');
    a.className = 'pe-btn pe-vlc-open';
    a.href = vlcHref(url);
    a.textContent = 'افتح في VLC';
    a.setAttribute('rel', 'noreferrer');
    var g = document.createElement('a');
    g.className = 'pe-btn pe-vlc-get';
    g.href = STORE;
    g.target = '_blank';
    g.rel = 'noopener noreferrer';
    g.textContent = 'نزّل VLC';
    var b = document.createElement('button');
    b.className = 'pe-btn pe-vlc-copy';
    b.type = 'button';
    b.textContent = 'انسخ اللينك';
    b.onclick = function () { copyText(url, b); };
    row.appendChild(a);
    row.appendChild(g);
    row.appendChild(b);
    card.appendChild(row);
  }

  function check() {
    var url = srcNow();
    if (!url) return;
    var card = document.querySelector('.play-err');
    if (card) { addRow(card, url); return; }
    /* كارت MKV أصله بيقول «نزّل الحلقة» وتطبيق أندرويد — على الآيفون ده
       مش مفيد. بنعمله نسخة iOS: نص واحد صادق + الزرارين، جوّه الكارت
       نفسه (الملف بتاع الكارت متجمّد فبنغيّر من برّه، من غير لمسه). */
    var mkv = document.getElementById('mkv-card');
    if (mkv && !mkv.querySelector('.pe-vlc')) {
      var inner = mkv.querySelector('.mkv-in') || mkv;
      var ss = inner.querySelectorAll('.mkv-s');
      if (ss[1]) ss[1].textContent = 'الملف مش مدعوم على الآيفون — افتحه في VLC أو انسخ اللينك.';
      var dl = inner.querySelector('a.mkv-btn');
      if (dl) dl.style.display = 'none';            /* تنزيل APK مش لآيفون */
      var row = document.createElement('div');
      row.className = 'pe-vlc';
      var a = document.createElement('a');
      a.className = 'mkv-btn pe-vlc-open';
      a.href = vlcHref(url);
      a.textContent = 'افتح في VLC';
      var g = document.createElement('a');
      g.className = 'mkv-btn pe-vlc-get';
      g.href = STORE;
      g.target = '_blank';
      g.rel = 'noopener noreferrer';
      g.textContent = 'نزّل VLC';
      var b = document.createElement('button');
      b.className = 'mkv-back pe-vlc-copy';
      b.type = 'button';
      b.textContent = 'انسخ اللينك';
      b.onclick = function () { copyText(url, b); };
      row.appendChild(a); row.appendChild(g); row.appendChild(b);
      var back = inner.querySelector('.mkv-back');
      if (back) inner.insertBefore(row, back); else inner.appendChild(row);
    }
  }

  /* كارت الخطأ بيتبني بعدين (مش موجود في HTML الصفحة)، فبنراقب */
  function watch() {
    try {
      var mo = new MutationObserver(function () { check(); });
      mo.observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    setInterval(check, 1200);
  }

  function boot() {
    var url = srcNow();
    /* صيغة مش مدعومة على iOS: من غير ما نستنى فشل — الرابط نفسه بيقول */
    if (url && BAD_EXT.test(url)) {
      /* الكارت لسه مش موجود؛ بنستنى ظهوره أو بنعمل سطر تحت الفيديو لو الفيديو نفسه رفض */
      var iv = setInterval(function () {
        var card = document.querySelector('.play-err');
        if (card) { addRow(card, srcNow() || url); clearInterval(iv); }
      }, 400);
      setTimeout(function () { clearInterval(iv); }, 60000);
    }
    watch();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, false);
  else boot();
})();
