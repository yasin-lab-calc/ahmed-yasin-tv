/* × على كارت «استكمال المشاهدة»: بيشيل نقطة التوقف من aytv.pos.v1 فالكارت
   يختفي، ولو الشريحة فضيت بتختفي هي كمان. */
(function () {
  'use strict';
  var POS = 'aytv.pos.v1';
  function get() { try { return JSON.parse(localStorage.getItem(POS) || '{}') || {}; } catch (e) { return {}; } }
  function put(o) { try { localStorage.setItem(POS, JSON.stringify(o)); } catch (e) {} }
  function decorate() {
    var cards = document.querySelectorAll('#continue .card[data-id]');
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (c.querySelector('.cc-x')) continue;
      var id = c.getAttribute('data-id');
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cc-x';
      b.setAttribute('aria-label', 'شيل من استكمال المشاهدة');
      b.textContent = '×';
      (function (card, cid) {
        b.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          var o = get();
          delete o[String(cid)];
          put(o);
          if (card.parentNode) card.parentNode.removeChild(card);
          var row = document.getElementById('continue');
          if (row && !row.querySelector('.card[data-id]')) row.style.display = 'none';
          if (window.AYShell && window.AYShell.toast) window.AYShell.toast('اتشال من استكمال المشاهدة');
        }, true);
      })(c, id);
      c.appendChild(b);
    }
  }
  var tries = 0;
  var iv = setInterval(function () { decorate(); if (++tries > 24) clearInterval(iv); }, 500);
  if (window.MutationObserver) {
    var box = document.getElementById('continue');
    if (box) new MutationObserver(decorate).observe(box, { childList: true, subtree: true });
  }
})();
