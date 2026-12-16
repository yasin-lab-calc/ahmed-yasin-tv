/* ريموت التلفزيون في المشغّل: زرار الرجوع في الريموت بيخرج من المشغّل.
   ملف منفصل عن player.js عشان مسار اللايف مايتلمسش. */
(function (g) {
  'use strict';
  if (!/player\.html$/i.test(location.pathname)) return;
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var k = e.key;
    if (k !== 'Escape' && k !== 'Backspace' && k !== 'GoBack') return;
    var t = e.target;
    var tag = t ? String(t.tagName || '').toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || (t && t.isContentEditable)) return;
    e.preventDefault();
    if (g.history.length > 1) g.history.back(); else location.href = 'home.html';
  }, true);
})(window);
