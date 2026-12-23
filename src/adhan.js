/* The adhan: the prayer call at its time.
   One place decides which file, when it plays, and when it stops.

   * the nine recordings ship with the app under audio/, the same files the
     APK carries (assets/audio), so a web build and an installed build play the
     same voice from the same name;
   * the scheduler reads the prayer times the app already computes on the
     device (src/prayer.js) and plays once per prayer per day;
   * stopping is real: the file's own end, a hard cap of its length plus three
     seconds, the stop button, a second adhan starting, or leaving the page. */
(function (g) {
  'use strict';
  if (g.AYAdhan) return;

  var SET = 'aytv.settings.v1';
  var FIRED = 'aytv.adhan.fired.v1';

  /* names and lengths measured from the files themselves; no city or mosque is
     claimed that the recording does not carry */
  var MUEZZINS = [
    { k: 'm01', t: 'الشيخ علي ملا', sec: 243, f: 'audio/m01.mp3' },
    { k: 'm02', t: 'الشيخ عصام خان', sec: 224, f: 'audio/m02.mp3' },
    { k: 'm03', t: 'الشيخ يونس خوجه', sec: 334, f: 'audio/m03.mp3' },
    { k: 'm04', t: 'الشيخ سعيد فلاته', sec: 218, f: 'audio/m04.mp3' },
    { k: 'm05', t: 'الشيخ نايف', sec: 224, f: 'audio/m05.mp3' },
    { k: 'm06', t: 'الشيخ عبدالله بصنوي', sec: 199, f: 'audio/m06.mp3' },
    { k: 'm07', t: 'الشيخ سُنبُل', sec: 304, f: 'audio/m07.mp3' },
    { k: 'm08', t: 'الشيخ عبدالناصر حرك', sec: 216, f: 'audio/m08.mp3' },
    { k: 'm09', t: 'الشيخ محمد رفعت', sec: 252, f: 'audio/m09.mp3' }
  ];
  var PRAYERS = [
    { k: 'fajr', t: 'الفجر' }, { k: 'dhuhr', t: 'الظهر' }, { k: 'asr', t: 'العصر' },
    { k: 'maghrib', t: 'المغرب' }, { k: 'isha', t: 'العشاء' }
  ];

  function byKey(k) {
    for (var i = 0; i < MUEZZINS.length; i++) if (MUEZZINS[i].k === k) return MUEZZINS[i];
    return MUEZZINS[8];
  }
  function settings() {
    try { return JSON.parse(localStorage.getItem(SET)) || {}; } catch (e) { return {}; }
  }
  function volume() {
    var v = settings().wVol || 'm';
    return v === 'l' ? 0.45 : (v === 'h' ? 1 : 0.8);
  }
  function city() {
    var list = (g.AYPrayer && g.AYPrayer.cities) || [{ k: 'manzala', lat: 31.15, lng: 31.93 }];
    var want = settings().wCity, i;
    for (i = 0; i < list.length; i++) if (list[i].k === want) return list[i];
    return list[0];
  }

  /* ---------- once per prayer per day ---------- */
  function dayKey(d) {
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function firedRead() {
    try {
      var o = JSON.parse(localStorage.getItem(FIRED));
      if (o && o.d === dayKey(new Date())) return o.k || {};
    } catch (e) {}
    return {};
  }
  function firedMark(pk, when) {
    var o = { d: dayKey(when || new Date()), k: firedRead() };
    o.k[pk] = 1;
    try { localStorage.setItem(FIRED, JSON.stringify(o)); } catch (e) {}
  }

  /* ---------- the bar ---------- */
  var barEl = null, txtEl = null, btnEl = null, subEl = null;
  function buildBar() {
    if (barEl) return;
    var st = document.createElement('style');
    st.textContent = [
      '.adhan-bar{position:fixed;left:10px;right:10px;bottom:10px;z-index:95;display:flex;',
      'align-items:center;gap:10px;padding:10px 12px;border-radius:14px;direction:rtl;',
      'background:rgba(9,20,36,.96);border:1px solid rgba(111,185,255,.35);',
      'box-shadow:0 10px 30px rgba(0,0,0,.45);color:#EAF3FF;',
      'font:600 13px/1.35 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif}',
      '.adhan-bar[hidden]{display:none}',
      '.adhan-bar .ab-ic{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;',
      'background:rgba(111,185,255,.16);color:#6FB9FF;flex:0 0 auto}',
      '.adhan-bar .ab-txt{display:flex;flex-direction:column;min-width:0;flex:1 1 auto}',
      '.adhan-bar .ab-txt b{font-size:13.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.adhan-bar .ab-txt i{font-style:normal;font-size:11.5px;color:#9FB0C6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.adhan-bar button{flex:0 0 auto;height:32px;padding:0 14px;border-radius:999px;border:0;',
      'background:#6FB9FF;color:#06101F;font:800 12.5px/1 system-ui,sans-serif;cursor:pointer}',
      '.adhan-bar button.ab-stop{background:rgba(255,255,255,.12);color:#EAF3FF}',
      '.adh{position:fixed;inset:0;z-index:120;display:flex;align-items:center;justify-content:center;',
      'direction:rtl;background:radial-gradient(120% 90% at 50% 0%,#0d2b45 0%,#06101F 60%,#04080F 100%);',
      'color:#EAF3FF;font:600 14px/1.4 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif}',
      '.adh[hidden]{display:none}',
      '.adh-bg{position:absolute;inset:0;display:grid;place-items:end center;opacity:.28;pointer-events:none}',
      '.adh-bg svg{width:min(1100px,140%);height:auto}',
      '.adh-in{position:relative;display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;padding:24px}',
      '.adh-k{font-size:12px;letter-spacing:.18em;color:#8FB6DC;text-transform:uppercase}',
      '.adh-p{font-size:19px;font-weight:700;color:#CDE3FF}',
      '.adh-t{font-size:26px;font-weight:800}',
      '.adh-s{font-style:normal;font-size:14px;color:#9FB0C6}',
      '.adh-btns{display:flex;gap:10px;margin-top:8px}',
      '.adh-btns button{height:42px;padding:0 22px;border-radius:999px;border:0;cursor:pointer;',
      'font:800 14px/1 system-ui,sans-serif;background:#6FB9FF;color:#06101F}',
      '.adh-btns button.adh-2{background:rgba(255,255,255,.12);color:#EAF3FF}'
    ].join('');
    document.head.appendChild(st);

    barEl = document.createElement('div');
    barEl.id = 'adhan-bar';
    barEl.className = 'adhan-bar';
    barEl.setAttribute('role', 'status');
    barEl.hidden = true;
    barEl.innerHTML =
      '<span class="ab-ic"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" ' +
      'stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6z"/><path d="M10 19a2 2 0 0 0 4 0"/></svg></span>' +
      '<span class="ab-txt"><b id="ab-t"></b><i id="ab-s"></i></span>' +
      '<button type="button" id="ab-b"></button>';
    document.body.appendChild(barEl);
    /* a screen with the dock keeps its dock: the bar sits above it */
    if (document.querySelector('.dock')) barEl.style.bottom = 'calc(var(--h-dock, 76px) + 8px)';
    txtEl = barEl.querySelector('#ab-t');
    subEl = barEl.querySelector('#ab-s');
    btnEl = barEl.querySelector('#ab-b');
    btnEl.addEventListener('click', function () {
      if (cur && cur.blocked) { cur.blocked = false; try { el.play(); } catch (e) {} paintBar(); return; }
      stop();
    }, false);
  }
  function paintBar() {
    if (!barEl || !cur) return;
    barEl.hidden = false;
    txtEl.textContent = (cur.prayer ? 'الأذان — ' + cur.prayer : 'تجربة الأذان') + ' · ' + cur.name;
    subEl.textContent = cur.blocked ? 'المتصفح منع التشغيل لوحده — دوس تشغيل' : 'شغّال الآن';
    btnEl.textContent = cur.blocked ? 'تشغيل' : 'إيقاف';
    btnEl.className = cur.blocked ? '' : 'ab-stop';
  }
  function hideBar() { if (barEl) barEl.hidden = true; }

  /* ---------- play / stop ---------- */
  var el = null, cur = null, cap = 0;

  /* شاشة أذان كاملة (بند ٩٩): صورة مسجد مرسومة + المؤذن + الصلاة،
     وزرار إيقاف وزرار إعدادات. مفيش صورة فوتوغرافية مدّعية إنها مكان حقيقي. */
  var scrEl = null, scrT = null, scrS = null, scrP = null;
  var MOSQUE = '<svg viewBox="0 0 1200 420" fill="none" stroke="currentColor" stroke-width="3" ' +
    'stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M60 420V250h70V420M1070 420V250h70V420"/>' +
    '<path d="M95 250c-14-10-14-30 0-40M1105 250c14-10 14-30 0-40"/>' +
    '<path d="M200 420V300c0-70 60-110 140-110s140 40 140 110v120"/>' +
    '<path d="M340 190c-40-26-40-70 0-96 40 26 40 70 0 96z"/>' +
    '<path d="M360 70v-26M320 44h80"/>' +
    '<path d="M560 420V330c0-46 40-74 90-74s90 28 90 74v90"/>' +
    '<path d="M650 256c-26-18-26-48 0-66 26 18 26 48 0 66z"/>' +
    '<path d="M780 420V330c0-46 40-74 90-74s90 28 90 74v90"/>' +
    '<path d="M870 256c-26-18-26-48 0-66 26 18 26 48 0 66z"/>' +
    '<path d="M0 420h1200"/>' +
    '<path d="M300 420v-60a40 40 0 0 1 80 0v60M600 420v-50a30 30 0 0 1 60 0v50M820 420v-50a30 30 0 0 1 60 0v50"/></svg>';
  function buildScreen() {
    if (scrEl) return;
    scrEl = document.createElement('div');
    scrEl.id = 'adhan-screen';
    scrEl.className = 'adh';
    scrEl.setAttribute('role', 'dialog');
    scrEl.setAttribute('aria-modal', 'true');
    scrEl.hidden = true;
    scrEl.innerHTML = '<div class="adh-bg">' + MOSQUE + '</div>' +
      '<div class="adh-in"><span class="adh-k">' + (g.__ayT ? g.__ayT('الأذان') : 'الأذان') + '</span>' +
      '<b class="adh-p" id="adh-p"></b>' +
      '<b class="adh-t" id="adh-t"></b><i class="adh-s" id="adh-s"></i>' +
      '<div class="adh-btns"><button type="button" id="adh-stop">' + (g.__ayT ? g.__ayT('إيقاف') : 'إيقاف') + '</button>' +
      '<button type="button" class="adh-2" id="adh-set">' + (g.__ayT ? g.__ayT('إعدادات الأذان') : 'إعدادات الأذان') + '</button></div></div>';
    document.body.appendChild(scrEl);
    scrT = document.getElementById('adh-t');
    scrS = document.getElementById('adh-s');
    scrP = document.getElementById('adh-p');
    document.getElementById('adh-stop').addEventListener('click', function () { stop(); }, false);
    document.getElementById('adh-set').addEventListener('click', function () {
      stop();
      location.href = 'w_sound.html';
    }, false);
  }
  function showScreen(name, prayer) {
    buildScreen();
    var T = function (x) { return g.__ayT ? g.__ayT(x) : x; };
    /* السطر اللي فوق: الصلاة نفسها. يوم الجمعة الظهر بيبقى «الجمعة» */
    var line = '';
    if (prayer) {
      var pn = prayer;
      if (String(prayer) === 'الظهر') {
        try { if (new Date().getDay() === 5) pn = 'الجمعة'; } catch (e) {}
      }
      line = T('حان الآن موعد أذان') + ' ' + T(pn);
    } else {
      line = T('تجربة الأذان');
    }
    if (scrP) scrP.textContent = line;
    if (scrT) scrT.textContent = name || '';
    /* اسم الصلاة مكتوب في السطر اللي فوق، فمش بنكرره تحته */
    if (scrS) scrS.textContent = '';
    scrEl.hidden = false;
    if (barEl) barEl.hidden = true;
  }
  function hideScreen() {
    if (scrEl) scrEl.hidden = true;
    if (barEl) barEl.hidden = true;
  }

  function play(key, prayer) {
    var m = byKey(key);
    stop();
    buildBar();
    el = new Audio();
    el.id = 'adhan-audio';
    el.preload = 'auto';
    el.src = m.f;
    el.volume = volume();
    document.body.appendChild(el);
    cur = { key: m.k, name: m.t, prayer: prayer || '', src: m.f, at: Date.now(), blocked: false };
    showScreen(m.t, prayer || '');
    var me = el;
    me.addEventListener('ended', function () { if (el === me) stop(); }, false);
    me.addEventListener('error', function () {
      if (el !== me || !cur) return;
      cur.blocked = true;
      cur.failed = true;
      if (subEl) subEl.textContent = 'مش قادر أحمّل ملف الأذان';
      if (btnEl) { btnEl.textContent = 'إيقاف'; btnEl.className = 'ab-stop'; }
    }, false);
    var pr = el.play();
    if (pr && pr.catch) pr.catch(function () { if (cur) { cur.blocked = true; paintBar(); } });
    cap = setTimeout(function () { stop(); }, (m.sec + 3) * 1000);
    paintBar();
    return cur;
  }

  function stop() {
    if (cap) { clearTimeout(cap); cap = 0; }
    if (el) {
      try { el.pause(); } catch (e) {}
      try { el.removeAttribute('src'); } catch (e) {}
      try { if (el.load) el.load(); } catch (e) {}
      if (el.parentNode) el.parentNode.removeChild(el);
    }
    el = null;
    cur = null;
    hideBar();
    hideScreen();
  }

  /* ---------- the schedule ---------- */
  function tick(now) {
    now = now || new Date();
    var s = settings();
    if (s.wAdhan === 'off') return null;
    if (el) return null;
    if (!g.AYPrayer || !g.AYPrayer.times) return null;
    var c = city();
    var t;
    try { t = g.AYPrayer.times(now, c.lat, c.lng, 'egypt'); } catch (e) { return null; }
    var done = firedRead(), i;
    for (i = 0; i < PRAYERS.length; i++) {
      var p = PRAYERS[i], at = t[p.k];
      if (!at || at.h == null) continue;
      var when = new Date(now.getFullYear(), now.getMonth(), now.getDate(), at.h, at.m, 0, 0);
      var diff = now.getTime() - when.getTime();
      if (diff >= 0 && diff <= 90000 && !done[p.k]) {
        firedMark(p.k, now);
        play(s.wMuezzin || 'm09', p.t);
        return p.k;
      }
    }
    return null;
  }

  function start() {
    if (start.timer) return;
    start.timer = setInterval(function () { tick(new Date()); }, 20000);
    setTimeout(function () { tick(new Date()); }, 1500);
  }
  start();
  g.addEventListener('pagehide', function () { stop(); }, false);

  g.AYAdhan = {
    MUEZZINS: MUEZZINS,
    PRAYERS: PRAYERS,
    play: function (key) { return play(key, ''); },
    /* preview(key, prayerLabel): التشغيل التجريبي؛ ولو جاله اسم صلاة بيعرضه
       في سطر «حان الآن موعد أذان …» — نفس المسار اللي بيستخدمه المؤقّت */
    preview: function (key, prayerLabel) { return play(key || settings().wMuezzin || 'm09', prayerLabel || ''); },
    stop: stop,
    tick: tick,
    volume: volume,
    state: function () {
      return {
        playing: !!(el && !el.paused), blocked: !!(cur && cur.blocked),
        key: cur ? cur.key : '', name: cur ? cur.name : '', prayer: cur ? cur.prayer : '',
        src: cur ? cur.src : '', volume: el ? el.volume : 0,
        elapsed: el ? Math.round(el.currentTime * 10) / 10 : 0,
        fired: firedRead()
      };
    }
  };
})(window);
