/* مدخل «متعدد الشاشات» جوه شاشة القنوات، جنب أزرار الجدول/الشبكة بنفس الشكل.
   ملف منفصل عشان كود اللايف نفسه مايتلمسش. */
(function (g) {
  'use strict';
  if (!/live\.html$/i.test(location.pathname)) return;

  function build() {
    if (document.getElementById('lv-multi')) return true;
    var anchor = document.getElementById('lv-view') || document.getElementById('lv-mode');
    if (!anchor || !anchor.parentNode) return false;
    var b = document.createElement('a');
    b.id = 'lv-multi';
    b.className = anchor.className;
    b.href = 'multi.html';
    b.setAttribute('aria-label', 'متعدد الشاشات');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' +
      '<rect x="3" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="4" width="8" height="7" rx="1.5"/>' +
      '<rect x="3" y="13" width="8" height="7" rx="1.5"/><rect x="13" y="13" width="8" height="7" rx="1.5"/></svg>' +
      '<span>٤ شاشات</span>';
    b.style.textDecoration = 'none';
    anchor.parentNode.insertBefore(b, anchor.nextSibling);
    return true;
  }

  if (!build()) {
    var tries = 0;
    var t = setInterval(function () {
      if (build() || ++tries > 40) clearInterval(t);
    }, 250);
  }
})(window);
