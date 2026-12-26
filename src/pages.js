/* Splash, lock, people, playlists (catlist), sections (sec), about. */
(function () {
  /* the account form's open state, kept above the functions that redraw it */
  var profForm = { open: false, name: '' };
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };
  var PAGE = document.body.getAttribute('data-page');
  var arNum = function (n) { return String(n).replace(/[0-9]/g, function (d) { return String(d); }); };

  var KEY = 'aytv.settings.v1';
  function settings() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function ic(p, w) {
    return '<svg viewBox="0 0 24 24" width="' + (w || 18) + '" height="' + (w || 18) + '" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  }
  var ARROW = '<span class="pg-arrow"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></span>';

  /* ---------- splash ---------- */
  if (PAGE === 'splash') {
    var pl = window.AYStore ? window.AYStore.active() : null;
    setTimeout(function () { location.replace(pl ? 'home.html' : 'index.html'); }, 1500);
    return;
  }

  /* ---------- lock ---------- */
  /* The PIN is stored as a salted hash on the device. Three ways in: plain
     entry (?next=), setting a code (?set=1, and ?change=1 when one already
     exists), and turning the lock off (?off=1). Setting and turning off both
     go through the current code first, so the lock cannot be removed by
     whoever is holding the phone. */
  function lockGet() { try { return JSON.parse(localStorage.getItem('aytv.lock.v1') || 'null'); } catch (e) { return null; } }
  function lockPut(o) { try { localStorage.setItem('aytv.lock.v1', JSON.stringify(o)); } catch (e) {} }
  function hashPin(code, salt) {
    var str = String(salt) + '|' + String(code), h = 0x811c9dc5, i, j;
    for (j = 0; j < 4000; j++) {
      for (i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
      str = String(h);
    }
    return String(h);
  }
  function qv(name) {
    var m = String(location.search).match(new RegExp('[?&]' + name + '=([^&]*)'));
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }

  if (PAGE === 'lock') {
    var pin = '', step = '', first = '';
    var DOTS = $('#lk-dots'), MSG = $('#lk-msg'), TT = $('.lk-t');
    var wantSet = qv('set') === '1', wantOff = qv('off') === '1', change = qv('change') === '1';
    var kidsWant = qv('kids');
    var next = qv('next') || 'home.html';
    var L = lockGet(), have = !!(L && L.on && L.h);

    if (!have && !wantSet) { location.replace(next); return; }
    step = (wantSet || wantOff) ? (have ? 'verify' : 'new') : 'verify';

    function paint() {
      var h = '', i;
      for (i = 0; i < 4; i++) h += '<span class="lk-dot' + (i < pin.length ? ' is-on' : '') + '"></span>';
      DOTS.innerHTML = h;
      if (TT) TT.textContent = step === 'new'
        ? (first ? 'أعد الكود نفسه' : 'اختر كودًا من ٤ أرقام')
        : (wantSet || wantOff ? 'أدخل الكود الحالي' : 'أدخل كود الدخول');
    }
    function wrong() { MSG.textContent = 'الكود غير صحيح، حاول مرة أخرى'; pin = ''; paint(); }
    function unlock() { try { sessionStorage.setItem('aytv.lock.open', '1'); } catch (e) {} }
    function finish(code) {
      if (step === 'new') {
        if (!first) { first = code; pin = ''; MSG.textContent = 'أعد الكود نفسه'; paint(); return; }
        if (first !== code) { first = ''; pin = ''; MSG.textContent = 'الكودين مش زي بعض، ابدأ من جديد'; paint(); return; }
        var salt = String(Date.now()) + Math.random().toString(36).slice(2, 8);
        lockPut({ on: 1, salt: salt, h: hashPin(code, salt), ts: Date.now() });
        unlock();
        MSG.textContent = 'تم ضبط القفل';
        if (kidsWant === 'on' || qv('kidsprof') === 'on') {
          try {
            if (window.AYProfiles) window.AYProfiles.setKids(null, true);
            if (window.AYKids) window.AYKids.set(true);
          } catch (e) {}
          MSG.textContent = 'بروفايل الأطفال شغّال — الخروج محتاج الكود';
        }
        setTimeout(function () { location.replace(kidsWant === 'on' ? 'home.html' : (qv('next') || 'settings.html')); }, 500);
        return;
      }
      if (hashPin(code, (L && L.salt) || '') !== ((L && L.h) || 'x')) { wrong(); return; }
      if (wantOff) {
        lockPut({ on: 0 });
        try { sessionStorage.removeItem('aytv.lock.open'); } catch (e) {}
        MSG.textContent = 'اتقفل القفل';
        setTimeout(function () { location.replace('settings.html'); }, 400);
        return;
      }
      if (wantSet || change) { step = 'new'; first = ''; pin = ''; MSG.textContent = ''; paint(); return; }
      /* الكود صح: تبديل البروفايل أو فك بروفايل الأطفال */
      var profWant = qv('prof'), kidsProf = qv('kidsprof');
      if (profWant && window.AYProfiles) { window.AYProfiles.use(profWant); return; }
      if (kidsProf === 'off' && window.AYProfiles) {
        window.AYProfiles.setKids(null, false);
        if (window.AYKids) window.AYKids.off();
        MSG.textContent = 'بروفايل الأطفال اتقفل';
        setTimeout(function () { location.replace(next); }, 400);
        return;
      }
      /* الكود صح: وضع الأطفال بيتغير وبعدين بنروح للصفحة اللي طلبته */
      if (kidsWant && window.AYKids) {
        if (kidsWant === 'off') window.AYKids.off(); else window.AYKids.set(true);
        location.replace(kidsWant === 'off' ? next : 'home.html');
        return;
      }
      unlock();
      location.replace(next);
    }
    function tap(n) {
      if (pin.length >= 4) return;
      pin += String(n);
      paint();
      MSG.textContent = '';
      if (pin.length === 4) { var code = pin; setTimeout(function () { finish(code); }, 180); }
    }
    var keys = '', i;
    for (i = 1; i <= 9; i++) keys += '<button class="lk-key" type="button" data-k="' + i + '">' + arNum(i) + '</button>';
    keys += '<button class="lk-key lk-ghost" type="button" data-k="del">حذف</button>' +
      '<button class="lk-key" type="button" data-k="0">0</button>' +
      '<button class="lk-key lk-ghost" type="button" data-k="forgot">نسيت؟</button>';
    $('#lk-pad').innerHTML = keys;
    paint();
    on($('#lk-pad'), 'click', function (e) {
      var t = e.target;
      while (t && t !== this && !t.getAttribute('data-k')) t = t.parentNode;
      if (!t || t === this) return;
      var k = t.getAttribute('data-k');
      if (k === 'del') { pin = pin.slice(0, -1); paint(); return; }
      if (k === 'forgot') { MSG.textContent = 'مفيش استرجاع: امسح بيانات التطبيق من إعدادات الجهاز'; return; }
      tap(k);
    });
    return;
  }

  /* ---------- shared chrome for the rest ---------- */
  window.AYShell.init(PAGE);
  on($('#pg-back'), 'click', function () {
    if (history.length > 1) history.back(); else location.href = 'settings.html';
  });

  /* نص بيتكتب في الماركب وقت البناء: بيترجم فورًا لو الواجهة إنجليزي */
  function T(s) { return (window.__ayT ? window.__ayT(s) : s); }

  function rows(list) {
    var h = '', i;
    for (i = 0; i < list.length; i++) h += list[i];
    return '<div class="pg-rows">' + h + '</div>';
  }

  /* ---------- about ---------- */
  /* ---------- التراخيص: كل مكوّن خارجي، رخصته، والملف اللي فيه ---------- */
  /* ---------- معرض التوافق: بصمة SHA-256 لكل ملف، من compat.json ---------- */
  if (PAGE === 'compat') {
    var TT = function (x) { return window.__ayT ? window.__ayT(x) : x; };
    var body = $('#pg-body');
    body.innerHTML = '<div class="ab-blk"><h3 class="ab-h">' + TT('بصمات الملفات') + '</h3>' +
      '<p class="pg-foot" id="cmp-meta">' + TT('بنقرا بصمات النسخة…') + '</p><div id="cmp-list"></div></div>';
    (function () {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', 'compat.json?t=' + Date.now(), true);
      xhr.onload = function () {
        var j = null;
        try { j = JSON.parse(xhr.responseText); } catch (e) { j = null; }
        var meta = document.getElementById('cmp-meta');
        if (!j || !j.files || !j.files.length) {
          if (meta) meta.textContent = TT('مفيش ملف بصمات في النسخة دي.');
          return;
        }
        if (meta) meta.textContent = TT('النسخة') + ' ' + String(j.build) + ' · ' + String(j.count) + ' ' + TT('ملف · كل بصمة محسوبة من الملف نفسه');
        var h = '', i, f, short;
        for (i = 0; i < j.files.length; i++) {
          f = j.files[i];
          short = String(f.sha256).slice(0, 16);
          h += '<div class="pg-row"><span class="pg-txt"><span class="pg-t"><bdi dir="ltr">' + f.path + '</bdi></span>' +
            '<span class="pg-s"><bdi dir="ltr">' + short + '…</bdi> · ' + String(f.size) + ' B</span></span></div>';
        }
        document.getElementById('cmp-list').innerHTML = rows(h);
        if (window.AYApplyText) { try { window.AYApplyText(); } catch (e) {} }
      };
      xhr.onerror = function () {
        var meta = document.getElementById('cmp-meta');
        if (meta) meta.textContent = TT('مفيش ملف بصمات في النسخة دي.');
      };
      xhr.send();
    })();
  }

  if (PAGE === 'licenses') {
    var T = function (x) { return window.__ayT ? window.__ayT(x) : x; };
    var LIC = [
      ['hls.js', 'Apache-2.0', 'تشغيل بث HLS (m3u8) في المتصفح', 'src/vendor/hls.min.js', 'https://github.com/video-dev/hls.js'],
      ['mpegts.js', 'Apache-2.0', 'تشغيل بث MPEG-TS المباشر', 'src/vendor/mpegts.min.js', 'https://github.com/xqq/mpegts.js'],
      ['IBM Plex Sans Arabic', 'OFL-1.1', 'خط الواجهة العربية', 'src/fonts/*.woff2', 'https://github.com/IBM/plex'],
      ['Amiri Quran', 'OFL-1.1', 'خط نص القرآن', 'src/fonts/*.woff2', 'https://github.com/alif-type/amiri'],
      ['نص القرآن (Tanzil)', 'Tanzil', 'نص المصحف المستخدم في شاشة القرآن', 'LICENSE-Tanzil.txt', 'https://tanzil.net']
    ];
    var rowsHtml = '', i;
    for (i = 0; i < LIC.length; i++) {
      rowsHtml += '<div class="pg-row"><span class="pg-ic">' + ic('<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/>') + '</span>' +
        '<span class="pg-txt"><span class="pg-t">' + LIC[i][0] + ' · <bdi dir="ltr">' + LIC[i][1] + '</bdi></span>' +
        '<span class="pg-s">' + T(LIC[i][2]) + ' · <bdi dir="ltr">' + LIC[i][3] + '</bdi></span></span></div>';
    }
    $('#pg-body').innerHTML =
      '<div class="ab-blk"><h3 class="ab-h">' + T('مكتبات مضمَّنة في التطبيق') + '</h3>' + rows(rowsHtml) + '</div>' +
      '<div class="ab-blk"><h3 class="ab-h">' + T('المشغّل على التلفاز') + '</h3>' +
      '<p class="pg-foot">' + T('المشغّل المدمج على التلفاز بيستخدم FFmpeg كملف منفصل تحت رخصة LGPL-2.1 أو أحدث. إحنا مانربطوش جوه كود التطبيق، وبنوفّر نسخة المعدّل من مصدره على الطلب من نفس قناة التواصل في «عن التطبيق».') + '</p></div>' +
      '<div class="ab-blk"><h3 class="ab-h">' + T('ملفات الترخيص في الحزمة') + '</h3>' +
      '<p class="pg-foot"><bdi dir="ltr">LICENSE-IBMPlexSansArabic-OFL.txt · LICENSE-AmiriQuran-OFL.txt · LICENSE-Tanzil.txt · THIRD-PARTY-NOTICES.md</bdi></p></div>' +
      '<p class="pg-foot">' + T('مفيش أي كود من مشاريع GPL-3.0 أو غير تجارية في التطبيق. سجل كل مكوّن وفكرة في THIRD-PARTY-NOTICES.md.') + '</p>';
  }

  if (PAGE === 'about') {
    $('#pg-body').innerHTML =
      '<div class="pg-hero"><span class="pg-logo"><svg class="logo-svg" viewBox="0 0 512 512" aria-hidden="true"><g transform="translate(0.00,67.50) scale(1.00000)"><g transform="translate(0.00,-81.00)"><g transform="translate(-21.390,-181.599) scale(0.516023)" fill="currentColor" stroke="currentColor" stroke-width="0.0" stroke-linejoin="round"><g transform="translate(120.000,850.500)"><path d="M 77.09375 0 C 74.894531 0 72.992188 -0.796875 71.390625 -2.390625 C 69.796875 -3.992188 69 -5.894531 69 -8.09375 L 69 -67.203125 L 1.5 -200.703125 C 1.300781 -201.097656 1.148438 -201.546875 1.046875 -202.046875 C 0.953125 -202.546875 0.90625 -203 0.90625 -203.40625 C 0.90625 -205.195312 1.550781 -206.742188 2.84375 -208.046875 C 4.144531 -209.347656 5.695312 -210 7.5 -210 L 63.90625 -210 C 67.90625 -210 70.90625 -209 72.90625 -207 C 74.90625 -205 76.101562 -203.5 76.5 -202.5 L 106.5 -142.203125 L 136.5 -202.5 C 136.894531 -203.5 138.09375 -205 140.09375 -207 C 142.09375 -209 145.09375 -210 149.09375 -210 L 205.5 -210 C 207.300781 -210 208.847656 -209.347656 210.140625 -208.046875 C 211.441406 -206.742188 212.09375 -205.195312 212.09375 -203.40625 C 212.09375 -203 212.039062 -202.546875 211.9375 -202.046875 C 211.84375 -201.546875 211.695312 -201.097656 211.5 -200.703125 L 144 -67.203125 L 144 -8.09375 C 144 -5.894531 143.195312 -3.992188 141.59375 -2.390625 C 140 -0.796875 138.101562 0 135.90625 0 Z M 77.09375 0 "/></g><g transform="translate(303.000,850.500)"><path d="M 63.296875 3 C 51.898438 3 41.800781 0.898438 33 -3.296875 C 24.195312 -7.492188 17.34375 -13.191406 12.4375 -20.390625 C 7.539062 -27.597656 5.09375 -35.703125 5.09375 -44.703125 C 5.09375 -59.296875 11.039062 -70.742188 22.9375 -79.046875 C 34.84375 -87.347656 50.796875 -93.195312 70.796875 -96.59375 L 102.59375 -101.703125 L 102.59375 -102 C 102.59375 -107.195312 102.144531 -110.992188 101.25 -113.390625 C 100.351562 -115.796875 97.800781 -117 93.59375 -117 C 90.800781 -117 88.550781 -116.445312 86.84375 -115.34375 C 85.144531 -114.25 83.296875 -112.703125 81.296875 -110.703125 C 79.097656 -108.503906 76.300781 -107.40625 72.90625 -107.40625 L 21.90625 -107.40625 C 19.90625 -107.40625 18.253906 -108.003906 16.953125 -109.203125 C 15.648438 -110.398438 15.097656 -112 15.296875 -114 C 15.492188 -117.800781 17.09375 -122.25 20.09375 -127.34375 C 23.09375 -132.445312 27.742188 -137.398438 34.046875 -142.203125 C 40.347656 -147.003906 48.445312 -151.003906 58.34375 -154.203125 C 68.25 -157.398438 80.203125 -159 94.203125 -159 C 107.796875 -159 119.644531 -157.546875 129.75 -154.640625 C 139.851562 -151.742188 148.203125 -147.546875 154.796875 -142.046875 C 161.398438 -136.546875 166.347656 -129.742188 169.640625 -121.640625 C 172.941406 -113.546875 174.59375 -104.398438 174.59375 -94.203125 L 174.59375 -8.09375 C 174.59375 -5.894531 173.789062 -3.992188 172.1875 -2.390625 C 170.59375 -0.796875 168.695312 0 166.5 0 L 114 0 C 111.800781 0 109.898438 -0.796875 108.296875 -2.390625 C 106.703125 -3.992188 105.90625 -5.894531 105.90625 -8.09375 L 105.90625 -16.5 C 103.101562 -12.5 99.550781 -9.046875 95.25 -6.140625 C 90.945312 -3.242188 86.09375 -1 80.6875 0.59375 C 75.289062 2.195312 69.492188 3 63.296875 3 Z M 84 -41.40625 C 88 -41.40625 91.445312 -42.203125 94.34375 -43.796875 C 97.25 -45.398438 99.5 -47.953125 101.09375 -51.453125 C 102.695312 -54.953125 103.5 -59.300781 103.5 -64.5 L 103.5 -64.796875 L 85.796875 -60.90625 C 80.597656 -59.695312 77.097656 -58.09375 75.296875 -56.09375 C 73.492188 -54.09375 72.59375 -51.992188 72.59375 -49.796875 C 72.59375 -48.398438 73.039062 -47.050781 73.9375 -45.75 C 74.84375 -44.445312 76.144531 -43.394531 77.84375 -42.59375 C 79.550781 -41.800781 81.601562 -41.40625 84 -41.40625 Z M 84 -41.40625 "/></g><g transform="translate(490.000,850.500)"><path d="M 86.703125 3 C 72.296875 3 60.039062 1.550781 49.9375 -1.34375 C 39.84375 -4.25 31.644531 -7.953125 25.34375 -12.453125 C 19.050781 -16.953125 14.40625 -21.648438 11.40625 -26.546875 C 8.40625 -31.453125 6.800781 -35.90625 6.59375 -39.90625 C 6.394531 -42.101562 7.046875 -44 8.546875 -45.59375 C 10.046875 -47.195312 11.796875 -48 13.796875 -48 L 66 -48 C 66.195312 -48 66.394531 -48 66.59375 -48 C 66.800781 -48 67.003906 -48 67.203125 -48 C 69.796875 -47.800781 72.144531 -46.953125 74.25 -45.453125 C 76.351562 -43.953125 78.550781 -42.5 80.84375 -41.09375 C 83.144531 -39.695312 85.796875 -39 88.796875 -39 C 90.398438 -39 91.953125 -39.398438 93.453125 -40.203125 C 94.953125 -41.003906 95.703125 -42.101562 95.703125 -43.5 C 95.703125 -45.300781 95.148438 -46.898438 94.046875 -48.296875 C 92.953125 -49.703125 90.253906 -51.15625 85.953125 -52.65625 C 81.648438 -54.15625 74.5 -55.800781 64.5 -57.59375 C 55.300781 -59.394531 46.5 -62.195312 38.09375 -66 C 29.695312 -69.800781 22.847656 -75.097656 17.546875 -81.890625 C 12.242188 -88.691406 9.59375 -97.296875 9.59375 -107.703125 C 9.59375 -116.296875 12.492188 -124.492188 18.296875 -132.296875 C 24.097656 -140.097656 32.648438 -146.5 43.953125 -151.5 C 55.253906 -156.5 69.101562 -159 85.5 -159 C 97.894531 -159 108.894531 -157.597656 118.5 -154.796875 C 128.101562 -151.992188 136.253906 -148.394531 142.953125 -144 C 149.648438 -139.601562 154.796875 -134.90625 158.390625 -129.90625 C 161.992188 -124.90625 163.894531 -120.300781 164.09375 -116.09375 C 164.300781 -113.894531 163.703125 -111.992188 162.296875 -110.390625 C 160.898438 -108.796875 159.300781 -108 157.5 -108 L 110.09375 -108 C 109.695312 -108 109.195312 -108 108.59375 -108 C 108 -108 107.5 -108 107.09375 -108 C 104.300781 -108 101.800781 -108.75 99.59375 -110.25 C 97.394531 -111.75 95.195312 -113.25 93 -114.75 C 90.800781 -116.25 88.203125 -117 85.203125 -117 C 83.796875 -117 82.441406 -116.546875 81.140625 -115.640625 C 79.847656 -114.742188 79.203125 -113.597656 79.203125 -112.203125 C 79.203125 -110.597656 79.800781 -109.046875 81 -107.546875 C 82.195312 -106.046875 85.09375 -104.644531 89.6875 -103.34375 C 94.289062 -102.050781 101.796875 -100.601562 112.203125 -99 C 126.597656 -97 138.09375 -93.296875 146.6875 -87.890625 C 155.289062 -82.492188 161.441406 -76.296875 165.140625 -69.296875 C 168.847656 -62.296875 170.703125 -55.394531 170.703125 -48.59375 C 170.703125 -38 167.453125 -28.800781 160.953125 -21 C 154.453125 -13.195312 144.953125 -7.242188 132.453125 -3.140625 C 119.953125 0.953125 104.703125 3 86.703125 3 Z M 86.703125 3 "/></g><g transform="translate(667.000,850.500)"><path d="M 21.59375 0 C 19.394531 0 17.492188 -0.796875 15.890625 -2.390625 C 14.296875 -3.992188 13.5 -5.894531 13.5 -8.09375 L 13.5 -147.90625 C 13.5 -150.101562 14.296875 -152 15.890625 -153.59375 C 17.492188 -155.195312 19.394531 -156 21.59375 -156 L 75.296875 -156 C 77.492188 -156 79.394531 -155.195312 81 -153.59375 C 82.601562 -152 83.40625 -150.101562 83.40625 -147.90625 L 83.40625 -8.09375 C 83.40625 -5.894531 82.601562 -3.992188 81 -2.390625 C 79.394531 -0.796875 77.492188 0 75.296875 0 Z M 23.09375 -172.5 C 20.894531 -172.5 18.992188 -173.296875 17.390625 -174.890625 C 15.796875 -176.492188 15 -178.394531 15 -180.59375 L 15 -216.90625 C 15 -219.101562 15.796875 -221 17.390625 -222.59375 C 18.992188 -224.195312 20.894531 -225 23.09375 -225 L 73.796875 -225 C 75.992188 -225 77.894531 -224.195312 79.5 -222.59375 C 81.101562 -221 81.90625 -219.101562 81.90625 -216.90625 L 81.90625 -180.59375 C 81.90625 -178.394531 81.101562 -176.492188 79.5 -174.890625 C 77.894531 -173.296875 75.992188 -172.5 73.796875 -172.5 Z M 23.09375 -172.5 "/></g><g transform="translate(764.000,850.500)"><path d="M 21.59375 0 C 19.394531 0 17.492188 -0.796875 15.890625 -2.390625 C 14.296875 -3.992188 13.5 -5.894531 13.5 -8.09375 L 13.5 -147.90625 C 13.5 -150.101562 14.296875 -152 15.890625 -153.59375 C 17.492188 -155.195312 19.394531 -156 21.59375 -156 L 74.09375 -156 C 76.300781 -156 78.203125 -155.195312 79.796875 -153.59375 C 81.398438 -152 82.203125 -150.101562 82.203125 -147.90625 L 82.203125 -138 C 87.203125 -143.800781 94.097656 -148.75 102.890625 -152.84375 C 111.691406 -156.945312 121.394531 -159 132 -159 C 142.195312 -159 151.695312 -156.597656 160.5 -151.796875 C 169.300781 -146.992188 176.453125 -139.59375 181.953125 -129.59375 C 187.453125 -119.59375 190.203125 -106.695312 190.203125 -90.90625 L 190.203125 -8.09375 C 190.203125 -5.894531 189.398438 -3.992188 187.796875 -2.390625 C 186.203125 -0.796875 184.300781 0 182.09375 0 L 124.796875 0 C 122.597656 0 120.695312 -0.796875 119.09375 -2.390625 C 117.5 -3.992188 116.703125 -5.894531 116.703125 -8.09375 L 116.703125 -88.796875 C 116.703125 -94.203125 115.398438 -98.300781 112.796875 -101.09375 C 110.203125 -103.894531 106.503906 -105.296875 101.703125 -105.296875 C 96.898438 -105.296875 93.195312 -103.894531 90.59375 -101.09375 C 88 -98.300781 86.703125 -94.203125 86.703125 -88.796875 L 86.703125 -8.09375 C 86.703125 -5.894531 85.898438 -3.992188 84.296875 -2.390625 C 82.703125 -0.796875 80.800781 0 78.59375 0 Z M 21.59375 0 "/></g></g></g><g transform="translate(256,270.48) scale(1.19176) translate(-264.50,-173.00)"><g transform="translate(256,160)"><path d="M -108 0 Q 0 70 108 0" fill="none" stroke="currentColor" stroke-width="34" stroke-linecap="round"/><path d="M 141.2 -21.5 L 124.9 26.0 L 91.1 -26.0 Z" fill="currentColor"/></g></g></g></svg></span>' +
      '<span class="pg-hero-t">Yasin Player</span><span class="pg-hero-ar">ياسين بلاير</span><span class="pg-hero-s">نسخة ٣.٩.٧١ · بناء ١٥٤٢ · بلا إعلانات</span></div>' +
      rows([
        '<div class="pg-row"><span class="pg-ic">' + ic('<path d="M12 3v18M8 21h8M9 10a3 3 0 0 1 6 0v11"/>') + '</span>' +
        '<span class="pg-txt"><span class="pg-t">المالك والمطوّر</span><span class="pg-s">أحمد ياسين</span></span></div>',
        '<button class="pg-row" type="button" data-go="wa"><span class="pg-ic">' + ic('<path d="M4 20l1.4-4A8 8 0 1 1 9 19.3z"/>') + '</span>' +
        '<span class="pg-txt"><span class="pg-t">تواصل واتساب</span><span class="pg-s pg-ltr" dir="ltr">+20 106 734 5171</span></span>' + ARROW + '</button>',
        '<button class="pg-row" type="button" data-go="tel"><span class="pg-ic">' + ic('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>') + '</span>' +
        '<span class="pg-txt"><span class="pg-t">اتصال</span><span class="pg-s pg-ltr" dir="ltr">+20 106 734 5171</span></span>' + ARROW + '</button>',
        '<button class="pg-row" type="button" data-go="update"><span class="pg-ic">' + ic('<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>') + '</span>' +
        '<span class="pg-txt"><span class="pg-t">تحديث التطبيق</span><span class="pg-s">آخر نسخة ٣.٩.٧١ · بناء ١٥٤٢</span></span>' + ARROW + '</button>',
        '<a class="pg-row" href="compat.html"><span class="pg-ic">' + ic('<path d="M4 7h16M4 12h10M4 17h7"/><path d="M17 14l3 3-3 3"/>') + '</span>' +
        '<span class="pg-txt"><span class="pg-t">توافق النسخة</span><span class="pg-s">بصمة SHA-256 لكل ملف في الحزمة</span></span>' + ARROW + '</a>',
        '<a class="pg-row" href="licenses.html"><span class="pg-ic">' + ic('<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/>') + '</span>' +
        '<span class="pg-txt"><span class="pg-t">التراخيص</span><span class="pg-s">تراخيص المكتبات والمشغّل المدمج</span></span>' + ARROW + '</a>',
        '<button class="pg-row" type="button" data-go="exitlog"><span class="pg-ic">' + ic('<path d="M4 6h16M4 12h10M4 18h7"/>') + '</span>' +
        '<span class="pg-txt"><span class="pg-t">سجل الإغلاق</span><span class="pg-s">سجل بوقت كل فتح وقفل للتطبيق — للمساعدة لو بيتقفل لوحده</span></span>' + ARROW + '</button>'
      ]) +
      '<div class="ab-blk"><h3 class="ab-h">حول التشغيل النشطة</h3><div id="ab-live"></div></div>' +
      '<div class="ab-blk"><h3 class="ab-h">بيانات الواجهة</h3><div id="ab-iface"></div></div>' +
      '<p class="pg-foot">بيانات القنوات والأفلام من اشتراك Xtream الخاص بك، والتطبيق لا يبيع أي بيانات لأي جهة على الإنترنت.</p>';

    /* الرقم بيتقري من version.json وقت الفتح — نفس الملف اللي شريط التحديث
       بيقراه — عشان «عن التطبيق» ما يعلنش رقم أقدم من اللي على السيرفر */
    try {
      fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
        var w = j && j.platforms && j.platforms.web;
        if (!w || !w.version) return;
        var vn = String(w.version), vc = (w.build != null ? String(w.build) : (w.code != null ? String(w.code) : ''));
        /* رقم واحد للعميل: رقم البناء اللي النسخة اللي في إيده مبنية منه
           (نفس الرقم اللي في الفوتر و build.json). رقم النسخة 3.9.x نص
           إصداري تقني، فمش بيتعرض على الشاشة */
        var one = String(window.AY_BUILD || vc || vn);
        var hs = document.querySelector('.pg-hero-s');
        if (hs) hs.textContent = 'بناء ' + arNum(one) + ' · بلا إعلانات';
        var ps = document.querySelectorAll('.pg-row .pg-s'), i2;
        for (i2 = 0; i2 < ps.length; i2++) {
          if (ps[i2].textContent.indexOf('آخر نسخة') === 0) ps[i2].textContent = 'آخر نسخة مثبّتة · بناء ' + arNum(one);
        }
        if (window.AYApplyText) { try { window.AYApplyText(); } catch (e2) {} }
      }).catch(function () {});
    } catch (e3) {}


    /* بند ٩٠: الأرقام من بيانات التطبيق نفسه. اللي مش مقاس بيتقاس دلوقتي من
       البانل (نفس نداءات الرئيسية)، ولو النداء فشل الرقم بيتشال من صف
       الإجمالي بدل ما يتحط «—» جنب أرقام حقيقية. الكروت التفصيلية بتفضل «—». */
    (function () {
      var box = document.getElementById('ab-live');
      if (!box) return;
      var nf = function (v) { return (v === undefined || v === null || v === '') ? '—' : arNum(Number(v)); };
      function paint() {
        var items = [], cnt = {}, by = {}, act = null;
        try { items = (window.AYStore && window.AYStore.list()) || []; } catch (e) { items = []; }
        try { act = window.AYStore && window.AYStore.active(); } catch (e2) { act = null; }
        try { cnt = JSON.parse(localStorage.getItem('aytv.counts.v1') || '{}') || {}; } catch (e3) { cnt = {}; }
        by = cnt.byId || {};
        var sumL = 0, sumV = 0, sumS = 0, hasL = 0, hasV = 0, hasS = 0, cards = '', i;
        for (i = 0; i < items.length; i++) {
          var it = items[i], c = by[it.id];
          if (!c && act && act.id === it.id) c = { live: cnt.live, vod: cnt.vod, series: cnt.series, at: cnt.at };
          var has = !!(c && (c.live || c.vod || c.series));
          if (!has) continue; /* قايمة فاضية = مفيش كارت */
          if (c.live !== undefined && c.live !== null && c.live !== '') { hasL = 1; sumL += Number(c.live) || 0; }
          if (c.vod !== undefined && c.vod !== null && c.vod !== '') { hasV = 1; sumV += Number(c.vod) || 0; }
          if (c.series !== undefined && c.series !== null && c.series !== '') { hasS = 1; sumS += Number(c.series) || 0; }
          cards += '<div class="ab-card"><div class="ab-card-t">' + (it.name || '—') + '</div>' +
            '<div class="ab-card-n"><span><b>' + nf(c.live) + '</b>' + plural(c.live, 'قناة', 'قناتان', 'قنوات', 'قناة') + '</span>' +
            '<span><b>' + nf(c.vod) + '</b>' + plural(c.vod, 'فيلم', 'فيلمان', 'أفلام', 'فيلم') + '</span>' +
            '<span><b>' + nf(c.series) + '</b>' + plural(c.series, 'مسلسل', 'مسلسلان', 'مسلسلات', 'مسلسل') + '</span></div>' +
            '<div class="ab-card-u">آخر تحديث ' + (c.at ? ((window.AYShell && window.AYShell.clock12) ? window.AYShell.clock12(new Date(c.at)) : new Date(c.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })) : '—') + '</div></div>';
        }
        var favN = 0;
        try { favN = Object.keys(JSON.parse(localStorage.getItem('aytv.fav.ch.v1') || '{}') || {}).length; } catch (e4) { favN = 0; }
        /* صف الإجمالي: الأرقام المقاسة بس */
        var tot = '<div class="ab-tot">' +
          (hasL ? '<div><b>' + arNum(sumL) + '</b><span>' + plural(sumL, 'قناة', 'قناتان', 'قنوات', 'قناة') + '</span></div>' : '') +
          (hasV ? '<div><b>' + arNum(sumV) + '</b><span>' + plural(sumV, 'فيلم', 'فيلمان', 'أفلام', 'فيلم') + '</span></div>' : '') +
          (hasS ? '<div><b>' + arNum(sumS) + '</b><span>' + plural(sumS, 'مسلسل', 'مسلسلان', 'مسلسلات', 'مسلسل') + '</span></div>' : '') +
          '<div><b>' + arNum(favN) + '</b><span>المفضلة</span></div></div>';
        box.innerHTML = tot + (cards || '<p class="ab-empty">لسه مفيش أرقام مقاسة — افتح الرئيسية مرة وهتتقاس.</p>');
      }
      paint();
      /* اللي مش مقاس للقائمة النشطة بيتقاس من البانل دلوقتي (نفس نداءات الرئيسية) */
      var act2 = null;
      try { act2 = window.AYStore && window.AYStore.active(); } catch (e5) { act2 = null; }
      if (!act2 || !window.AYData) return;
      var cnt2 = {};
      try { cnt2 = JSON.parse(localStorage.getItem('aytv.counts.v1') || '{}') || {}; } catch (e6) { cnt2 = {}; }
      var b2 = (cnt2.byId || {})[act2.id] || {};
      var needL = !(b2.live || cnt2.live), needV = !(b2.vod || cnt2.vod), needS = !(b2.series || cnt2.series);
      var done = 0, total = (needL ? 1 : 0) + (needV ? 1 : 0) + (needS ? 1 : 0);
      if (!total) return;
      var tick = function () { done++; if (done >= total) { try { window.AYApplyText && window.AYApplyText(); } catch (e7) {} paint(); } };
      if (needL) { try { window.AYData.live(act2, function (e, l) { if (!e && l) { try { window.AYShell.saveCounts(l.length, 0, 0); } catch (e8) {} } tick(); }); } catch (e9) { tick(); } }
      if (needV) { try { window.AYData.vod(act2, function (e, l) { if (!e && l) { try { window.AYShell.saveCounts(0, l.length, 0); } catch (e8) {} } tick(); }); } catch (e9) { tick(); } }
      if (needS) { try { window.AYData.series(act2, function (e, l) { if (!e && l) { try { window.AYShell.saveCounts(0, 0, l.length); } catch (e8) {} } tick(); }); } catch (e9) { tick(); } }
    })();

    /* بند ٩١: بيانات الواجهة من server_info — وأي حاجة ناقصة «—» */
    (function () {
      var box = document.getElementById('ab-iface');
      if (!box) return;
      var apl = null;
      try { apl = window.AYStore && window.AYStore.active(); } catch (e) { apl = null; }
      var nz = function (v) { return (v === undefined || v === null || String(v).trim() === '') ? '—' : String(v); };
      var paint = function (si) {
        si = si || {};
        var rowsx = [
          ['البروتوكول', nz(si.server_protocol)],
          ['HTTP', nz(si.port)],
          ['HTTPS', nz(si.https_port)],
          ['RTMP', nz(si.rtmp_port)],
          ['المنطقة الزمنية', nz(si.timezone)],
          ['العنوان', nz(si.url)]
        ], h = '', i;
        for (i = 0; i < rowsx.length; i++) {
          h += '<div class="ac-prow"><span>' + T(rowsx[i][0]) + '</span><b class="pg-ltr" dir="ltr">' + rowsx[i][1] + '</b></div>';
        }
        box.innerHTML = '<div class="ac-prov">' + h + '</div>';
      };
      if (!apl || !window.AYData) { paint(null); return; }
      paint(null);
      try {
        window.AYData.api(apl, '', function (e, j) { paint((j && j.server_info) || null); });
      } catch (e5) { paint(null); }
    })();


    /* the two contact buttons really open WhatsApp and the dialer */
    on($('#pg-body'), 'click', function (e) {
      var t = e.target, row = t.closest ? t.closest('[data-go]') : null;
      if (!row) return;
      var k = row.getAttribute('data-go');
      if (k === 'wa') { e.stopPropagation(); location.href = 'https://wa.me/201067345171'; }
      else if (k === 'tel') { e.stopPropagation(); location.href = 'tel:+201067345171'; }
      else if (k === 'update') { e.stopPropagation(); window.AYShell.toast('أنت على آخر نسخة'); }
      else if (k === 'exitlog') { e.stopPropagation(); showExitLog(); }
    });
  }

  /* ---------- the people in the house ----------
     Bound here, not inside one screen's block: the row is drawn on the account
     screen and the handler has to exist there. */
  /* الأرقام العربية: «43 أفلام» غلط — من ١١ وفوق المفرد («43 فيلم»)، ومن ٣ لـ١٠
     الجمع، والاتنين «فيلمان». العدد نفسه بيتكتب في <b> جنبه، فاللي هنا الكلمة بس. */
  function plural(n, one, two, few, many) {
    n = Math.abs(Number(n) || 0);
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return few;
    return many;
  }

  function addProfile() {
    var inp = document.getElementById('pg-prof-name');
    var nm = inp ? String(inp.value || profForm.name || '').trim() : '';
    if (!nm || !window.AYProfiles) return;
    var p = window.AYProfiles.add(nm);
    if (!p) return;
    window.AYProfiles.use(p.id);
  }
  on(document, 'input', function (e) {
    if (e.target && e.target.id === 'pg-prof-name') profForm.name = String(e.target.value || '');
  });
  on(document, 'click', function (e) {
    var t = e.target;
    if (t && t.id === 'pg-prof-save') { addProfile(); return; }
    var add = t && t.closest ? t.closest('[data-prof-add]') : null;
    if (add) {
      profForm.open = !profForm.open;
      var box = document.getElementById('pg-prof-form');
      if (box) {
        box.hidden = !profForm.open;
        var inp = box.querySelector('input');
        if (inp && profForm.open) inp.focus();
      }
      return;
    }
    var pick = t && t.closest ? t.closest('[data-prof]') : null;
    if (pick && window.AYProfiles) {
      var target = pick.getAttribute('data-prof');
      var cur = window.AYProfiles.active();
      /* الخروج من بروفايل الأطفال بيعدّي على شاشة الكود */
      var lk = lockGet();
      if (cur && cur.kids && target !== cur.id) {
        if (lk && lk.on && lk.h) location.href = 'lock.html?prof=' + encodeURIComponent(target) + '&next=people.html';
        else if (window.AYShell && window.AYShell.toast) window.AYShell.toast('اقفل بروفايل الأطفال بكود الأول');
        return;
      }
      window.AYProfiles.use(target);
    }
  });
  /* أزرار «حسابي»: النسخ هو الفعل — مفيش رقم مزوّد بنخترعه، ومفيش كلمة سر
     بتتنسخ. الرسالة جاهزة للبعث. */
  function copyOut(t, okMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(function () {
          if (window.AYShell && window.AYShell.toast) window.AYShell.toast(okMsg);
        }, function () { if (window.AYShell && window.AYShell.toast) window.AYShell.toast('مش قادر أنسخ'); });
        return;
      }
    } catch (e) {}
    try {
      var ta = document.createElement('textarea');
      ta.value = t; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      if (window.AYShell && window.AYShell.toast) window.AYShell.toast(okMsg);
    } catch (e2) { if (window.AYShell && window.AYShell.toast) window.AYShell.toast('مش قادر أنسخ'); }
  }
  on(document, 'click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.ac-act') : null;
    if (!b) return;
    var kind = b.getAttribute('data-ac');
    var pl = window.AYStore && window.AYStore.active ? window.AYStore.active() : null;
    var nm = (pl && (pl.name || pl.host)) ? String(pl.name || pl.host) : 'قائمتي';
    var us = (pl && pl.user) ? String(pl.user) : '';
    if (kind === 'copy') { copyOut('القائمة: ' + nm + '\nالمستخدم: ' + (us || '—'), 'اتنسخت بيانات الحساب'); return; }
    if (kind === 'renew') { copyOut('السلام عليكم، عايز أجدّد اشتراك قائمة «' + nm + '» — المستخدم: ' + (us || '—') + '. ممكن تفاصيل التجديد؟', 'اتنسخت رسالة التجديد'); return; }
    if (kind === 'vendor') { copyOut('السلام عليكم، عندي مشكلة في قائمة «' + nm + '» — المستخدم: ' + (us || '—') + '. ممكن تساعدني؟', 'اتنسخت الرسالة'); return; }
  });

  /* بروفايل أطفال: تفعيل بكود، والخروج منه بالكود */
  on(document, 'click', function (e) {
    var row = e.target && e.target.closest ? e.target.closest('#pg-kids-row') : null;
    if (!row || !window.AYProfiles || !window.AYPin) return;
    var act2 = window.AYProfiles.active();
    if (!act2) return;
    var lk2 = lockGet(), hasCode = !!(lk2 && lk2.on && lk2.h);
    if (act2.kids) {
      /* الفك محتاج الكود: نفس شاشة القفل */
      location.href = 'lock.html?kidsprof=off&next=people.html';
      return;
    }
    if (!hasCode) { location.href = 'lock.html?set=1&kidsprof=on&next=people.html'; return; }
    window.AYProfiles.setKids(act2.id, true);
    if (window.AYKids) window.AYKids.set(true);
    if (window.AYShell && window.AYShell.toast) window.AYShell.toast('بروفايل الأطفال شغّال — الخروج محتاج الكود');
    setTimeout(function () { location.reload(); }, 500);
  });

  on(document, 'keydown', function (e) {
    if (e.target && e.target.id === 'pg-prof-name' && (e.key === 'Enter' || e.keyCode === 13)) {
      e.preventDefault();
      addProfile();
    }
  });

  /* the exit record, on the screen and copyable: a log nobody can read is not
     a log. The text is already stripped of the server, the user and the pass. */
  function showExitLog() {
    var box = document.getElementById('exit-log');
    if (box) { box.parentNode.removeChild(box); return; }
    var api = window.AYExit;
    var txt = api ? api.text() : 'مفيش سجل.';
    box = document.createElement('div');
    box.id = 'exit-log';
    box.className = 'exit-log';
    box.innerHTML = '<p class="exit-log-t">آخر المرات اللي قفل فيها</p>' +
      '<pre class="exit-log-pre">' + txt.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre>' +
      '<div class="exit-log-btns">' +
        '<button class="pg-row exit-copy" type="button"><span class="pg-txt"><span class="pg-t">نسخ السجل</span></span></button>' +
        '<button class="pg-row exit-clear" type="button"><span class="pg-txt"><span class="pg-t">مسح السجل</span></span></button>' +
      '</div>';
    var body = document.getElementById('pg-body');
    if (body) body.appendChild(box);
    var cp = box.querySelector('.exit-copy'), cl = box.querySelector('.exit-clear');
    if (cp) cp.onclick = function () {
      var t = api ? api.text() : '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(function () { window.AYShell.toast('اتنسخ السجل'); },
          function () { window.AYShell.toast('مش قادر أنسخ'); });
      } else { window.AYShell.toast('مش قادر أنسخ'); }
    };
    if (cl) cl.onclick = function () {
      if (api) api.clear();
      window.AYShell.toast('اتمسح السجل');
      showExitLog();
      showExitLog();
    };
  }

  /* ---------- account ---------- */
  if (PAGE === 'account') {
    var apl = window.AYStore ? window.AYStore.active() : null;
    /* a date he reads, not a date a machine reads: «١١ يناير ٢٠٢٧» */
    var AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    /* التاريخ اللي البانل بيبعته ساعات بيكون بايظ (1 يناير 1). بنعتبره غير
       محدد، والحالة تبقى مجهولة — مش «منتهي». */
    function expValid(sec) {
      var n = Number(sec);
      if (!n || isNaN(n) || n <= 0) return false;
      var y = new Date(n * 1000).getFullYear();
      return y >= 2000 && y <= 2100;
    }
    function arDate(sec) {
      var d = new Date(Number(sec) * 1000);
      return arNum(d.getDate()) + ' ' + AR_MONTHS[d.getMonth()] + ' ' + arNum(d.getFullYear());
    }
    function arClock(d) {
      var h = d.getHours(), m = d.getMinutes(), ap = h < 12 ? 'ص' : 'م';
      h = h % 12; if (h === 0) h = 12;
      return arNum(h) + ':' + arNum((m < 10 ? '0' : '') + m) + ' ' + ap;
    }
    /* a count that has not arrived yet is a dash, not a zero: an empty box
       reads as a broken screen, a dash reads as "still loading" */
    function nOr(v) { return (v === null || v === undefined || v === '' || isNaN(Number(v))) ? '٠' : arNum(Number(v)); }
    function paintAccount(ui, si, counts, loading) {
      var name = 'أحمد ياسين';
      var st = (ui && ui.status) || '';
      var exp = (ui && expValid(ui.exp_date)) ? Number(ui.exp_date) : 0;
      var expGiven = !!(ui && ui.exp_date !== undefined && ui.exp_date !== null && ui.exp_date !== '');
      /* نهاية قبل البداية = تاريخ بايظ زي أي تاريخ مش منطقي */
      if (exp && ui && expValid(ui.created_at) && exp < Number(ui.created_at)) exp = 0;
      var expBad = expGiven && !exp;
      var days = exp ? Math.max(0, Math.ceil((exp * 1000 - Date.now()) / 86400000)) : 0;
      /* «منتهي» كلمة من السيرفر مش استنتاج من تاريخ: لو الحالة Active والتاريخ
         عدّى بنقول الحقيقة الاتنين. ومفيش تاريخ صالح = مجهول، مش منتهي. */
      var stl = String(st || '').toLowerCase();
      var stGone = (stl === 'expired' || stl === 'disabled' || stl === 'banned');
      var live2 = stGone ? false : ((expBad || !exp) ? null : (exp * 1000 > Date.now() ? true : null));
      var h = '';
      /* the house has several people in it: the profile he is in, and the
         others one tap away */
      if (window.AYProfiles) {
        var plist = window.AYProfiles.list(), act = window.AYProfiles.active(), pi;
        h += '<div class="pg-profiles" id="pg-profiles">';
        for (pi = 0; pi < plist.length; pi++) {
          h += '<button class="pg-prof' + (plist[pi].id === act.id ? ' is-on' : '') + '" type="button" data-prof="' + plist[pi].id + '">' +
            '<span class="pg-prof-av">' + (plist[pi].mark || '•') + '</span>' +
            '<span class="pg-prof-n">' + plist[pi].name + '</span></button>';
        }
        h += '<button class="pg-prof add" type="button" data-prof-add="1"><span class="pg-prof-av">+</span><span class="pg-prof-n">إضافة</span></button>';
        h += '</div>';
        /* the account body is redrawn as the counts arrive, so the open form
           and the name typed into it are kept outside the markup */
        h += '<div class="pg-prof-form" id="pg-prof-form"' + (profForm.open ? '' : ' hidden') + '>' +
          '<input class="pg-prof-in" id="pg-prof-name" type="text" placeholder="اسم البروفايل" maxlength="14" value="' +
            String(profForm.name || '').replace(/"/g, '&quot;') + '">' +
          '<button class="pg-prof-save" type="button" id="pg-prof-save">حفظ</button></div>';
      }
      h += '<div class="pg-hero"><span class="ac-av">' + name.charAt(0) + '</span>' +
        '<span class="pg-hero-t">' + name + '</span>' +
        '<span class="pg-hero-s">' + (apl && apl.name ? apl.name : '') + '</span></div>';
      h += '<div class="ac-nums">' +
        '<div class="ac-num"><b>' + nOr(counts.live) + '</b><span>' + plural(counts.live, 'قناة', 'قناتان', 'قنوات', 'قناة') + '</span></div>' +
        '<div class="ac-num"><b>' + nOr(counts.vod) + '</b><span>' + plural(counts.vod, 'فيلم', 'فيلمان', 'أفلام', 'فيلم') + '</span></div>' +
        '<div class="ac-num"><b>' + nOr(counts.series) + '</b><span>' + plural(counts.series, 'مسلسل', 'مسلسلان', 'مسلسلات', 'مسلسل') + '</span></div></div>';
      h += rows([
        '<div class="pg-row"><span class="pg-ic">' + ic('<circle cx="12" cy="12" r="8"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>') + '</span>' +
        '<span class="pg-txt"><span class="pg-t">إعدادات الحساب</span><span class="pg-s">' +
        (!ui ? (loading ? 'جارٍ قراءة حالة الاشتراك…'
          : ((window.AYStore && window.AYStore.active() && window.AYStore.active().type === 'm3u')
            ? 'قائمة M3U — مفيش تاريخ اشتراك' : 'مش قادر أقرا حالة الاشتراك')) :
          live2 === null ? ((expBad || !exp) ? 'تاريخ الانتهاء غير محدد'
            : (stl === 'active' ? 'السيرفر بيقول مفعّل · التاريخ عدّى' : 'حالة الاشتراك مش معروفة')) :
          live2 ? 'الاشتراك مفعّل' + (exp ? ' · ينتهي بعد ' + arNum(days) + ' يوم' : '') :
          'انتهى الاشتراك' + (exp ? ' · انتهى في ' + arDate(exp) : '')) + '</span></span></div>',
        '<div class="pg-row"><span class="pg-ic">' + ic('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>') + '</span>' +
        '<span class="pg-txt"><span class="pg-t">آخر تحديث</span><span class="pg-s">' + arClock(new Date()) + '</span></span></div>',
        '<div class="pg-row" id="pg-kids-row" role="button" tabindex="0"><span class="pg-ic">' + ic('<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>') + '</span>' +
        '<span class="pg-txt"><span class="pg-t">بروفايل أطفال</span><span class="pg-s">' +
        ((act && act.kids) ? 'مقفول بكود — الخروج محتاج الكود' : 'اقفله بكود عشان العيال مايخرجوش منه') +
        '</span></span></div>'
      ]);
      var pr = [
        ['اسم المستخدم', ui && ui.username ? (String(ui.username).slice(0, 2) + '•••') : '—'],
        ['حالة الحساب', !ui ? '—' : (live2 === null ? 'مش معروفة' : (live2 ? 'مفعّل' : 'منتهي'))],
        ['تاريخ الانتهاء', exp ? arDate(exp) + ' · باقي ' + arNum(days) + ' يوم' : (expBad ? 'تاريخ غير محدد' : '—')],
        ['تاريخ الإنشاء', (ui && expValid(ui.created_at)) ? arDate(ui.created_at) : ((ui && ui.created_at) ? 'تاريخ غير محدد' : '—')],
        ['حساب تجريبي', ui && String(ui.is_trial) === '1' ? 'نعم' : 'لأ'],
        /* بند ٨٦: الاتصالات — من البانل نفسه، والرقم اللي مش موجود بيبقى شرطة
           مش صفر مخترع. «المتاحة» بتتحسب بس لما الاتنين موجودين فعلًا. */
        ['الاتصالات النشطة', (ui && ui.active_cons !== undefined && ui.active_cons !== null && ui.active_cons !== '') ? arNum(Number(ui.active_cons)) : '—'],
        ['الحد الأقصى للاتصالات', (ui && ui.max_connections !== undefined && ui.max_connections !== null && ui.max_connections !== '') ? arNum(Number(ui.max_connections)) : '—'],
        ['الاتصالات المتاحة', (function () {
          if (!ui) return '—';
          var mx = Number(ui.max_connections), ac = Number(ui.active_cons);
          if (ui.max_connections === '' || ui.max_connections === undefined || ui.max_connections === null) return '—';
          if (ui.active_cons === '' || ui.active_cons === undefined || ui.active_cons === null) return '—';
          if (isNaN(mx) || isNaN(ac)) return '—';
          return arNum(Math.max(0, mx - ac));
        })()],
        ['Auth', ui && String(ui.auth) === '1' ? 'Accepted' : '—']
      ];
      var inner = '', i;
      for (i = 0; i < pr.length; i++) {
        inner += '<div class="ac-prow"><span>' + pr[i][0] + '</span><b>' + pr[i][1] + '</b></div>';
      }
      h += '<button class="pg-row ac-more" type="button" data-ac="prov"><span class="pg-ic">' + ic('<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16"/>') + '</span>' +
        '<span class="pg-txt"><span class="pg-t">حساب المزوّد</span><span class="pg-s pg-ltr" dir="ltr">' + (apl ? String(apl.host || '').replace(/^https?:\/\//, '').replace(/\/+$/, '') : '') + '</span></span>' +
        '<span class="pg-arrow ac-chev">' + ic('<path d="M6 9l6 6 6-6"/>', 15) + '</span></button>' +
        '<div class="ac-prov" id="ac-prov" hidden>' + inner + '</div>';
      /* أزرار بتعمل حاجة فعلًا: مفيش اختراع لبيانات اتصال — الرسالة بتتنسخ
         وهو بيبعتها للمزوّد بنفسه، وبيانات الحساب بتتنسخ من غير كلمة السر. */
      var TT = function (k) { return window.__ayT ? window.__ayT(k) : k; };
      h += '<div class="ac-acts">' +
        '<button class="ac-act" type="button" data-ac="renew">' + TT('جدّد الاشتراك') + '</button>' +
        '<button class="ac-act" type="button" data-ac="vendor">' + TT('كلّم المزوّد') + '</button>' +
        '<button class="ac-act" type="button" data-ac="copy">' + TT('انسخ بيانات الحساب') + '</button></div>';
      /* بند ٨٧: الأجهزة والأمان — مدخل + عرض، مش نظام جديد. القفل هو نفسه
         «قفل بكلمة سر» بتاع lock.html، والأرقام من البانل و«—» لو مش موجودة. */
      var lk0 = null;
      try { lk0 = JSON.parse(localStorage.getItem('aytv.lock.v1') || 'null'); } catch (e) { lk0 = null; }
      var lockOn = !!(lk0 && lk0.on);
      var acN = function (v) { return (v === undefined || v === null || v === '') ? '—' : arNum(Number(v)); };
      var devRows = [
        ['الاتصالات النشطة', acN(ui && ui.active_cons)],
        ['الحد الأقصى للاتصالات', acN(ui && ui.max_connections)],
        ['الاتصالات المتاحة', (function () {
          if (!ui) return '—';
          var mx = Number(ui.max_connections), ac = Number(ui.active_cons);
          if (ui.max_connections === '' || ui.max_connections === undefined || ui.max_connections === null) return '—';
          if (ui.active_cons === '' || ui.active_cons === undefined || ui.active_cons === null) return '—';
          if (isNaN(mx) || isNaN(ac)) return '—';
          return arNum(Math.max(0, mx - ac));
        })()]
      ];
      var dinner = '<button class="ac-prow ac-prow-btn" type="button" id="ac-lock-row"><span>قفل بكلمة سر</span><b>' +
        (lockOn ? T('مقفول') : T('مفتوح')) + '</b></button>';
      for (i = 0; i < devRows.length; i++) {
        dinner += '<div class="ac-prow"><span>' + devRows[i][0] + '</span><b>' + devRows[i][1] + '</b></div>';
      }
      h += '<button class="pg-row ac-more" type="button" data-ac="dev"><span class="pg-ic">' + ic('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8"/>') + '</span>' +
        '<span class="pg-txt"><span class="pg-t">الأجهزة والأمان</span><span class="pg-s">' +
        (lockOn ? T('القفل مفعّل') : T('القفل مفتوح')) + ' · ' + T('الاتصالات') + ' ' + devRows[0][1] + ' ' + T('من') + ' ' + devRows[1][1] + '</span></span>' +
        '<span class="pg-arrow ac-chev">' + ic('<path d="M6 9l6 6 6-6"/>', 15) + '</span></button>' +
        '<div class="ac-prov ac-dev" id="ac-dev" hidden>' + dinner + '</div>';
      /* بند ٨٤: الإعدادات المتقدمة — تخصيص الصفحة الرئيسية ومحتوى Xtream.
         الاتنين بيفتحوا شاشات موجودة فعلًا (ترتيب/إخفاء الأقسام في الإعدادات،
         واختيار القنوات والأفلام في لوحة الإدارة) — مفيش زرار بيدّي على لا حاجة. */
      h += '<div class="ac-adv-h">إعدادات متقدمة</div>' +
        '<div class="pg-rows">' +
        '<a class="pg-row" href="settings.html">' +
          '<span class="pg-ic">' + ic('<path d="M4 6h16M4 12h16M4 18h10"/>') + '</span>' +
          '<span class="pg-txt"><span class="pg-t">تخصيص الصفحة الرئيسية</span>' +
          '<span class="pg-s">ترتيب الصفوف وإخفاء الأقسام</span></span>' +
          '<span class="pg-arrow">' + ic('<path d="M9 5l7 7-7 7"/>', 15) + '</span></a>' +
        '<a class="pg-row" href="manage.html">' +
          '<span class="pg-ic">' + ic('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>') + '</span>' +
          '<span class="pg-txt"><span class="pg-t">محتوى Xtream</span>' +
          '<span class="pg-s">اختار اللي يظهر واخفِ الباقي</span></span>' +
          '<span class="pg-arrow">' + ic('<path d="M9 5l7 7-7 7"/>', 15) + '</span></a>' +
        '</div>';
      $('#pg-body').innerHTML = h;
    }
    var counts = { live: null, vod: null, series: null };
    /* the counts the channel and catalog screens already measured, so the
       boxes are filled before the panel answers */
    try {
      var cc = JSON.parse(localStorage.getItem('aytv.counts.v1')) || {};
      if (cc.live) counts.live = Number(cc.live);
      if (cc.vod) counts.vod = Number(cc.vod);
      if (cc.series) counts.series = Number(cc.series);
    } catch (e) {}
    function keep() {
      if (window.AYShell && window.AYShell.saveCounts) window.AYShell.saveCounts(counts.live, counts.vod, counts.series);
    }
    if (apl && window.AYData) {
      /* الشاشة بترسم فورًا: البانل اللي بيعلّق أو بيرفض كان بيسيب «حسابي»
         فاضية تمامًا، والمستخدم فاكرها باظت */
      paintAccount(null, null, counts, true);
      var _acDone = false;
      var _acTimer = setTimeout(function () { if (!_acDone) paintAccount(null, null, counts); }, 9000);
      window.AYData.api(apl, '', function (e0, j) {
        _acDone = true; try { clearTimeout(_acTimer); } catch (e) {}
        var ui = j && j.user_info ? j.user_info : null, si = j && j.server_info ? j.server_info : null;
        paintAccount(ui, si, counts);
        window.AYData.live(apl, function (e1, l1) {
          if (!e1 && l1) { counts.live = l1.length; keep(); paintAccount(ui, si, counts); }
        });
        window.AYData.vod(apl, function (e2, l2) {
          if (!e2 && l2 && l2.length) { counts.vod = l2.length; keep(); paintAccount(ui, si, counts); }
        });
        window.AYData.series(apl, function (e3, l3) {
          if (!e3 && l3) { counts.series = l3.length; keep(); paintAccount(ui, si, counts); }
        });
      });
    } else {
      paintAccount(null, null, counts);
    }
    on($('#pg-body'), 'click', function (e) {
      var t = e.target;
      var lr = t.closest ? t.closest('#ac-lock-row') : null;
      if (lr) {
        var lk = null;
        try { lk = JSON.parse(localStorage.getItem('aytv.lock.v1') || 'null'); } catch (e) { lk = null; }
        location.href = (lk && lk.on && lk.h) ? 'lock.html?off=1' : 'lock.html?set=1';
        return;
      }
      var row = t.closest ? t.closest('[data-ac]') : null;
      if (!row) return;
      var which = row.getAttribute('data-ac') === 'dev' ? '#ac-dev' : '#ac-prov';
      var box = $(which);
      if (!box) return;
      box.hidden = !box.hidden;
      row.classList.toggle('is-open', !box.hidden);
    });
  }

  /* ---------- people ---------- */
  if (PAGE === 'people') {
    var people = settings().people || [
      { n: 'أحمد', c: '4821', owner: true },
      { n: 'سارة', c: '7350', owner: false }
    ];
    /* الكود مش بيتقري على الشاشة: مخفي لحد ما صاحب الجهاز يدوس «إظهار» */
    var shown = {};
    function paintPeople() {
      var h = '', i;
      for (i = 0; i < people.length; i++) {
        var on = !!shown[people[i].n];
        h += '<div class="pg-row"><span class="pg-ic">' + ic('<circle cx="12" cy="9" r="3"/><path d="M5 20a7 7 0 0 1 14 0"/>') + '</span>' +
          '<span class="pg-txt"><span class="pg-t">' + people[i].n + (people[i].owner ? ' <span class="pg-tag">المالك</span>' : '') + '</span>' +
          '<span class="pg-s">الكود ' + (on ? arNum(people[i].c) : '••••') +
          ' <button class="pg-eye" type="button" data-eye="' + i + '" aria-label="إظهار الكود">' + (on ? 'إخفاء' : 'إظهار') + '</button></span></span>' +
          (people[i].owner ? '' : '<button class="pg-del" type="button" data-del="' + i + '" aria-label="حذف">حذف</button>') + '</div>';
      }
      h += '<button class="pg-row pg-add" type="button" data-add="1"><span class="pg-ic">' + ic('<path d="M12 5v14M5 12h14"/>') + '</span>' +
        '<span class="pg-txt"><span class="pg-t">أضف شخص</span><span class="pg-s">اسم وكود من ٤ أرقام</span></span></button>';
      $('#pg-body').innerHTML = rows([h]) + '<p class="pg-foot">كل شخص يفتح التطبيق بشفرة الدخول الخاصة به، وتبقى المفضلة والقوائم محفوظة على الجهاز.</p>';
    }
    paintPeople();
    on($('#pg-body'), 'click', function (e) {
      var t = e.target;
      var eye = t.closest ? t.closest('[data-eye]') : null;
      if (eye) {
        var ei = Number(eye.getAttribute('data-eye'));
        shown[people[ei].n] = !shown[people[ei].n];
        paintPeople();
        return;
      }
      var del = t.closest ? t.closest('[data-del]') : null;
      if (del) {
        var idx = Number(del.getAttribute('data-del'));
        if (people[idx].owner) { window.AYShell.toast('مش ممكن تحذف المالك'); return; }
        /* الحذف مبيرجعش: أول دوسة بتسأل، والتانية بتنفّذ */
        if (!del.getAttribute('data-confirm')) {
          del.setAttribute('data-confirm', '1');
          del.textContent = 'متأكد؟';
          del.classList.add('is-confirm');
          setTimeout(function () {
            var again = document.querySelector('[data-del="' + idx + '"]');
            if (again && again.getAttribute('data-confirm')) { again.textContent = 'حذف'; again.classList.remove('is-confirm'); again.removeAttribute('data-confirm'); }
          }, 4000);
          return;
        }
        people.splice(idx, 1);
        var st = settings(); st.people = people; save(st);
        paintPeople(); window.AYShell.toast('اتشال');
        return;
      }
      if (t.closest && t.closest('[data-add]')) {
        var code = arNum(String(Math.floor(1000 + Math.random() * 9000)));
        people.push({ n: 'شخص جديد', c: code, owner: false });
        var st2 = settings(); st2.people = people; save(st2);
        paintPeople(); window.AYShell.toast('اتضاف بكود ' + code);
      }
    });
  }

  /* ---------- playlists ---------- */
  if (PAGE === 'catlist') {
    /* القوائم من التخزين المحلي نفسه — مش من إعدادات ولا قيم مزروعة.
       القاعدة: الشاشة دي مالهاش حالة فاضية بيضا أبدًا: يا إما قوائمك،
       يا إما رسالة + زرار «إضافة قائمة». */
    function maskHost(h) {
      var s2 = String(h || '');
      s2 = s2.replace(/(password=)[^&]*/i, '$1•••');
      s2 = s2.replace(/(username=)[^&]*/i, '$1•••');
      return s2;
    }
    /* اسم المستخدم مش بيتعرض كامل: أي عنوان أو بيانات دخول بتتقنّع في الشاشة */
    function maskUser(u) {
      var v = String(u || '');
      if (!v) return '';
      return v.length <= 2 ? '•••' : v.slice(0, 1) + '•••';
    }
    function plsNow() {
      try { return (window.AYStore && window.AYStore.list()) || []; } catch (e) { return []; }
    }
    function actId() {
      try { var a = window.AYStore && window.AYStore.active(); return a ? a.id : ''; } catch (e) { return ''; }
    }
    function paintPl() {
      var list = plsNow(), act = actId(), h = '', i, it, on;
      if (!list.length) {
        h = '<div class="pg-empty"><span class="pg-ic">' + ic('<path d="M4 7h16M4 12h16M4 17h10"/>') + '</span>' +
          '<span class="pg-txt"><span class="pg-t">مفيش قوائم محفوظة</span>' +
          '<span class="pg-s">ضيف قائمتك عشان تقدر تتفرج</span></span></div>' +
          '<button class="pg-row pg-add" type="button" data-add="1"><span class="pg-ic">' + ic('<path d="M12 5v14M5 12h14"/>') + '</span>' +
          '<span class="pg-txt"><span class="pg-t">إضافة قائمة</span><span class="pg-s">رابط السيرفر والمستخدم</span></span></button>';
      } else {
        for (i = 0; i < list.length; i++) {
          it = list[i]; on = (it.id === act);
          h += '<div class="pg-row pl-row">' +
            '<span class="pg-ic' + (on ? ' is-on' : '') + '">' + ic('<path d="M4 7h16M4 12h16M4 17h10"/>') + '</span>' +
            '<span class="pg-txt"><span class="pg-t">' + (it.name || 'قائمة') + (on ? ' <span class="pg-tag">الحالية</span>' : '') +
            ' <span class="pl-st" data-st="' + it.id + '">بنسأل…</span></span>' +
            '<span class="pg-s">' + maskHost(it.host) + (it.user ? ' · ' + maskUser(it.user) : '') + '</span></span>' +
            '<span class="pl-acts">' +
              (on ? '' : '<button class="pl-b" type="button" data-use="' + it.id + '">جرّب</button>') +
              '<button class="pl-b" type="button" data-edit="' + it.id + '">تعديل</button>' +
              '<button class="pl-b pl-del" type="button" data-del="' + it.id + '">حذف</button>' +
            '</span></div>';
        }
        h += '<button class="pg-row pg-add" type="button" data-add="1"><span class="pg-ic">' + ic('<path d="M12 5v14M5 12h14"/>') + '</span>' +
          '<span class="pg-txt"><span class="pg-t">إضافة قائمة</span><span class="pg-s">رابط السيرفر والمستخدم</span></span></button>';
      }
      $('#pg-body').innerHTML = rows([h]) +
        '<p class="pg-foot">تبديل القائمة يعيد تحميل القنوات والأفلام، وتبقى المفضلة كما هي.</p>';
    }
    /* تعديل قائمة: فورم جوّه نفس الشاشة — مفيش شاشة إضافة منفصلة أصلاً،
       وفتحها كانت هتطلع المستخدم من حسابه. الحفظ بيستخدم نفس السجل. */
    function openEdit(id) {
      var list = plsNow(), it = null, i;
      for (i = 0; i < list.length; i++) if (list[i].id === id) it = list[i];
      if (!it) return;
      var isM3u = (it.type === 'm3u');
      $('#pg-body').innerHTML = rows([
        '<div class="pl-edit">' +
          '<label class="pl-l">الاسم<input class="pl-in" id="pe-name" type="text" value="' + String(it.name || '').replace(/"/g, '&quot;') + '"></label>' +
          '<label class="pl-l">' + (isM3u ? 'رابط M3U' : 'عنوان السيرفر') +
            '<input class="pl-in" id="pe-host" type="text" inputmode="url" value="' + String(it.host || '').replace(/"/g, '&quot;') + '"></label>' +
          (isM3u ? '' : '<label class="pl-l">المستخدم<input class="pl-in" id="pe-user" type="text" value="' + String(it.user || '').replace(/"/g, '&quot;') + '"></label>' +
            '<label class="pl-l">الباسورد<input class="pl-in" id="pe-pass" type="text" placeholder="سيبه فاضي = من غير تغيير"></label>') +
          '<div class="pl-acts">' +
            '<button class="pl-b pl-save" type="button" id="pe-save">حفظ</button>' +
            '<button class="pl-b" type="button" id="pe-cancel">إلغاء</button>' +
          '</div>' +
        '</div>'
      ]) + '<p class="pg-foot">لو غيّرت العنوان أو المستخدم بتتحفظ قائمة جديدة، والقديمة بتتشال.</p>';
      on($('#pe-save'), 'click', function () {
        var nm = ($('#pe-name') || {}).value || '', hs = (($('#pe-host') || {}).value || '').trim();
        var us = (($('#pe-user') || {}).value || '').trim(), ps = (($('#pe-pass') || {}).value || '');
        if (!hs) { try { window.AYShell.toast('اكتب العنوان'); } catch (e) {} return; }
        var saved = null;
        try {
          saved = window.AYStore.save({ type: it.type || 'xtream', name: nm || it.name, host: hs, user: isM3u ? '' : us, pass: ps });
        } catch (e2) {}
        if (saved && saved.id && saved.id !== it.id) { try { window.AYStore.remove(it.id); } catch (e3) {} }
        try { window.AYShell.toast('اتحفظت'); } catch (e4) {}
        paintPl(); checkAll();
      });
      on($('#pe-cancel'), 'click', function () { paintPl(); });
    }

    /* «شغالة» معناها إن السيرفر رد فعلًا. بنسأله طلب خفيف وقت عرض الصف،
       ولو مردّش بنكتب «مش بترد». الصفحة https والقائمة http → بنسأل النسخة
       المرفّعة لـhttps (نفس اللي التطبيق بيعمله وقت التشغيل). */
    function checkRow(it) {
      var pl = {}, k;
      for (k in it) if (Object.prototype.hasOwnProperty.call(it, k)) pl[k] = it[k];
      try { pl.pass = window.AYStore.password(it.id) || ''; } catch (e0) {}
      if (location.protocol === 'https:' && /^http:\/\//i.test(String(pl.host || ''))) {
        pl.host = String(pl.host).replace(/^http:\/\//i, 'https://');
      }
      var done = false;
      var mark = function (ok) {
        if (done) return; done = true;
        var el = document.querySelector('[data-st="' + it.id + '"]');
        if (!el) return;
        el.textContent = ok ? 'شغالة' : 'مش بترد';
        el.className = 'pl-st ' + (ok ? 'pl-st-ok' : 'pl-st-bad');
      };
      setTimeout(function () { mark(false); }, 9000);
      try {
        var host = String(pl.host || '').replace(/\/+$/, '');
        var url = (pl.type === 'm3u') ? host
          : host + '/player_api.php?username=' + encodeURIComponent(pl.user || '') +
            '&password=' + encodeURIComponent(pl.pass || '');
        var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        var opts = { cache: 'no-store', method: 'GET' };
        if (ctl) opts.signal = ctl.signal;
        fetch(url, opts).then(function (r) {
          mark(!!(r && (r.ok || r.status === 206)));
          if (ctl) { try { ctl.abort(); } catch (e4) {} }
        }).catch(function () { mark(false); });
      } catch (e2) { mark(false); }
    }
    function checkAll() {
      var list = plsNow(), i;
      for (i = 0; i < list.length; i++) checkRow(list[i]);
    }

    paintPl();
    checkAll();
    on($('#pg-body'), 'click', function (e) {
      var t = e.target, b = t.closest ? t.closest('button') : null;
      if (!b) return;
      var u = b.getAttribute('data-use'), ed = b.getAttribute('data-edit'), dl = b.getAttribute('data-del');
      if (b.getAttribute('data-add')) { location.href = 'index.html'; return; }
      if (u) {
        try { window.AYStore.use(u); } catch (e1) {}
        location.href = 'home.html';
        return;
      }
      if (ed) { openEdit(ed); return; }
      if (dl) {
        var it = null, list = plsNow(), i;
        for (i = 0; i < list.length; i++) if (list[i].id === dl) it = list[i];
        if (it && window.confirm('تحذف «' + (it.name || 'قائمة') + '»؟')) {
          try { window.AYStore.remove(dl); } catch (e2) {}
          paintPl(); checkAll();
          try { window.AYShell.toast('اتحذفت'); } catch (e3) {}
        }
      }
    });
  }

  /* ---------- sections ---------- */
  if (PAGE === 'sec') {
    var SECTIONS = [
      { k: 'live', t: 'مباشر', s: 'شبكة القنوات' },
      { k: 'films', t: 'أفلام', s: 'كتالوج الأفلام' },
      { k: 'series', t: 'مسلسلات', s: 'كتالوج المسلسلات' },
      { k: 'guide', t: 'الجدول', s: 'دليل البرامج' },
      { k: 'fav', t: 'المفضلة', s: 'القنوات المحفوظة' },
      { k: 'radio', t: 'الراديو', s: 'محطات الراديو' },
      { k: 'worship', t: 'القرآن والعبادات', s: 'القرآن والمواقيت' }
    ];
    var hidden = settings().hiddenSections || [];
    function paintSec() {
      var h = '', i, on2;
      for (i = 0; i < SECTIONS.length; i++) {
        on2 = hidden.indexOf(SECTIONS[i].k) === -1;
        h += '<button class="pg-row" type="button" data-sec="' + SECTIONS[i].k + '">' +
          '<span class="pg-ic">' + ic('<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16"/>') + '</span>' +
          '<span class="pg-txt"><span class="pg-t">' + SECTIONS[i].t + '</span><span class="pg-s">' + SECTIONS[i].s + '</span></span>' +
          '<span class="st-sw' + (on2 ? ' is-on' : '') + '"></span></button>';
      }
      $('#pg-body').innerHTML = rows([h]) +
        '<p class="pg-foot">المفتاح المفتوح: القسم ظاهر في الشريط، والمقفول: القسم مخفي. يمكنك إعادته في أي وقت من هنا.</p>';
    }
    paintSec();
    on($('#pg-body'), 'click', function (e) {
      var t = e.target;
      var row = t.closest ? t.closest('[data-sec]') : null;
      if (!row) return;
      var k = row.getAttribute('data-sec'), idx = hidden.indexOf(k);
      if (idx === -1) hidden.push(k); else hidden.splice(idx, 1);
      var st = settings(); st.hiddenSections = hidden; save(st);
      paintSec(); window.AYShell.toast(idx === -1 ? 'اتخفي' : 'اتظهر');
    });
  }
})();
