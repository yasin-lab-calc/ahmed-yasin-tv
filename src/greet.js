/* The first block of the home screen: the greeting, the clock, the Hijri date
   and the six prayer times, with the next one marked. ES5 on purpose (old
   Android WebViews); the times come from src/prayer.js, which is the same
   calculation the worship screens use, so the two never disagree. */
(function () {
  'use strict';

  var root = document.getElementById('greet');
  if (!root) return;

  /* Latin digits, by his rule: the clock, the date and the prayer times all
     read in the same digits as the rest of the app */
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return String(d); }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function settings() {
    try { return JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}') || {}; } catch (e) { return {}; }
  }

  /* ---------- Hijri date ----------
     Intl knows the Umm al-Qura calendar on a modern WebView; an old one does
     not have it, and the arithmetic form below is the fallback so the line is
     never empty. */
  var HMONTH = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
  var WDAY = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var GMONTH = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  /* Arabic-Indic digits are not [0-9]: stripping everything else turned the
     Intl answer into NaN and silently fell back to arithmetic. Every digit is
     mapped by its code point instead. */
  function digits(s) {
    var str = String(s), out = '', i, c;
    for (i = 0; i < str.length; i++) {
      c = str.charCodeAt(i);
      if (c >= 0x0660 && c <= 0x0669) out += String(c - 0x0660);
      else if (c >= 48 && c <= 57) out += str.charAt(i);
    }
    return out;
  }

  function hijriIntl(d) {
    try {
      var f = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' });
      var parts = f.formatToParts ? f.formatToParts(d) : null;
      if (parts) {
        var out = {};
        for (var i = 0; i < parts.length; i++) out[parts[i].type] = parts[i].value;
        var day = parseInt(digits(out.day), 10);
        var mon = parseInt(digits(out.month), 10);
        var yr = parseInt(digits(out.year), 10);
        if (day && mon && yr) return { d: day, m: mon, y: yr };
      }
    } catch (e) {}
    return null;
  }

  /* Kuwaiti algorithm: good to a day against the printed tables, and it is the
     only thing available when Intl has no Umm al-Qura data */
  function hijriArith(d) {
    var day = d.getDate(), month = d.getMonth() + 1, year = d.getFullYear();
    var m = month, y = year;
    if (m < 3) { y -= 1; m += 12; }
    var a = Math.floor(y / 100), b = 2 - a + Math.floor(a / 4);
    var jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;
    var l = jd - 1948440 + 10632;
    var n = Math.floor((l - 1) / 10631);
    l = l - 10631 * n + 354;
    var j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
    l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
    var hm = Math.floor((24 * l) / 709);
    var hd = l - Math.floor((709 * hm) / 24);
    var hy = 30 * n + j - 30;
    return { d: hd, m: hm, y: hy };
  }

  function hijri(d) {
    return hijriIntl(d) || hijriArith(d);
  }

  /* ---------- the six times ---------- */
  var NAMES = [['fajr', 'الفجر'], ['sunrise', 'الشروق'], ['dhuhr', 'الظهر'],
    ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];

  function cityOf() {
    var st = settings();
    var key = st.wCity || 'manzala';
    var list = (window.AYPrayer && window.AYPrayer.cities) || [];
    for (var i = 0; i < list.length; i++) if (list[i].k === key) return list[i];
    return list[0] || { k: 'manzala', lat: 31.15, lng: 31.93, name: 'المنزلة' };
  }

  function timesOf(d) {
    var c = cityOf();
    if (!window.AYPrayer || !window.AYPrayer.times) return null;
    try { return { t: window.AYPrayer.times(d, c.lat, c.lng, 'egypt'), city: c }; } catch (e) { return null; }
  }

  function nextKey(t, now) {
    var mins = now.getHours() * 60 + now.getMinutes();
    for (var i = 0; i < NAMES.length; i++) {
      var v = t[NAMES[i][0]];
      if (v && v.h * 60 + v.m > mins) return NAMES[i][0];
    }
    return 'fajr';           /* after isha: tomorrow's fajr */
  }

  /* ---------- paint ---------- */
  function greeting(now) {
    var h = now.getHours();
    if (h >= 4 && h < 12) return 'صباح الخير';
    if (h >= 12 && h < 17) return 'طاب يومك';
    return 'مساء الخير';
  }

  /* ص/م على 12px بتتقري «م» من بعيد، فالساعة في الهيدر بقت علامة أعرض وأكبر
     (14px bold) بدل حرف رفيع */
  function clockText(now) {
    var h = now.getHours(), m = now.getMinutes();
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return ar(h12) + ':' + ar(pad(m)) + ' <span class="clk-ap">' + (h < 12 ? 'ص' : 'م') + '</span>';
  }

  /* أوقات الصلاة بالكلمة الكاملة: «5:10 صباحًا» بدل «5:10 ص»، عشان تتقرا من
     آخر أوضة. الظهر «ظهرًا» والعصر «عصرًا» والمغرب والعشاء «مساءً». */
  var AMPM_WORD = { fajr: 'صباحًا', sunrise: 'صباحًا', dhuhr: 'ظهرًا', asr: 'عصرًا',
    maghrib: 'مساءً', isha: 'مساءً' };
  var AMPM_WORD_EN = { fajr: 'AM', sunrise: 'AM', dhuhr: 'PM', asr: 'PM',
    maghrib: 'PM', isha: 'PM' };
  /* وضع الإنجليزي: السطر بيتكتب إنجليزي من الأول — التاريخ الميلادي والهجري
     بأسماء شهور إنجليزية، والمواقيت AM/PM */
  var EN_WDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var EN_GMONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  var EN_HMONTH = ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Ula',
    'Jumada al-Akhira', 'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhul Qadah', 'Dhul Hijjah'];
  function isEn() {
    try { return window.__ayLang === 'en'; } catch (e) { return false; }
  }

  /* قاعدتين منفصلتين:
     - العربي: الكلمة من **اسم الوقت** نفسه وثابتة طول السنة (الظهر «ظهرًا»
       والعصر «عصرًا»)، مش من الساعة.
     - الإنجليزي: AM/PM من **الساعة الفعلية** (الظهر 11:52 AM). */
  var AR_WORD = { fajr: 'صباحًا', sunrise: 'صباحًا', dhuhr: 'ظهرًا', asr: 'عصرًا',
    maghrib: 'مساءً', isha: 'مساءً' };
  function prayerWord(v, key) {
    if (isEn()) return String(v && v.ampm) === 'ص' ? 'AM' : 'PM';
    return AR_WORD[key] || 'صباحًا';
  }

  function paint() {
    var now = new Date();
    var h = hijri(now);
    var dateLine;
    if (isEn()) {
      dateLine = EN_WDAY[now.getDay()] + ' ' + now.getDate() + ' ' + EN_GMONTH[now.getMonth()] +
        (h ? ' · ' + h.d + ' ' + (EN_HMONTH[h.m - 1] || '') + ' ' + h.y + ' AH' : '');
    } else {
      dateLine = WDAY[now.getDay()] + ' ' + ar(now.getDate()) + ' ' + GMONTH[now.getMonth()] +
        (h ? ' · ' + ar(h.d) + ' ' + (HMONTH[h.m - 1] || '') + ' ' + ar(h.y) + ' هـ' : '');
    }
    var pack = timesOf(now);
    var strip = '';
    if (pack) {
      var nx = nextKey(pack.t, now);
      for (var i = 0; i < NAMES.length; i++) {
        var k = NAMES[i][0], v = pack.t[k];
        if (!v) continue;
        strip += '<div class="pr' + (k === nx ? ' is-next' : '') + '">' +
          '<b>' + NAMES[i][1] + '</b><span class="pr-t"><i>' + ar(v.text) + '</i><i class="pr-ap">' + prayerWord(v, k) + '</i></span></div>';
      }
    }

    root.innerHTML =
      '<div class="greet-top">' +
        '<div class="greet-hi">' + greeting(now) + '</div>' +
        '<div class="greet-clock" id="greet-clock">' + clockText(now) + '</div>' +
      '</div>' +
      '<div class="greet-date">' + dateLine + '</div>' +
      (strip ? '<div class="pray-strip">' + strip + '</div>' : '');
  }

  paint();
  /* the clock is the only part that changes by the minute; the date and the
     times are repainted with it so the marked prayer moves on its own */
  var last = '';
  setInterval(function () {
    var now = new Date();
    var key = now.getHours() + ':' + now.getMinutes();
    if (key === last) return;
    last = key;
    paint();
  }, 15000);
})();
