/* زرار «الآن» في الدليل: بيرجّع الجدول على عمود الوقت الحالي — تفصيلة صغيرة
   بتوفر سحب طويل على التابلت بعد ما يتفرج على قناة بعيدة. */
(function () {
  'use strict';
  var epg = document.getElementById('g-epg');
  var host = document.getElementById('g-chips');
  if (!epg || !host) return;
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'g-now-btn';
  b.textContent = 'الآن';
  b.addEventListener('click', function () {
    var line = document.getElementById('g-now');
    if (!line) return;
    var target = line.offsetLeft - epg.clientWidth / 2;
    try { epg.scrollTo({ left: Math.max(0, target), behavior: 'smooth' }); }
    catch (e) { epg.scrollLeft = Math.max(0, target); }
    b.classList.add('is-on');
    setTimeout(function () { b.classList.remove('is-on'); }, 900);
  }, false);
  function place() { if (!host.querySelector('.g-now-btn')) host.appendChild(b); }
  place();
  /* الدليل بيعيد رسم الشرائح بعد التحميل، فالزرار بيترجع مكانه */
  if (window.MutationObserver) new MutationObserver(place).observe(host, { childList: true });
  setTimeout(place, 1500);
  setTimeout(place, 4000);
})();
