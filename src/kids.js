/* Yasin player — وضع الأطفال.
   قفل بيخلي التطبيق للعيال: يخفي الحساب والإعدادات والأقسام اللي مش ليهم،
   ومايتقفلش غير بالكود. الكود هو نفس كود التطبيق، مش كود تاني، عشان مايبقى عنده كودين. */
(function (g) {
  'use strict';
  var KEY = 'aytv.kids.v1';
  var ADULT = /(?:\+?\s*18\s*\+?|adult|xxx|porn|erotic|\u0644لكبار|\u0625باحي|\u0627باحي|\u0633كس)/i;
  /* الصفحات اللي ماتفتحش خالص والوضع شغّال */
  var LOCKED = /^(settings|st-|account|catlist|people|pair|install|more|sec)/;

  function get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  var st = get();
  var on = !!(st && st.on);

  function paint() {
    try {
      document.documentElement.className += (document.documentElement.className ? ' ' : '') + 'kids';
      if (document.body) document.body.classList.add('kids');
    } catch (e) {}
  }
  if (on) {
    paint();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint, false);
    var page = String(location.pathname || '').split('/').pop();
    if (LOCKED.test(page)) { location.replace('home.html'); }
  }

  g.AYKids = {
    on: function () { return on; },
    adult: function (name) { return ADULT.test(String(name == null ? '' : name)); },
    set: function (v) {
      on = !!v;
      var o = get() || {};
      o.on = on ? 1 : 0;
      o.ts = Date.now();
      try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
      if (on) paint();
      return on;
    },
    off: function () { return this.set(false); }
  };
})(window);
