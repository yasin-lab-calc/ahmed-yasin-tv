/* One settings section: the pages inside it as large icon tiles, a name and a
   short line under each. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl) { location.replace('index.html'); return; }

  window.AYShell.init('settings');

  var key = '';
  location.search.replace(/[?&]s=([^&]*)/, function (m, v) { key = decodeURIComponent(v); return m; });

  var G = window.AY_SETTINGS_GROUPS || [], grp = null, i;
  for (i = 0; i < G.length; i++) if (G[i].k === key) grp = G[i];
  if (!grp) grp = G[0];

  $('#grp-title').textContent = grp.t;
  var sub = document.getElementById('st-sub');
  if (sub) sub.textContent = grp.s;

  var h = '';
  for (i = 0; i < grp.items.length; i++) {
    var it = grp.items[i];
    h += '<a class="st-tile" href="' + it.href + '">' +
      '<span class="st-tile-ic"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" ' +
      'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + it.ic + '</svg></span>' +
      '<span class="st-tile-t">' + it.t + '</span>' +
      '<span class="st-tile-s">' + it.s + '</span></a>';
  }
  $('#grp-grid').innerHTML = '<div class="st-tiles">' + h + '</div>';

  on($('#st-back'), 'click', function () {
    if (history.length > 1) history.back(); else location.href = 'settings.html';
  });
})();
