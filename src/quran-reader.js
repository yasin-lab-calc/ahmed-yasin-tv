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

  /* الأرقام في القارئ تتبع قاعدة التطبيق: عربي-هندي في الواجهة العربية
     (كانت لاتينية في الكود، والخط كان بيرسمها عربي-هندي فكانت بتبان صح
     بالعين بس النص المنسوخ كان لاتيني) */
  var LATIN = false;
  function num(n) {
    var t = String(n);
    if (LATIN) return t;
    return t.replace(/[0-9]/g, function (d) { return String(d); });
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
    $('#q-body').innerHTML = '<p class="q-empty">مش قادر أفتح نص المصحف في النسخة دي.</p>';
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
  /* الواجهة تترجم، واسم السورة والنص بيفضلوا عربي */
  var EN = window.__ayLang === 'en';
  $('#q-title').textContent = (EN ? 'Surah ' : 'سورة ') + surah.name;
  $('#q-sub').textContent = EN
    ? ((surah.type === 'Medinan' ? 'Medinan' : 'Meccan') + ' · ' + num(surah.ayahs_count) + ' verses · Juz ' +
       num(surah.juz_from) + ' · page ' + num(surah.page_from))
    : ((typeAr[surah.type] || '') + ' · ' + num(surah.ayahs_count) +
       ' آية · الجزء ' + num(surah.juz_from) + ' · صفحة ' + num(surah.page_from));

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
  document.title = 'Yasin player — سورة ' + surah.name;

  /* the two neighbours, by number, without leaving the screen blank at the ends */
  var prev = $('#q-prev'), next = $('#q-next');
  if (n <= 1) prev.style.display = 'none';
  if (n >= Q.surahs.length) next.style.display = 'none';
  on(prev, 'click', function () { location.href = 'quran.html?n=' + (n - 1); });
  on(next, 'click', function () { location.href = 'quran.html?n=' + (n + 1); });
  prev.textContent = n > 1 ? 'السورة السابقة: ' + Q.surahs[n - 2].name : '';
  next.textContent = n < Q.surahs.length ? ((window.__ayLang === 'en' ? 'Next surah: ' : 'السورة التالية: ') + Q.surahs[n].name) : '';

  /* وصل من البحث أو من «كمّل من»: ننزل على الآية نفسها ونعلّمها شوية */
  var jump = Number(param('a')) || 0;
  if (jump) {
    var hit = document.getElementById('a' + jump);
    if (hit) {
      hit.classList.add('q-hit');
      try { hit.scrollIntoView({ block: 'center' }); } catch (e) { hit.scrollIntoView(); }
      setTimeout(function () { hit.classList.remove('q-hit'); }, 2600);
    }
  }

  /* ---------- علامات الآيات ----------
     ميزة منفصلة: بتعلّم الآية اللي بتقراها وتلاقيها تاني من قايمة. النص نفسه
     مااتلمسش — العلامة لون وخط جانبي على الآية بس. */
  var MK = 'aytv.qmark.v1';
  function marksGet() {
    try { var l = JSON.parse(localStorage.getItem(MK) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; }
  }
  function marksPut(l) { try { localStorage.setItem(MK, JSON.stringify(l.slice(0, 60))); } catch (e) {} }

  var tools = document.createElement('div');
  tools.className = 'q-tools';
  tools.innerHTML =
    '<button class="q-tool" id="q-add" type="button">علّم الآية اللي بتقراها</button>' +
    '<button class="q-tool q-tool-list" id="q-marks-btn" type="button">علاماتي <b id="q-marks-n">٠</b></button>';
  var bodyEl = $('#q-body');
  if (bodyEl && bodyEl.parentNode) bodyEl.parentNode.insertBefore(tools, bodyEl);

  var marksBox = document.createElement('div');
  marksBox.className = 'q-marks';
  marksBox.hidden = true;
  if (bodyEl && bodyEl.parentNode) bodyEl.parentNode.insertBefore(marksBox, bodyEl);

  function ayahText(a) {
    var el = document.getElementById('a' + a);
    if (!el) return '';
    var t = '';
    for (var i = 0; i < el.childNodes.length; i++) {
      if (el.childNodes[i].nodeType === 3) t += el.childNodes[i].nodeValue;
    }
    return t.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function paintMarks() {
    var all = marksGet(), i;
    var on = {};
    for (i = 0; i < all.length; i++) if (Number(all[i].s) === n) on[String(all[i].a)] = 1;
    var els = document.querySelectorAll('.q-ayah');
    for (i = 0; i < els.length; i++) {
      els[i].classList.toggle('q-marked', !!on[els[i].id.slice(1)]);
    }
    var cnt = $('#q-marks-n');
    if (cnt) cnt.textContent = num(all.length);
    all = all.slice().sort(function (x, y) { return Number(y.ts) - Number(x.ts); });
    var h = '';
    for (i = 0; i < all.length; i++) {
      var m = all[i];
      h += '<div class="q-mrow">' +
        '<a class="q-mlink" href="quran.html?n=' + encodeURIComponent(m.s) + '&a=' + encodeURIComponent(m.a) + '">' +
          '<span class="q-mname">' + esc(m.name || '') + ' · آية ' + num(m.a) + '</span>' +
          '<span class="q-mtxt">' + esc(String(m.t || '').slice(0, 60)) + '…</span></a>' +
        '<button class="q-mx" type="button" data-ms="' + encodeURIComponent(m.s) + '" data-ma="' + encodeURIComponent(m.a) + '" aria-label="شيل العلامة">×</button>' +
        '</div>';
    }
    if (!all.length) h = '<p class="q-mempty">مفيش علامات لسه. علّم أي آية وهيظهر هنا.</p>';
    marksBox.innerHTML = h;
  }

  on(tools.querySelector('#q-add'), 'click', function () {
    var a = currentAyah();
    if (!a) return;
    var all = marksGet(), key = n + ':' + a, i;
    for (i = 0; i < all.length; i++) {
      if (String(all[i].s) + ':' + String(all[i].a) === key) {
        all.splice(i, 1);
        marksPut(all);
        paintMarks();
        if (window.AYShell && window.AYShell.toast) window.AYShell.toast('اتشالت العلامة');
        return;
      }
    }
    all.unshift({ s: n, a: a, name: surah.name, t: ayahText(a), ts: Date.now() });
    marksPut(all);
    paintMarks();
    if (window.AYShell && window.AYShell.toast) window.AYShell.toast('اتحفظت علامة على آية ' + num(a));
  });

  on(tools.querySelector('#q-marks-btn'), 'click', function () { marksBox.hidden = !marksBox.hidden; });
  on(marksBox, 'click', function (e) {
    var t = e.target;
    while (t && t !== marksBox && !(t.className && String(t.className).indexOf('q-mx') >= 0)) t = t.parentNode;
    if (!t || t === marksBox) return;
    var all = marksGet().filter(function (m) {
      return !(String(m.s) === t.getAttribute('data-ms') && String(m.a) === t.getAttribute('data-ma'));
    });
    marksPut(all);
    paintMarks();
  });

  paintMarks();

  /* آخر موضع قراءة: الآية اللي على حدّ الشاشة من فوق، بتتحفظ للصفحة اللي بعدها */
  var QPOS = 'aytv.qpos.v1';
  var scroller = document.getElementById('scroll') || window;
  function currentAyah() {
    var els = document.querySelectorAll('.q-ayah');
    if (!els.length) return 0;
    var base = (scroller === window ? 0 : scroller.getBoundingClientRect().top) + 70;
    for (var i = 0; i < els.length; i++) {
      if (els[i].getBoundingClientRect().bottom > base) return Number(els[i].id.slice(1)) || 0;
    }
    return Number(els[els.length - 1].id.slice(1)) || 0;
  }
  function savePos() {
    var a = currentAyah();
    if (!a) return;
    try {
      localStorage.setItem(QPOS, JSON.stringify({ s: n, a: a, name: surah.name, ts: Date.now() }));
    } catch (e) {}
  }
  var posT = 0;
  on(scroller, 'scroll', function () {
    if (posT) return;
    posT = setTimeout(function () { posT = 0; savePos(); }, 400);
  });
  on(window, 'pagehide', savePos);
  setTimeout(savePos, 1500);

  on($('#w-back'), 'click', function () {
    if (history.length > 1) history.back(); else location.href = 'w_quran.html';
  });
})();
