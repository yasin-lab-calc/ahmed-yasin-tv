/* Prayer times computed on the device, offline: no server, no API, nothing
   that can stop the app. NOAA solar equations for declination and equation of
   time, then the standard spherical formulas for each prayer.
   Default: Egypt General Authority of Survey (fajr 19.5, isha 17.5, Asr
   standard). Dhuhr gets one minute of ihtiyat, as Egyptian tables do. */
(function (g) {
  'use strict';

  var R = Math.PI / 180;

  var METHODS = {
    egypt: { fajr: 19.5, isha: 17.5, name: 'الهيئة المصرية العامة للمساحة' },
    umm:   { fajr: 18,   isha: 17.5, name: 'أم القرى' },
    mwl:   { fajr: 18,   isha: 17,   name: 'رابطة العالم الإسلامي' }
  };

  var CITIES = [
    { k: 'manzala',  t: 'المنزلة',  lat: 31.15, lng: 31.93 },
    { k: 'mansoura', t: 'المنصورة', lat: 31.04, lng: 31.38 },
    { k: 'cairo',    t: 'القاهرة',  lat: 30.04, lng: 31.24 }
  ];

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }

  /* declination (degrees) and equation of time (minutes) at 0h UT of that day */
  function sun(jd) {
    var T = (jd - 2451545) / 36525;
    var L0 = (280.46646 + 36000.76983 * T + 0.0003032 * T * T) % 360;
    var M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    var e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T;
    var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M * R) +
            (0.019993 - 0.000101 * T) * Math.sin(2 * M * R) +
            0.000289 * Math.sin(3 * M * R);
    var omega = 125.04 - 1934.136 * T;
    var lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega * R);
    var e0 = 23 + (26 / 60) + (21.448 / 3600) - (46.815 * T + 0.00059 * T * T - 0.001813 * T * T * T) / 3600;
    var eps = e0 + 0.00256 * Math.cos(omega * R);
    var decl = Math.asin(Math.sin(eps * R) * Math.sin(lambda * R)) / R;
    var y = Math.pow(Math.tan(eps * R / 2), 2);
    var eot = 4 * (y * Math.sin(2 * L0 * R) - 2 * e * Math.sin(M * R) +
              4 * e * y * Math.sin(M * R) * Math.cos(2 * L0 * R) -
              0.5 * y * y * Math.sin(4 * L0 * R) - 1.25 * e * e * Math.sin(2 * M * R)) / R;
    return { decl: decl, eot: eot };
  }

  function tzHours(date) { return -date.getTimezoneOffset() / 60; }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function clock(hours, addMin, round) {
    if (hours == null || isNaN(hours)) return { text: '—', h: 0, m: 0, h12: 0, ampm: '', text24: '—' };
    var mins = hours * 60;
    var total = (round ? Math.round(mins) : Math.floor(mins)) + (addMin || 0);
    total = ((total % 1440) + 1440) % 1440;
    var h24 = Math.floor(total / 60), m = total % 60;
    /* 12-hour clock with ص/م, no leading zero: 5:06 ص */
    var h12 = h24 % 12; if (h12 === 0) h12 = 12;
    return { h: h24, m: m, h12: h12, ampm: h24 < 12 ? 'ص' : 'م',
             text: h12 + ':' + pad(m), text24: pad(h24) + ':' + pad(m) };
  }

  function times(date, lat, lng, method) {
    var p = METHODS[method] || METHODS.egypt;
    var tz = tzHours(date);
    var s = sun(julian(date.getFullYear(), date.getMonth() + 1, date.getDate()));
    var noon = 12 + (tz - lng / 15) - s.eot / 60;

    function hourAngle(angle) {
      var x = (Math.sin(angle * R) - Math.sin(lat * R) * Math.sin(s.decl * R)) /
              (Math.cos(lat * R) * Math.cos(s.decl * R));
      if (x > 1 || x < -1) return null;
      return Math.acos(x) / R / 15;
    }
    function asrAngle() {
      /* shadow length = factor + the noon shadow; Asr standard = 1 */
      var alt = Math.atan(1 / (1 + Math.tan(Math.abs(lat - s.decl) * R))) / R;
      var x = (Math.sin(alt * R) - Math.sin(lat * R) * Math.sin(s.decl * R)) /
              (Math.cos(lat * R) * Math.cos(s.decl * R));
      return Math.acos(x) / R / 15;
    }

    var hFajr = hourAngle(-p.fajr);
    var hRise = hourAngle(-0.833);
    var hAsr = asrAngle();
    var hIsha = hourAngle(-p.isha);

    /* Fajr, sunrise, Asr and Maghrib are truncated; Dhuhr and Isha are rounded
       to the nearest minute, and Dhuhr carries the one minute of ihtiyat
       Egyptian tables print. This is what makes the screen agree with the
       printed table for the same city and day. */
    return {
      fajr: clock(noon - hFajr),
      sunrise: clock(noon - hRise),
      dhuhr: clock(noon, 1, true),
      asr: clock(noon + hAsr),
      maghrib: clock(noon + hRise),
      isha: clock(noon + hIsha, 0, true)
    };
  }

  var api = { times: times, cities: CITIES, methods: METHODS, clock: clock };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  g.AYPrayer = api;
})(typeof window !== 'undefined' ? window : globalThis);
