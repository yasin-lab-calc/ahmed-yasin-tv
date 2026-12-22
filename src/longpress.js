/* الضغط المطوّل على كارت قناة: قائمة سريعة (تشغيل · مفضلة) بدل ما الدوسة
   العادية تفتح المشغّل على طول. الملف منفصل عن live.js عن قصد: live.js
   مجمّد، وده سلوك إضافي فوق اللي موجود مش تغيير فيه.

   القناة المباشرة ملهاش صفحة تفاصيل — البند ٢٨ بيقول الدوسة تفتح المشغّل
   على طول، فمفيش «تفاصيل» في القائمة. كل زرار هنا بيعمل حاجة حقيقية. */
(function () {
  'use strict';
  var HOLD = 520;            /* a normal tap is shorter than this */
  var timer = 0, menu = null, cur = null, swallow = false, prog = false;

  function favGet() {
    try { return JSON.parse(localStorage.getItem('aytv.fav.ch.v1') || '{}') || {}; } catch (e) { return {}; }
  }
  function favPut(o) {
    try { localStorage.setItem('aytv.fav.ch.v1', JSON.stringify(o)); } catch (e) {}
  }
  function toast(t) {
    try { if (window.AYShell && window.AYShell.toast) window.AYShell.toast(t); } catch (e) {}
  }
  function close() {
    if (menu && menu.parentNode) menu.parentNode.removeChild(menu);
    menu = null;
    cur = null;
  }

  function open(card, x, y) {
    close();
    var id = String(card.getAttribute('data-id') || '');
    if (!id) return;
    var on = !!favGet()[id];
    cur = card;
    menu = document.createElement('div');
    menu.className = 'lp-menu';
    menu.setAttribute('role', 'menu');
    menu.innerHTML =
      '<button class="lp-i" type="button" data-a="play">تشغيل</button>' +
      '<button class="lp-i' + (on ? ' is-on' : '') + '" type="button" data-a="fav">' +
      (on ? 'شيلها من المفضلة' : 'مفضلة') + '</button>';
    document.body.appendChild(menu);
    var w = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.left = Math.min(Math.max(8, x - w / 2), window.innerWidth - w - 8) + 'px';
    menu.style.top = Math.min(Math.max(8, y + 12), window.innerHeight - h - 8) + 'px';
    swallow = true;
  }

  function playCard(card) {
    var t = card.querySelector('[data-open]') || card;
    prog = true;
    try { t.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); } catch (e) { t.click(); }
    prog = false;
  }

  function toggleFav(card, id) {
    var o = favGet();
    if (o[id]) delete o[id]; else o[id] = 1;
    favPut(o);
    var heart = card.querySelector('.ch-fav');
    if (heart) heart.classList.toggle('is-on', !!o[id]);
    toast(o[id] ? 'اتضافت للمفضلة' : 'اتشالت من المفضلة');
  }

  /* 1) the hold itself */
  document.addEventListener('pointerdown', function (e) {
    var card = e.target && e.target.closest ? e.target.closest('#lv-grid .ch') : null;
    if (!card || e.button === 2) return;
    if (menu) close();
    swallow = false;
    var x = e.clientX, y = e.clientY;
    timer = setTimeout(function () { timer = 0; open(card, x, y); }, HOLD);
  }, true);

  function cancel() { if (timer) { clearTimeout(timer); timer = 0; } }
  document.addEventListener('pointerup', cancel, true);
  document.addEventListener('pointercancel', cancel, true);
  document.addEventListener('pointermove', function (e) {
    if (timer && (Math.abs(e.movementX) > 6 || Math.abs(e.movementY) > 6)) cancel();
  }, true);

  /* 2) the menu's own buttons run first, before anything else sees the click */
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.lp-i') : null;
    if (!b || !menu || !menu.contains(b)) return;
    e.preventDefault();
    e.stopPropagation();
    var card = cur, a = b.getAttribute('data-a');
    if (a === 'play' && card) { close(); swallow = false; playCard(card); return; }
    if (a === 'fav' && card) { toggleFav(card, String(card.getAttribute('data-id') || '')); close(); swallow = false; return; }
    close();
  }, true);

  /* 3) the tap that ends a hold must not also open the channel */
  document.addEventListener('click', function (e) {
    if (prog) return;
    if (swallow) {
      swallow = false;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (menu && !menu.contains(e.target)) close();
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menu) close();
  });
})();
