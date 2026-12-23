/* Worship section: hub, prayer times, Quran, Quran radio, and the three
   worship settings pages. Data is local and static for now; nothing here
   needs a network call, so it works offline. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl) { location.replace('index.html'); return; }

  window.AYShell.init('worship');
  var arNum = window.AYShell.arNum;
  var PAGE = document.body.getAttribute('data-page');

  /* prayer times come from the device: src/prayer.js, offline */
  var SET = 'aytv.settings.v1';

  function settings() {
    try { return JSON.parse(localStorage.getItem(SET)) || {}; } catch (e) { return {}; }
  }
  function saveSettings(o) {
    try { localStorage.setItem(SET, JSON.stringify(o)); } catch (e) {}
  }
  function city() {
    var list = window.AYPrayer.cities, k = settings().wCity, i;
    for (i = 0; i < list.length; i++) if (list[i].k === k) return list[i];
    return list[0];
  }
  function prayerList() {
    var c = city();
    var t = window.AYPrayer.times(new Date(), c.lat, c.lng, 'egypt');
    return [
      { k: 'fajr', t: 'الفجر', at: t.fajr.text, ampm: t.fajr.ampm },
      { k: 'sun', t: 'الشروق', at: t.sunrise.text, ampm: t.sunrise.ampm },
      { k: 'dhuhr', t: 'الظهر', at: t.dhuhr.text, ampm: t.dhuhr.ampm },
      { k: 'asr', t: 'العصر', at: t.asr.text, ampm: t.asr.ampm },
      { k: 'maghrib', t: 'المغرب', at: t.maghrib.text, ampm: t.maghrib.ampm },
      { k: 'isha', t: 'العشاء', at: t.isha.text, ampm: t.isha.ampm }
    ];
  }
  var PRAYERS = prayerList();

  var SURAHS = [
    { n: 1, t: 'الفاتحة', a: 'مكية', v: 7 },
    { n: 2, t: 'البقرة', a: 'مدنية', v: 286 },
    { n: 3, t: 'آل عمران', a: 'مدنية', v: 200 },
    { n: 18, t: 'الكهف', a: 'مكية', v: 110 },
    { n: 36, t: 'يس', a: 'مكية', v: 83 },
    { n: 55, t: 'الرحمن', a: 'مدنية', v: 78 },
    { n: 67, t: 'الملك', a: 'مكية', v: 30 },
    { n: 112, t: 'الإخلاص', a: 'مكية', v: 4 }
  ];

  /* بند ١٠١: محطات حقيقية. كل لينك اتفحص (HTTP 200 + نوع المحتوى صوت) —
     تاريخ الفحص مكتوب في BUILD-LOG، وأي محطة تقع وقت التشغيل بنقول وننقل
     للي بعدها بدل ما التطبيق يعلّق. */
  function EN() { return window.__ayLang === 'en'; }
  /* الترتيب مقصود: محطات https الأول (بتشتغل على أي استضافة)، وإذاعة
     القرآن الكريم في الآخر لأن بثّها بيتحوّل على http — على صفحة https
     المتصفح ممكن يحجب الصوت، فمش بنخليها الافتراضية. */
  var RADIO = [
    { t: 'راديو القرآن — تلاوات', en: 'Quran Radio — recitations', s: 'تلاوات متتابعة', sEn: 'Continuous recitations', u: 'https://qurango.net/radio/tarateel' },
    { t: 'المصحف المجوّد', en: 'Mujawwad Quran', s: 'تلاوة مجوّدة', sEn: 'Mujawwad recitation', u: 'https://qurango.net/radio/abdulbasit_abdulsamad_mojawwad' },
    { t: 'تلاوة مشاري العفاسي', en: 'Mishary Alafasy', s: 'مرتّل', sEn: 'Murattal', u: 'https://qurango.net/radio/mishary_alafasi' },
    { t: 'إذاعة القرآن الكريم', en: 'Egyptian Quran Radio', s: 'بث مباشر من القاهرة', sEn: 'Live from Cairo', u: 'https://stream.radiojar.com/8s5u5tpdtwzuv' }
  ];

  function ic(p, w) {
    return '<svg viewBox="0 0 24 24" width="' + (w || 18) + '" height="' + (w || 18) + '" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  }

  /* ---------- prayer times ---------- */
  function nowMin() {
    var d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }
  function toMin(hhmm) {
    var p = hhmm.split(':');
    return Number(p[0]) * 60 + Number(p[1]);
  }
  function nextPrayer() {
    PRAYERS = prayerList();
    var n = nowMin(), i;
    for (i = 0; i < PRAYERS.length; i++) {
      if (toMin(PRAYERS[i].at) > n) return { p: PRAYERS[i], next: true, left: toMin(PRAYERS[i].at) - n };
    }
    return { p: PRAYERS[0], next: true, left: 1440 - n + toMin(PRAYERS[0].at), tomorrow: true };
  }
  /* Arabic counts: 1 ساعة · 2 ساعتان · 3-10 ساعات · 11+ ساعة */
  function unit(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return arNum(n) + ' ' + few;
    return arNum(n) + ' ' + many;
  }
  function leftText(m) {
    var h = Math.floor(m / 60), mm = m % 60;
    if (isEn()) {
      var bits = [];
      if (h > 0) bits.push(h + (h === 1 ? ' hour' : ' hours'));
      bits.push(mm + (mm === 1 ? ' minute' : ' minutes'));
      return bits.join(' and ');
    }
    var parts = [];
    if (h > 0) parts.push(unit(h, 'ساعة', 'ساعتان', 'ساعات', 'ساعة'));
    parts.push(unit(mm, 'دقيقة', 'دقيقتان', 'دقائق', 'دقيقة'));
    return parts.join(' و');
  }

  /* واجهة الصفحات الدينية تترجم، والمحتوى (أسماء السور والقرّاء والإذاعات
     والمدن) بيفضل عربي. المفتاح هو النص العربي، ولو ناقص بيرجع العربي. */
  function T(x) {
    var s0 = String(x == null ? '' : x);
    if (!s0) return '';
    try { if (window.AYL) return window.AYL(s0) || s0; } catch (e) {}
    return s0;
  }
  function isEn() { return window.__ayLang === 'en'; }

  function renderHub() {
    var nx = nextPrayer();
    $('#w-next-name').textContent = (isEn() ? T(nx.p.t) : nx.p.t) + (nx.tomorrow ? (isEn() ? ' (tomorrow)' : ' (بكرة)') : '');
    $('#w-next-time').textContent = arNum(nx.p.at) + ' ' + nx.p.ampm;
    $('#w-next-left').textContent = (isEn() ? '' : 'باقي ') + leftText(nx.left);

    var cards = [
      { t: 'القرآن الكريم', s: 'قراءة وتلاوة', go: 'w_quran', ic: '<path d="M5 5h6a2 2 0 0 1 2 2v12H5zM19 5h-4a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h4z"/>' },
      { t: 'راديو القرآن', s: 'بث مباشر', go: 'w_radio', ic: '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="m7 9 9-4"/><circle cx="8" cy="14.5" r="2.2"/>' },
      { t: 'مواقيت الصلاة', s: 'بموقعك', go: 'w_times', ic: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4.5l3 1.8"/>' },
      { t: 'الأذكار', s: 'صباح ومساء وبعد الصلاة', go: 'adhkar', ic: '<path d="M12 3v18M8 21h8M9 10a3 3 0 0 1 6 0v11"/>' },
      { t: 'الأدعية', s: 'أدعية مأثورة', go: 'dua', ic: '<path d="M4 6h7a2 2 0 0 1 2 2v11a2 2 0 0 0-2-2H4zM20 6h-5a2 2 0 0 0-2 2v11a2 2 0 0 1 2-2h5z"/>' },
      { t: 'القبلة', s: 'اتجاه الكعبة', go: 'qibla', ic: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5v9M12 7.5 9.5 11M12 7.5 14.5 11"/><circle cx="12" cy="12" r="1.4"/>' }
    ];
    var h = '', i;
    for (i = 0; i < cards.length; i++) {
      var soon = cards[i].go === 'adhkar' || cards[i].go === 'dua';
      h += '<button class="w-card' + (soon ? ' is-soon' : '') + '" type="button" data-go="' + cards[i].go + '">' +
        '<span class="w-card-ic">' + ic(cards[i].ic, 20) + '</span>' +
        '<span class="w-card-t">' + T(cards[i].t) + (soon ? '<span class="w-soon">' + T('لسه مش جاهز') + '</span>' : '') + '</span>' +
        '<span class="w-card-s">' + T(cards[i].s) + '</span></button>';
    }
    var extra = [
      { go: 'w_display', t: 'العرض', s: 'خط المصحف', ic: '<path d="M5 6h14M12 6v13M9 19h6"/>' },
      { go: 'w_sound', t: 'الصوت', s: 'الأذان والتلاوة', ic: '<path d="M11 5 6.5 9H4v6h2.5L11 19zM15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>' },
      { go: 'w_net', t: 'الشبكة', s: 'التحميل', ic: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.5 2.4 2.5 13.6 0 16M12 4c-2.5 2.4-2.5 13.6 0 16"/>' }
    ];
    h += '</div><div class="w-set">';
    for (i = 0; i < extra.length; i++) {
      h += '<button class="w-set-row" type="button" data-go="' + extra[i].go + '">' +
        '<span class="w-set-ic">' + ic(extra[i].ic, 16) + '</span>' +
        '<span class="w-set-txt"><span class="w-set-t">' + extra[i].t + '</span>' +
        '<span class="w-set-s">' + extra[i].s + '</span></span>' +
        '<span class="w-set-arrow"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" ' +
        'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></span></button>';
    }
    h += '</div>';
    $('#w-cards').innerHTML = h;
  }

  /* بند ١٠٢: القبلة بالأرقام — زاوية من الشمال محسوبة من إحداثيات المدينة.
     مفيش بوصلة حيّة ولا إدّعاء إن الموبايل عارف اتجاهه. */
  var KAABA = { lat: 21.4225, lng: 39.8262 };
  function qiblaBearing(lat, lng) {
    var R = Math.PI / 180;
    var dLng = (KAABA.lng - lng) * R;
    var la1 = lat * R, la2 = KAABA.lat * R;
    var y = Math.sin(dLng) * Math.cos(la2);
    var x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLng);
    var b = Math.atan2(y, x) / R;
    return (b + 360) % 360;
  }
  function renderQibla() {
    var box = document.getElementById('w-qibla');
    if (!box) return;
    var c = null;
    try { c = city(); } catch (e) { c = null; }
    var ok = c && typeof c.lat === 'number' && typeof c.lng === 'number';
    var deg = ok ? qiblaBearing(c.lat, c.lng) : null;
    var txt = ok ? (isEn() ? Math.round(deg) + '° from north' : arNum(Math.round(deg)) + '° من الشمال') : '—';
    box.innerHTML =
      '<h3 class="w-qibla-h">' + T('القبلة') + '</h3>' +
      '<div class="w-dial"><span class="w-dial-n">' + T('ش') + '</span>' +
      '<span class="w-dial-arrow"' + (ok ? ' style="transform:rotate(' + deg.toFixed(1) + 'deg)"' : '') + '>' +
      '<svg viewBox="0 0 24 24" width="46" height="46" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M12 20V5"/><path d="M12 5 7.5 10"/><path d="M12 5l4.5 5"/></svg></span></div>' +
      '<p class="w-qibla-deg">' + txt + '</p>' +
      '<p class="w-qibla-hint">' + (ok ? T('وجّه الموبايل بالشمال — السهم بيشاور على القبلة') : T('مفيش إحداثيات — اختار مدينة الأول')) + '</p>';
  }

  function renderTimes() {
    var nx = nextPrayer(), h = '', i;
    for (i = 0; i < PRAYERS.length; i++) {
      var p = PRAYERS[i], isNext = p.k === nx.p.k;
      h += '<div class="w-pray' + (isNext ? ' is-next' : '') + '">' +
        '<span class="w-pray-t">' + p.t + '</span>' +
        '<span class="w-pray-at">' + arNum(p.at) + ' <span class="w-pray-ap">' + p.ampm + '</span></span>' +
        (isNext ? '<span class="w-pray-chip">الجاية</span>' : '') + '</div>';
    }
    $('#w-prays').innerHTML = h;
    $('#w-left').textContent = (isEn() ? leftText(nx.left) + ' until ' : 'باقي ' + leftText(nx.left) + ' على ') + T(nx.p.t);
    var chips = '', list = window.AYPrayer.cities, i2;
    for (i2 = 0; i2 < list.length; i2++) {
      chips += '<button class="w-chip' + (list[i2].k === city().k ? ' is-on' : '') +
        '" type="button" data-city="' + list[i2].k + '">' + list[i2].t + '</button>';
    }
    $('#w-city').innerHTML = chips;
    renderQibla();
  }

  /* The surah list comes from the text that ships inside the app: all 114 of
     them. A hand-written shortlist leaves most of the book unreachable, so the
     list is derived from the same data the reader reads. */
  var QSURAHS = (function () {
    var q = window.QURAN_UTHMANI, out = [], i, s;
    if (q && q.surahs && q.surahs.length) {
      for (i = 0; i < q.surahs.length; i++) {
        s = q.surahs[i];
        out.push({ n: s.n, t: s.name, a: s.type === 'Medinan' ? 'مدنية' : 'مكية', v: s.ayahs_count });
      }
      return out;
    }
    return SURAHS;
  })();

  /* the app's rule for digits: English numerals, so they match the reader */
  function num(n) { return String(n).replace(/[0-9]/g, function (d) { return String(d); }); }

  /* matching ignores the marks and the alef/ya/ta forms people type */
  function plain(s) {
    return String(s).replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
      .replace(/\s+/g, '');
  }

  /* فهرس الآيات للبحث: بيتبني مرة واحدة وقت أول بحث، والنص الأصلي مايتغيّرش */
  var AIDX = null;
  function ayahIndex() {
    if (AIDX) return AIDX;
    var q = window.QURAN_UTHMANI, out = [], i, j, s, a;
    if (q && q.surahs) {
      for (i = 0; i < q.surahs.length; i++) {
        s = q.surahs[i];
        for (j = 0; j < s.ayahs.length; j++) {
          a = s.ayahs[j];
          out.push({ s: s.n, sn: s.name, a: a.n, p: plain(a.t), t: String(a.t) });
        }
      }
    }
    AIDX = out;
    return out;
  }

  function esc(t) {
    return String(t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* مقتطف من الآية حوالين الكلمة اللي اتكتبت، عشان المستخدم يشوف مكانها */
  function snippet(ayah, term) {
    var t = ayah.t, at = -1, i, k;
    /* البحث في النص المخفّف مش هيبين مكان الكلمة في الأصل، فبندور على أول
       كلمة من النص اللي فيها حروف البحث */
    var words = t.split(/\s+/);
    for (i = 0; i < words.length && at < 0; i++) {
      if (plain(words[i]).indexOf(term) > -1) {
        at = i;
        break;
      }
    }
    if (at < 0) return t.length > 90 ? t.slice(0, 90) + '…' : t;
    var from = Math.max(0, at - 3), to = Math.min(words.length, at + 6);
    var pre = from > 0 ? '… ' : '', post = to < words.length ? ' …' : '';
    k = words.slice(from, to).join(' ');
    return pre + k + post;
  }

  var QPOS = 'aytv.qpos.v1';

  /* «كمّل من»: آخر موضع قراءة سجّله القارئ نفسه */
  function renderResume() {
    var host = $('#w-resume');
    if (!host) return;
    var p = null;
    try { p = JSON.parse(localStorage.getItem(QPOS) || 'null'); } catch (e) { p = null; }
    if (!p || !p.s || !p.a) { host.innerHTML = ''; host.style.display = 'none'; return; }
    host.style.display = '';
    host.innerHTML = '<button class="w-resume" type="button" data-ayah="' + p.s + ':' + p.a + '">' +
      '<span class="w-resume-ic">' + ic('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 5.5v15"/>', 17) + '</span>' +
      '<span class="w-resume-txt"><span class="w-resume-t">' + (isEn() ? 'Continue from Surah ' : 'كمّل من سورة ') + esc(p.name || '') + '</span>' +
      '<span class="w-resume-s">' + (isEn() ? 'Verse ' : 'آية ') + num(p.a) + (isEn() ? ' · last read' : ' · آخر ما قرأت') + '</span></span>' +
      '<span class="w-row-arrow">' + ic('<path d="M15 5l-7 7 7 7"/>', 14) + '</span></button>';
  }

  function renderQuran() {
    var box = $('#w-qsearch'), term = box ? plain(box.value) : '';
    var h = '', i, s, shown = 0;
    for (i = 0; i < QSURAHS.length; i++) {
      s = QSURAHS[i];
      if (term && plain(s.t).indexOf(term) < 0 && String(s.n).indexOf(term) < 0) continue;
      shown++;
      h += '<button class="w-row" type="button" data-sura="' + s.n + '">' +
        '<span class="w-num">' + num(s.n) + '</span>' +
        '<span class="w-row-txt"><span class="w-row-t">' + (isEn() ? 'Surah ' : 'سورة ') + s.t + '</span>' +
        '<span class="w-row-s">' + (isEn() ? (s.a === 'مدنية' ? 'Medinan' : 'Meccan') : s.a) + ' · ' + num(s.v) + (isEn() ? ' verses' : ' آية') + '</span></span>' +
        '<span class="w-row-arrow">' + ic('<path d="M15 5l-7 7 7 7"/>', 14) + '</span></button>';
    }
    if (!shown) h = term ? '' : '<p class="w-notice">' + T('لا توجد سورة بهذا الاسم أو الرقم.') + '</p>';

    /* البحث في نص الآيات: بيبدأ من ٣ حروف عشان كل حرفين هيرجّعوا مئات */
    var hits = 0, cap = 40;
    if (term && term.length >= 3) {
      var idx = ayahIndex(), i2, ay, rows = '';
      for (i2 = 0; i2 < idx.length; i2++) {
        ay = idx[i2];
        if (ay.p.indexOf(term) < 0) continue;
        hits++;
        if (hits > cap) continue;
        rows += '<button class="w-row w-row-ayah" type="button" data-ayah="' + ay.s + ':' + ay.a + '">' +
          '<span class="w-num">' + num(ay.a) + '</span>' +
          '<span class="w-row-txt"><span class="w-row-t">سورة ' + esc(ay.sn) + ' · آية ' + num(ay.a) + '</span>' +
          '<span class="w-row-s w-ayah-s">' + esc(snippet(ay, term)) + '</span></span>' +
          '<span class="w-row-arrow">' + ic('<path d="M15 5l-7 7 7 7"/>', 14) + '</span></button>';
      }
      if (hits) {
        h += '<p class="w-sec">في الآيات · <bdi dir="ltr">' + num(hits) + '</bdi>' +
          (hits > cap ? ' نتيجة، أول <bdi dir="ltr">' + num(cap) + '</bdi>' : ' نتيجة') + '</p>' + rows;
      }
    }
    if (!shown && !hits && term) h = '<p class="w-notice">مفيش سورة ولا آية فيها «' + esc(box.value.trim()) + '».</p>';
    $('#w-list').innerHTML = h;
    var c = $('#w-count');
    if (c) c.innerHTML = term ? 'عرض <bdi dir="ltr">' + shown + '</bdi> من <bdi dir="ltr">' + QSURAHS.length + '</bdi> سورة' +
      (hits ? ' · <bdi dir="ltr">' + num(hits) + '</bdi> آية' : '') : '';
  }

  /* مشغّل الراديو: عنصر صوت واحد، محطة واحدة في المرة. لو المحطة وقعت:
     رسالة قصيرة والانتقال للي بعدها — مفيش تعليق ومفيش شاشة ميتة. */
  var rEl = null, RADIO_ON = -1, rTries = 0, rAuto = 0, rMsgText = '';
  function radioStop() {
    if (rEl) {
      try { rEl.pause(); } catch (e) {}
      try { rEl.removeAttribute('src'); rEl.load(); } catch (e) {}
      try { if (rEl.parentNode) rEl.parentNode.removeChild(rEl); } catch (e) {}
      rEl = null;
    }
    RADIO_ON = -1;
  }
  /* الرسالة بتتحفظ في متغيّر، لأن إعادة رسم القايمة بتعمل عنصر جديد —
     الرسالة اللي بتتحط على عنصر قديم بتضيع مع الرسم */
  function radioMsg(t) {
    rMsgText = t || '';
    var m = document.getElementById('w-radio-msg');
    if (!m) return;
    m.textContent = rMsgText;
    m.hidden = !rMsgText;
  }
  function radioPlay(i) {
    var r = RADIO[i];
    if (!r || !r.u) return;
    radioStop();
    RADIO_ON = i;
    rEl = new Audio();
    rEl.id = 'w-radio-audio';
    rEl.preload = 'none';
    rEl.src = r.u;
    document.body.appendChild(rEl);
    rEl.addEventListener('error', function () {
      if (RADIO_ON !== i) return;
      var nx = (i + 1) % RADIO.length;
      rTries++;
      rAuto = 1;
      renderRadio();
      radioMsg('المحطة مش بترد — بننقلك للتالية');
      if (rTries < RADIO.length) setTimeout(function () { radioPlay(nx); }, 700);
      else { radioStop(); renderRadio(); radioMsg('كل المحطات مش بترد دلوقتي — جرّب تاني بعد شوية'); }
      return;
    }, false);
    var pr = rEl.play();
    if (pr && pr.catch) pr.catch(function () {
      /* المحطة اللي وقعت بترمي هنا كمان — بنسيب رسالة الوقوع هي اللي تظهر */
      if (RADIO_ON !== i || rMsgText) return;
      radioMsg('دوس مرة كمان عشان الصوت يشتغل');
    });
    renderRadio();
    /* لو جاي من محطة وقعت، سيب رسالتها ظاهرة شوية بدل ما تختفي فورًا */
    if (rAuto) { rAuto = 0; setTimeout(function () { radioMsg(''); }, 6000); }
    else radioMsg('');
  }

  function renderRadio() {
    var h = '<p class="w-notice" id="w-radio-msg"' + (rMsgText ? '' : ' hidden') + '>' + rMsgText + '</p>', i;
    for (i = 0; i < RADIO.length; i++) {
      var r = RADIO[i];
      var playing = RADIO_ON === i;
      h += '<button class="w-row w-station' + (playing ? ' is-on' : '') + '" type="button" data-st="' + i + '">' +
        '<span class="w-eq"><i></i><i></i><i></i></span>' +
        '<span class="w-row-txt"><span class="w-row-t">' + (EN() && r.en ? r.en : r.t) + '</span>' +
        '<span class="w-row-s">' + (EN() && r.sEn ? r.sEn : r.s) + '</span></span>' +
        '<span class="w-play">' + ic(playing ? '<rect x="7" y="5" width="3.5" height="14"/><rect x="13.5" y="5" width="3.5" height="14"/>' : '<path d="M8 5.5v13l11-6.5z"/>', 16) + '</span></button>';
    }
    $('#w-list').innerHTML = h;
  }


  /* ---- worship settings pages: display / sound / network ----
     The display page writes the same keys the Quran reader reads (qFont,
     qFace, qNight), so those three really work. Everything that would save a
     key nothing reads is marked soon and saves nothing. */
  var OPTS = {
    display: [
      { t: 'حجم خط المصحف', k: 'qFont', def: 'md', o: [{ k: 'sm', t: 'صغير' }, { k: 'md', t: 'وسط' }, { k: 'lg', t: 'كبير' }] },
      { t: 'نوع الخط', k: 'qFace', def: 'o', o: [{ k: 'o', t: 'عثماني' }, { k: 'n', t: 'نسخ' }] },
      { t: 'سطوع شاشة المصحف', k: 'wBright', soon: 1, def: 'm', o: [{ k: 'l', t: 'خفيف' }, { k: 'm', t: 'متوسط' }, { k: 'h', t: 'عالي' }] },
      { t: 'وضع ليلي للمصحف', k: 'qNight', type: 'sw', def: 'on' }
    ],
    sound: [
      { t: 'الأذان', s: 'يشتغل لوحده مع دخول الوقت', k: 'wAdhan', type: 'sw', def: 'on' },
      { t: 'المؤذن', s: 'تسعة ملفات مرفقة مع التطبيق', k: 'wMuezzin', def: 'm09', o: muezzinOpts() },
      { t: 'مستوى صوت الأذان', k: 'wVol', def: 'm', o: [{ k: 'l', t: 'منخفض' }, { k: 'm', t: 'متوسط' }, { k: 'h', t: 'عالي' }] },
      { t: 'اسمع الأذان', s: 'يشغّل المؤذن المختار للتجربة', type: 'btn', act: 'preview' },
      { t: 'صوت التلاوة', k: 'wVoice', soon: 1, def: 'husary', o: [{ k: 'husary', t: 'الحصري' }, { k: 'minshawi', t: 'المنشاوي' }, { k: 'basit', t: 'عبد الباسط' }] },
      { t: 'تلاوة بعد الأذان', s: 'دقيقتين تلاوة', k: 'wAfter', soon: 1, type: 'sw', def: 'off' }
    ],
    net: [
      { t: 'التحميل على الواي فاي فقط', s: 'لا يستهلك باقة الهاتف', k: 'wWifi', soon: 1, type: 'sw', def: 'on' },
      { t: 'جودة التحميل', k: 'wQ', soon: 1, def: 'm', o: [{ k: 'l', t: 'منخفضة' }, { k: 'm', t: 'متوسطة' }, { k: 'h', t: 'عالية' }] },
      { t: 'المحمّل من التلاوات', s: 'لا توجد تلاوات محمّلة بعد', k: 'wSize', soon: 1, type: 'info', v: '—' }
    ]
  };

  /* the nine recordings live in src/adhan.js, next to the code that plays them:
     one list, so a name on this page is always a file that exists */
  function muezzinOpts() {
    var m = (window.AYAdhan && window.AYAdhan.MUEZZINS) || [], out = [], i;
    for (i = 0; i < m.length; i++) out.push({ k: m[i].k, t: m[i].t });
    return out;
  }

  function renderOpts(which) {
    var defs = OPTS[which], st = settings(), h = '', i, j;
    for (i = 0; i < defs.length; i++) {
      var d = defs[i], cur = st[d.k] || d.def, soon = !!d.soon, at = soon ? ' data-soon="1"' : '';
      if (d.type === 'sw') {
        h += '<div class="w-set"><button class="w-set-row' + (soon ? ' is-soon' : '') + '" type="button" data-sw="' + d.k + '"' + at + '>' +
          '<span class="w-set-txt"><span class="w-set-t">' + d.t + '</span>' +
          (soon ? '<span class="st-soon">لسه مش جاهز</span>' : '') +
          (d.s ? '<span class="w-set-s">' + d.s + '</span>' : '') + '</span>' +
          '<span class="st-sw' + (!soon && cur === 'on' ? ' is-on' : '') + '"></span></button></div>';
        continue;
      }
      if (d.type === 'btn') {
        h += '<div class="w-set"><button class="w-set-row" type="button" data-act="' + d.act + '">' +
          '<span class="w-set-txt"><span class="w-set-t">' + d.t + '</span>' +
          (d.s ? '<span class="w-set-s">' + d.s + '</span>' : '') + '</span>' +
          '<span class="w-play">' + ic('<path d="M8 5.5v13l11-6.5z"/>', 16) + '</span></button></div>';
        continue;
      }
      if (d.type === 'info') {
        h += '<div class="w-set"><div class="w-set-row' + (soon ? ' is-soon' : '') + '"><span class="w-set-txt"><span class="w-set-t">' + d.t + '</span>' +
          (soon ? '<span class="st-soon">لسه مش جاهز</span>' : '') +
          '<span class="w-set-s">' + d.s + '</span></span><span class="w-opt-v">' + d.v + '</span></div></div>';
        continue;
      }
      h += '<div class="w-opt' + (soon ? ' is-soon' : '') + '"><div class="w-opt-h">' + d.t +
        (soon ? '<span class="st-soon">لسه مش جاهز</span>' : '') + '</div><div class="w-opt-c">';
      for (j = 0; j < d.o.length; j++) {
        h += '<button class="w-chip' + (!soon && d.o[j].k === cur ? ' is-on' : '') + '" type="button" data-opt="' + d.k +
          '" data-val="' + d.o[j].k + '"' + at + '>' + d.o[j].t + '</button>';
      }
      h += '</div></div>';
    }
    $('#w-main').innerHTML = h;
  }

  if (PAGE === 'display') renderOpts('display');
  if (PAGE === 'sound') renderOpts('sound');
  if (PAGE === 'net') renderOpts('net');

  if (PAGE === 'hub') renderHub();
  if (PAGE === 'times') renderTimes();
  if (PAGE === 'quran') {
    renderQuran();
    renderResume();
  on($('#w-qsearch'), 'input', renderQuran);
    on($('#w-qsearch'), 'search', renderQuran);
  }
  if (PAGE === 'radio') renderRadio();

  on($('#w-back'), 'click', function () {
    if (history.length > 1) history.back(); else location.href = 'home.html';
  });

  on($('#w-city'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !t.getAttribute('data-city')) t = t.parentNode;
    if (!t || t === this) return;
    var st = settings();
    st.wCity = t.getAttribute('data-city');
    saveSettings(st);
    renderTimes();
  });

  var body = $('#w-main');
  if (body) on(body, 'click', function (e) {
    var t = e.target;
    while (t && t !== body && !t.getAttribute('data-go') && !t.getAttribute('data-sura') && !t.getAttribute('data-ayah') && !t.getAttribute('data-st')) t = t.parentNode;
    if (!t || t === body) return;
    var go = t.getAttribute('data-go');
    if (go) {
      if (go === 'qibla') { location.href = 'w_times.html#qibla'; return; }
      if (go === 'w_quran' || go === 'w_radio' || go === 'w_times' ||
          go === 'w_display' || go === 'w_sound' || go === 'w_net') { location.href = go + '.html'; return; }
      window.AYShell.toast('لسه مش جاهز');
      return;
    }
    if (t.getAttribute('data-sura')) { location.href = 'quran.html?n=' + encodeURIComponent(t.getAttribute('data-sura')); return; }
    var ay = t.getAttribute('data-ayah');
    if (ay) {
      var parts = String(ay).split(':');
      location.href = 'quran.html?n=' + encodeURIComponent(parts[0]) + '&a=' + encodeURIComponent(parts[1]) + '#a' + encodeURIComponent(parts[1]);
      return;
    }
    if (t.getAttribute('data-st') != null) {
      var si = Number(t.getAttribute('data-st'));
      rTries = 0;
      if (RADIO_ON === si) { radioStop(); renderRadio(); return; }
      radioPlay(si);
      return;
    }
  });
  var optBody = $('#w-main');
  if (optBody) on(optBody, 'click', function (e) {
    var t = e.target;
    while (t && t !== optBody && !t.getAttribute('data-opt') && !t.getAttribute('data-sw') && !t.getAttribute('data-act')) t = t.parentNode;
    if (!t || t === optBody) return;
    var st = settings(), which = PAGE;
    if (t.getAttribute('data-soon')) { window.AYShell.toast('لسه مش جاهز'); return; }
    var act = t.getAttribute('data-act');
    if (act) {
      if (!window.AYAdhan) { window.AYShell.toast('الأذان مش متاح في النسخة دي'); return; }
      if (act === 'preview') { window.AYAdhan.preview(st.wMuezzin || 'm09'); return; }
      return;
    }
    if (t.getAttribute('data-sw')) {
      var k = t.getAttribute('data-sw');
      st[k] = (st[k] === 'on' || (!st[k] && (OPTS[which] || []).some(function (d) { return d.k === k && d.def === 'on'; }))) ? 'off' : 'on';
      saveSettings(st); renderOpts(which); window.AYShell.toast(st[k] === 'on' ? 'اتفتح' : 'تم الإيقاف');
      return;
    }
    st[t.getAttribute('data-opt')] = t.getAttribute('data-val');
    saveSettings(st); renderOpts(which);
    if (t.getAttribute('data-opt') === 'wMuezzin' && window.AYAdhan) {
      var mm = window.AYAdhan.MUEZZINS, nm = '', q;
      for (q = 0; q < mm.length; q++) if (mm[q].k === st.wMuezzin) nm = mm[q].t;
      window.AYShell.toast('المؤذن: ' + nm);
      return;
    }
    window.AYShell.toast('اتحفظ');
  });
})();
