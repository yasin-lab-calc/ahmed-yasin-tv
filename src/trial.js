/* Yasin Player — التجربة ٧ أيام وكود التفعيل.
   كل حاجة أوفلاين: مفيش أي طلب شبكة في المسار ده.
   الكود: ٢٠ حرف (١٢ بيانات + ٨ توقيع HMAC-SHA256)، ومربوط ببصمة الجهاز
   إلا لو اتعمل «مش مربوط» (dev=0) للحالات الخاصة.
   القفل على التشغيل بس — مفيش أي مسح لأي حاجة المستخدم حمّلها. */
(function (g) {
  'use strict';
  /* المفتاح متقسّم ٨ كلمات ومشيّر بماسك — مش حماية كاملة، بس مش بيبان
     كسطر واحد لو حد فتح الملف */
  var KMASK = 0x9e3779b9;
  var KPARTS = [3704459515, 882076185, 2672359548, 1739908357, 3664448838, 3020797533, 1771417163, 148345367];
  var KEYK = (function () {
    var out = '', i, w;
    for (i = 0; i < KPARTS.length; i++) {
      w = ((KPARTS[i] ^ KMASK) >>> 0).toString(16);
      while (w.length < 8) w = '0' + w;
      out += w;
    }
    return out;
  })();
  var TRIAL_DAYS = 7, DAY = 86400000;
  var STORE = 'aytv.trial.v1';
  var ALPHA = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';   /* 30 حرف: مفيش I/L/O/U/0/1 */
  var OWNER = false;
  try { OWNER = !!(window.AY_BUILD_OWNER === true); } catch (e) { OWNER = false; }

  /* ---- SHA-256 / HMAC (JS خالص: بيشتغل من غير WebCrypto وعلى file://) ---- */
  var K256 = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
  function utf8(s) {
    var out = [], i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }
  function sha256(bytes) {
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var msg = bytes.slice(0), l = bytes.length * 8;
    msg.push(0x80);
    while (msg.length % 64 !== 56) msg.push(0);
    for (var i = 7; i >= 0; i--) msg.push((i < 4 ? Math.floor(l / Math.pow(2, 8 * i)) : 0) & 255);
    var w = new Array(64), a, b, c, d, e, f, gg, h, t1, t2, j, i2;
    for (var off = 0; off < msg.length; off += 64) {
      for (j = 0; j < 16; j++) w[j] = ((msg[off + j * 4] << 24) | (msg[off + j * 4 + 1] << 16) | (msg[off + j * 4 + 2] << 8) | msg[off + j * 4 + 3]) >>> 0;
      for (j = 16; j < 64; j++) {
        var s0 = (rotr(w[j - 15], 7) ^ rotr(w[j - 15], 18) ^ (w[j - 15] >>> 3)) >>> 0;
        var s1 = (rotr(w[j - 2], 17) ^ rotr(w[j - 2], 19) ^ (w[j - 2] >>> 10)) >>> 0;
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
      }
      a = H[0]; b = H[1]; c = H[2]; d = H[3]; e = H[4]; f = H[5]; gg = H[6]; h = H[7];
      for (j = 0; j < 64; j++) {
        t1 = (h + ((rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0) + (((e & f) ^ (~e & gg)) >>> 0) + K256[j] + w[j]) >>> 0;
        t2 = (((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0) + (((a & b) ^ (a & c) ^ (b & c)) >>> 0)) >>> 0;
        h = gg; gg = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + gg) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    var out = [];
    for (i2 = 0; i2 < 8; i2++) out.push((H[i2] >>> 24) & 255, (H[i2] >>> 16) & 255, (H[i2] >>> 8) & 255, H[i2] & 255);
    return out;
  }
  function hexToBytes(h) { var o = [], i; for (i = 0; i < h.length; i += 2) o.push(parseInt(h.substr(i, 2), 16)); return o; }
  function hmacHex(keyStr, msgStr) {
    var k = hexToBytes(keyStr), m = utf8(msgStr), i;
    if (k.length > 64) k = sha256(k);
    while (k.length < 64) k.push(0);
    var o = [], ip = [], op = [];
    for (i = 0; i < 64; i++) { ip.push(k[i] ^ 0x36); op.push(k[i] ^ 0x5c); }
    return sha256(op.concat(sha256(ip.concat(m)))).map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  }

  /* ---- base32 (Crockford مختصر) ---- */
  function enc60(bits, chars) {
    var s = '', i, v;
    for (i = chars - 1; i >= 0; i--) { v = bits % 30; s = ALPHA.charAt(v) + s; bits = Math.floor(bits / 30); }
    return s;
  }
  function decStr(s) {
    var v = 0, i, p;
    for (i = 0; i < s.length; i++) { p = ALPHA.indexOf(s.charAt(i)); if (p < 0) return -1; v = v * 30 + p; }
    return v;
  }
  /* البيانات ٨٠ بت: [v:4][kind:4][days:12][serial:16][dev:24][slot:4][max:4]
     (٨٠ بت أكبر من رقم JavaScript واحد، فبنشتغل على حدود ١٦ بت)
     slot = رقم الجهاز المسموح (١..max)، max = عدد الأجهزة اللي الأداة سمحت بيه */
  function pack(v, kind, days, serial, dev, slot, max) {
    var limbs = [dev & 0xFFFF,
      ((dev >>> 16) & 0xFF) | ((serial & 0xFF) << 8),
      ((serial >>> 8) & 0xFF) | ((days & 0xFF) << 8),
      ((days >>> 8) & 0xF) | ((kind & 0xF) << 4) | ((v & 0xF) << 8) | ((slot & 0xF) << 12),
      (max & 0xF)];
    var digits = [], cur = limbs.slice(), i, rem, vv;
    do {
      rem = 0;
      var next = [];
      for (i = cur.length - 1; i >= 0; i--) {
        vv = rem * 65536 + cur[i];
        next[i] = Math.floor(vv / 30);
        rem = vv % 30;
      }
      while (next.length && next[next.length - 1] === 0) next.pop();
      digits.unshift(rem);
      cur = next;
    } while (cur.length);
    while (digits.length < 17) digits.unshift(0);
    var out = '';
    for (i = 0; i < 17; i++) out += ALPHA.charAt(digits[i]);
    return out;
  }
  function unpack(s) {
    var limbs = [0], i, j, carry, vv;
    for (i = 0; i < s.length; i++) {
      var d = ALPHA.indexOf(s.charAt(i));
      if (d < 0) return null;
      carry = d;
      for (j = 0; j < limbs.length; j++) {
        vv = limbs[j] * 30 + carry;
        limbs[j] = vv & 0xFFFF;
        carry = vv >>> 16;
      }
      while (carry) { limbs.push(carry & 0xFFFF); carry = carry >>> 16; }
    }
    while (limbs.length < 5) limbs.push(0);
    return {
      dev: limbs[0] + ((limbs[1] & 0xFF) * 65536),
      serial: ((limbs[1] >>> 8) & 0xFF) + ((limbs[2] & 0xFF) * 256),
      days: ((limbs[2] >>> 8) & 0xFF) + ((limbs[3] & 0xF) * 256),
      kind: (limbs[3] >>> 4) & 0xF,
      v: (limbs[3] >>> 8) & 0xF,
      slot: (limbs[3] >>> 12) & 0xF,
      max: limbs[4] & 0xF
    };
  }
  /* أداة المالك بتحط المفتاح بعد ما تفكّه بكلمة السر — التطبيق بيستخدم مفتاحه الثابت */
  function setKey(h) { KEYK = String(h || ''); }
  function macOf(payload, devKey) {
    return hmacHex(KEYK, payload + '|' + (devKey || 'ANY'));
  }
  function macChars(payload, devKey) {
    /* ٤٠ بت من التوقيع = ٨ حروف */
    var h = macOf(payload, devKey), n = 0, i;
    for (i = 0; i < 10; i++) n = n * 16 + parseInt(h.charAt(i), 16);
    return enc60(n, 8);
  }

  /* ---- الجهاز ---- */
  function devCode() {
    try { if (window.AYStore && AYStore.deviceCode) return String(AYStore.deviceCode()); } catch (e) {}
    var c = '';
    try { c = localStorage.getItem('aytv.devcode.v1') || ''; } catch (e) {}
    if (!c) {
      var a = ALPHA, i;
      for (i = 0; i < 9; i++) c += a.charAt(Math.floor(Math.random() * a.length));
      try { localStorage.setItem('aytv.devcode.v1', c); } catch (e) {}
    }
    return c;
  }
  function fp24() {
    var h = hmacHex(KEYK, 'fp|' + devCode()), n = 0, i;
    for (i = 0; i < 8; i++) n = n * 16 + parseInt(h.charAt(i), 16);
    return n % 16777216;
  }
  function fmt(code) {
    var s = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), out = [], i;
    for (i = 0; i < s.length; i += 5) out.push(s.slice(i, i + 5));
    return out.join('-');
  }

  /* ---- العدّاد ---- */
  function read() {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { o = null; }
    if (!o || typeof o !== 'object') o = {};
    /* نسخة احتياطية داخل نفس المتصفح: مسح مفتاح واحد مايصفّرش التجربة */
    if (!o.start) {
      try {
        var b = JSON.parse(localStorage.getItem(STORE + '.b') || 'null');
        if (b && b.start) o = b;
      } catch (e) {}
    }
    return o;
  }
  function write(o) {
    try { localStorage.setItem(STORE, JSON.stringify(o)); } catch (e) {}
    try { localStorage.setItem(STORE + '.b', JSON.stringify(o)); } catch (e) {}
  }
  var st = read();
  var now = Date.now();
  if (!st.start) { st.start = now; st.maxSeen = now; write(st); }
  if (!st.maxSeen || now > st.maxSeen) { st.maxSeen = now; write(st); }
  var clockBack = now < (st.maxSeen - 6 * 3600000);

  function activationValid() {
    var a = st.activ;
    if (!a || !a.code) return false;
    if (a.kind === 1) return true;                 /* كود مالك: مايقفلش */
    if (!a.exp) return true;                       /* دائم */
    return now < Number(a.exp);
  }
  function daysLeft() {
    var used = Math.floor(((clockBack ? st.maxSeen : now) - st.start) / DAY);
    var left = TRIAL_DAYS - used;
    return left > 0 ? left : 0;
  }
  function locked() {
    if (OWNER) return false;
    if (activationValid()) return false;
    return daysLeft() <= 0;
  }

  /* ---- التفعيل ---- */
  function verify(code) {
    var s = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (s.length !== 25) return { ok: false, err: 'الكود ٢٥ حرف' };
    var payload = s.slice(0, 17), mac = s.slice(17);
    var d = unpack(payload);
    if (!d || d.v !== 1) return { ok: false, err: 'الكود مش مفهوم' };
    var want = (d.dev === 0) ? macChars(payload, null) : macChars(payload, devCode());
    if (want !== mac) return { ok: false, err: 'الكود غلط' };
    if (d.dev !== 0 && d.dev !== fp24()) return { ok: false, err: 'الكود مش بتاع الجهاز ده' };
    if (d.max > 0 && d.slot > d.max) return { ok: false, err: 'الكود لجهاز رقم ' + d.slot + ' والمسموح ' + d.max };
    return { ok: true, kind: d.kind, days: d.days, serial: d.serial, bound: d.dev !== 0, slot: d.slot, max: d.max };
  }
  function activate(code) {
    var v = verify(code);
    if (!v.ok) return v;
    /* التمديد: كود جديد لنفس المشترك بيستبدل التفعيل القديم بمدة جديدة */
    st.activ = { code: fmt(code), kind: v.kind, ts: now, exp: v.days ? now + v.days * DAY : 0,
      bound: v.bound, serial: v.serial, slot: v.slot, max: v.max };
    write(st);
    return { ok: true, kind: v.kind, days: v.days, serial: v.serial, slot: v.slot, max: v.max };
  }
  
  function fpOf(code) {
    var h = hmacHex(KEYK, 'fp|' + String(code)), n = 0, i;
    for (i = 0; i < 8; i++) n = n * 16 + parseInt(h.charAt(i), 16);
    return n % 16777216;
  }

  g.AYTrial = {
    owner: OWNER,
    device: devCode,
    days: TRIAL_DAYS,
    daysLeft: daysLeft,
    locked: locked,
    active: activationValid,
    clockBack: function () { return clockBack; },
    activate: activate,
    fmt: fmt,
    status: function () {
      var a = st.activ || {};
      return { owner: OWNER, locked: locked(), active: activationValid(), daysLeft: daysLeft(),
        clockBack: clockBack, start: st.start, maxSeen: st.maxSeen,
        code: a.code || '', kind: a.kind == null ? null : a.kind, exp: a.exp || 0, device: devCode() };
    },
    /* القفل على التشغيل بس: صفحة المشغل بتروح لشاشة التفعيل، والمشغل العائم بيتشال */
    guard: function () {
      if (!locked()) return;
      var page = String(location.pathname || '').split('/').pop();
      if (/^(player|film-play|watch)\.html$/i.test(page)) {
        location.replace('activate.html?next=' + encodeURIComponent(page + (location.search || '')));
        return;
      }
      try { document.documentElement.classList.add('trial-locked'); } catch (e) {}
    }
  };
  /* سطر الحالة في «عن التطبيق»: باقي كام يوم، أو مفعّل، أو نسخة المالك */
  function paintAbout() {
    try {
      var page = String(document.body && document.body.getAttribute('data-page') || '');
      if (page !== 'about') return;
      var host = document.getElementById('st-body');
      if (!host || document.getElementById('trial-row')) return;
      var s = g.AYTrial.status();
      var EN = window.__ayLang === 'en';
      var txt = s.owner ? (EN ? 'Owner build — unlocked on this device' : 'نسخة المالك — مفتوحة على الجهاز ده')
        : s.active ? (EN ? ('Active' + (s.exp ? ' until ' + new Date(s.exp).toLocaleDateString('en-GB') : ' with no limit'))
                       : ('مفعّلة' + (s.exp ? ' لحد ' + new Date(s.exp).toLocaleDateString('en-GB') : ' بدون حد')))
        : (EN ? ('Trial — ' + s.daysLeft + ' days left') : ('تجريبي — باقي ' + s.daysLeft + ' يوم'));
      var row = document.createElement('div');
      row.id = 'trial-row';
      row.className = 'st-row';
      row.innerHTML = '<span class="st-ic"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" ' +
        'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2"/>' +
        '<path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span>' +
        '<span class="st-txt"><span class="st-t">حالة النسخة</span><span class="st-s">' + txt + '</span></span>' +
        (s.locked ? '<a class="st-go" href="activate.html">تفعيل</a>' : '');
      host.appendChild(row);
    } catch (e) {}
  }
  /* الصفحة بتبني جسمها بعد التحميل، فبنحاول كذا مرة بدل مرة واحدة */
  function tryAbout(n) { paintAbout(); if (n > 0 && !document.getElementById('trial-row')) setTimeout(function () { tryAbout(n - 1); }, 500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { tryAbout(6); }, false);
  else tryAbout(6);

  /* التوليد بيتصدّر في نسخة المالك بس — في نسخة العميل الدالة نفسها مش موجودة
     أصلًا (بتتشال وقت البناء) */
  try { if (!OWNER) g.AYTrial.guard(); } catch (e) {}
})(window);
