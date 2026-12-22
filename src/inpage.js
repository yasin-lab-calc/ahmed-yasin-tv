/* المشغّل جوه الصفحة (item 57): بدل ما نروح لصفحة player.html ونسيب صفحة
   العمل، المشغّل بيفتح كشيت فوق الصفحة واللي تحتها باين مظلّل. القفل بيرجّع
   المكان اللي كان واقف فيه بالظبط، والفيديو بيقف لأن الـiframe بيتشال.
   المشغّل نفسه هو نفس player.html — مفيش نسخة تانية من منطق التشغيل. */
(function () {
  'use strict';
  if (window.AYInPage) return;

  var box = null, frame = null, lastY = 0, lastFocus = null;

  function isEn() {
    try {
      var s = JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}') || {};
      return String(s.lang || '').toLowerCase().indexOf('en') === 0;
    } catch (e) { return false; }
  }
  function scroller() { return document.getElementById('scroll') || document.scrollingElement || document.documentElement; }

  function close() {
    if (!box) return;
    try { frame.src = 'about:blank'; } catch (e) {}
    if (box.parentNode) box.parentNode.removeChild(box);
    box = null; frame = null;
    document.body.classList.remove('is-inpage');
    var sc = scroller();
    if (sc) sc.scrollTop = lastY;
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
    document.removeEventListener('keydown', onKey, true);
  }

  function onKey(e) {
    if (e.key === 'Escape' || e.keyCode === 27 || e.keyCode === 4) { e.preventDefault(); close(); }
  }

  function open(url, title) {
    if (!url) return;
    if (box) close();
    var sc = scroller();
    lastY = sc ? sc.scrollTop : 0;
    lastFocus = document.activeElement;

    box = document.createElement('div');
    box.className = 'ipl';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.innerHTML =
      '<div class="ipl-sheet">' +
        '<div class="ipl-bar">' +
          '<button class="ipl-x" type="button"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg><span></span></button>' +
          '<b class="ipl-t"></b>' +
        '</div>' +
        '<div class="ipl-v"><iframe class="ipl-f" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>' +
      '</div>';
    document.body.appendChild(box);
    document.body.classList.add('is-inpage');

    box.querySelector('.ipl-x span').textContent = isEn() ? 'Back' : 'رجوع';
    box.querySelector('.ipl-t').textContent = title || '';
    frame = box.querySelector('.ipl-f');
    /* القفل عندنا فوق («رجوع») — زرار «العودة» بتاع المشغّل جوه الشيت بيعمل
       رجوع في تاريخ الـiframe نفسه ويطلع صفحة فاضية، فبيتخفي جوه الشيت بس */
    frame.addEventListener('load', function () {
      try {
        var d = frame.contentDocument;
        if (!d || !d.head) return;
        var st = d.createElement('style');
        st.textContent = '#btn-menu{display:none !important}';
        d.head.appendChild(st);
      } catch (e) {}
    }, false);
    frame.src = url;

    box.querySelector('.ipl-x').addEventListener('click', close, false);
    box.addEventListener('click', function (e) { if (e.target === box) close(); }, false);
    document.addEventListener('keydown', onKey, true);
    try { frame.focus(); } catch (e) {}
  }

  function titleOf(u) {
    try { var m = String(u).match(/[?&]title=([^&]*)/); return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : ''; } catch (e) { return ''; }
  }
  /* اللي بيتنادى من صفحات العمل: بيرجّع true لو فتح جوه الصفحة */
  window.AYPlay = function (u, t) { if (!u) return false; open(u, t || titleOf(u)); return true; };
  window.AYInPage = { open: open, close: close, isOpen: function () { return !!box; } };
})();
