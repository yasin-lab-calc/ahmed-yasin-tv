/* The reader: one surah at a time, from the text that ships inside the app.
   No fetch, no outside service, nothing loaded at runtime.

   The text is Tanzil Uthmani 1.1 (CC BY 3.0) and it is data: it is never
   edited here. If something looks wrong on screen the bug is in this file.

   Rules this screen keeps: no yellow, red nowhere, the owner line in the
   header, and the credit for the text where it can be seen without hunting. */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var Q = window.QURAN_UTHMANI;
  var KEY = 'aytv.settings.v1';

  function setting(k, d) {
    try {
      var v = JSON.parse(localStorage.getItem(KEY)) || {};
      return (k in v) ? v[k] : d;
    } catch (e) { return d; }
  }

  /* the ayah marker follows the app's own rule for digits */
  var LATIN = true;
  function num(n) {
    var t = String(n);
    if (LATIN) return t;
    return t.replace(/[0-9]/g, function (d) { return '0123456789'.charAt(Number(d)); });
  }

  function param(k) {
    var out = '';
    location.search.replace(/[?&]([^=&]+)=([^&]*)/g, function (m, key, v) {
      if (decodeURIComponent(key) === k) out = decodeURIComponent(v.replace(/\+/g, ' '));
      return m;
    });
    return out;
  }

  if (!Q || !Q.surahs || !Q.surahs.length) {
    $('#q-body').innerHTML = '<p class="q-empty">تعذّر فتح نص المصحف داخل هذه النسخة.</p>';
    return;
  }

  var n = Math.max(1, Math.min(Q.surahs.length, Number(param('n')) || 1));
  var surah = Q.surahs[n - 1];

  var FONT = { sm: 19, md: 22, lg: 26 };
  var size = FONT[setting('qFont', 'md')] || FONT.md;
  var face = setting('qFace', 'o') === 'n'
    ? '"Noto Naskh Arabic","Traditional Arabic",serif'
    : '"KFGQPC Uthmanic Script HAFS","Amiri Quran","Scheherazade New","Traditional Arabic",serif';
  document.documentElement.style.setProperty('--q-size', size + 'px');
  document.documentElement.style.setProperty('--q-face', face);
  document.body.setAttribute('data-qbg', setting('qBg', 'dark'));
  if (setting('qNight', true) === false) document.body.setAttribute('data-qnight', '0');

  function esc(t) {
    return String(t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  var typeAr = { Meccan: 'مكية', Medinan: 'مدنية' };
  $('#q-title').textContent = 'سورة ' + surah.name;
  $('#q-sub').textContent = (typeAr[surah.type] || '') + ' · ' + num(surah.ayahs_count) +
    ' آية · الجزء ' + num(surah.juz_from) + ' · صفحة ' + num(surah.page_from);

  /* Tanzil writes the basmala inside the first ayah of every surah but the
     ninth, and the flag says when to draw it as a header instead: drawing it
     twice would be a change to the text on screen */
  var showBasmala = !!surah.bismillah_prefix;
  /* the basmala is read from the text itself, not typed here: a hand-typed
     copy differs by a diacritic and then the ayah keeps its own copy as well,
     which shows it twice */
  var BASMALA = (Q.surahs[0] && Q.surahs[0].ayahs && Q.surahs[0].ayahs[0])
    ? String(Q.surahs[0].ayahs[0].t) : '';

  var showNums = setting('qAyahNums', true) !== false;
  var html = '';
  if (showBasmala) html += '<p class="q-basmala">' + BASMALA + '</p>';
  html += '<p class="q-text">';
  for (var i = 0; i < surah.ayahs.length; i++) {
    var a = surah.ayahs[i];
    var t = String(a.t);
    /* the header already carries the basmala: take it off the first ayah so it
       is not read twice, and leave the ayah's own words untouched */
    if (i === 0 && showBasmala && BASMALA && t.indexOf(BASMALA) === 0) {
      t = t.slice(BASMALA.length).replace(/^\s+/, '');
    }
    html += '<span class="q-ayah" id="a' + a.n + '">' + esc(t) +
      (showNums ? '<span class="q-mark"><bdi dir="ltr">' + num(a.n) + '</bdi></span>' : '') +
      '</span> ';
  }
  html += '</p>';
  $('#q-body').innerHTML = html;
  document.title = 'Yasin Play — سورة ' + surah.name;

  /* the two neighbours, by number, without leaving the screen blank at the ends */
  var prev = $('#q-prev'), next = $('#q-next');
  if (n <= 1) prev.style.display = 'none';
  if (n >= Q.surahs.length) next.style.display = 'none';
  on(prev, 'click', function () { location.href = 'quran.html?n=' + (n - 1); });
  on(next, 'click', function () { location.href = 'quran.html?n=' + (n + 1); });
  prev.textContent = n > 1 ? 'السورة السابقة: ' + Q.surahs[n - 2].name : '';
  next.textContent = n < Q.surahs.length ? 'السورة التالية: ' + Q.surahs[n].name : '';

  on($('#w-back'), 'click', function () {
    if (history.length > 1) history.back(); else location.href = 'w_quran.html';
  });
})();
