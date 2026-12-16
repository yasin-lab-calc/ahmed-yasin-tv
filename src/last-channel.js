/* شريحة «آخر قناة» في شاشة اللايف: تفصيلة صغيرة بتوفر عليه يدور على القناة
   اللي كان عليها. بتقرا اللي player-ui سجّله، ومابتلمسش كود اللايف. */
(function () {
  'use strict';
  function read() {
    try { return JSON.parse(localStorage.getItem('aytv.lastch.v1') || 'null'); } catch (e) { return null; }
  }
  var it = read();
  if (!it || !it.id) return;
  if (Date.now() - Number(it.ts || 0) > 7 * 24 * 3600 * 1000) return;
  var host = document.querySelector('.scroll') || document.body;
  if (!host || document.querySelector('.lc-chip')) return;
  var chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'lc-chip';
  chip.innerHTML = '<span class="lc-t">آخر قناة</span><span class="lc-n"></span><span class="lc-go">افتح</span>';
  chip.querySelector('.lc-n').textContent = it.title || ('قناة ' + it.id);
  chip.addEventListener('click', function () {
    location.href = 'player.html?live=1&id=' + encodeURIComponent(it.id) +
      (it.title ? '&title=' + encodeURIComponent(it.title) : '');
  }, false);
  host.insertBefore(chip, host.firstChild);
})();
