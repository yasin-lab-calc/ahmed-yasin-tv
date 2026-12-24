/* EPG screen. Channels run down, time runs across; the two scroll on their own.
   The preview above plays the channel that is on now, and the clock is the
   device clock, so it never goes stale. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl) { location.replace('index.html'); return; }

  var arNum = window.AYShell.arNum;
  var PM = 2.4;                      /* pixels per minute */
  var HALF = 30;                     /* ruler step, minutes */
  var CH_W = 138;                    /* channel column width, phone */
  var NOW_T = 0;
  var WIN_BEFORE = 120, WIN_AFTER = 360;
  /* the switch decides how far ahead the guide looks, in hours */
  try {
    if (window.AYShell && window.AYShell.setting) {
      var eh = Number(window.AYShell.setting('epgHours', '6'));
      if (eh === 3 || eh === 6 || eh === 12) WIN_AFTER = eh * 60;
    }
  } catch (e) {}

  /* «علّم البرنامج الشغال»: the current programme is marked only while the
     setting is on */
  function badgeOn() {
    try {
      var v = JSON.parse(localStorage.getItem('aytv.settings.v1')) || {};
      return ('liveBadge' in v) ? !!v.liveBadge : true;
    } catch (e) { return true; }
  }

  var now = Date.now() / 1000;
  var winStart = Math.floor((now - WIN_BEFORE * 60) / (HALF * 60)) * (HALF * 60);
  var winEnd = now + WIN_AFTER * 60;
  var spanPx = (winEnd - winStart) / 60 * PM;

  var state = { all: [], cat: 'all', epg: {}, playing: true, first: null };

  /* the map writes channel numbers as 007, 008: Latin digits read far better
     at this size than 001, where the zeros are single dots */
  function pad3(n) {
    n = String(n);
    while (n.length < 3) n = '0' + n;
    return n;
  }

  function hhmm(ts) {
    var d = new Date(ts * 1000);
    var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    if (window.AYShell && window.AYShell.clock12) return window.AYShell.clock12(d);
    return arNum(p2(d.getHours()) + ':' + p2(d.getMinutes()));
  }

  /* الوقت ومعه ص/م: كل جزء في عنصر لوحده والترتيب بالـflex، فمافيش bidi
     يقدر يقلب «٤:٣٠ م» لـ«م ٤:٣٠» جوه خلية عربية */
  function timeSpan(a, b) {
    function one(t) {
      var m = String(t).match(/^(.*?)\s*(ص|م|AM|PM)?$/);
      var h = (m && m[1]) || t, ap = (m && m[2]) || '';
      return '<span class="g-t">' + '<span class="g-h">' + h + '</span>' + (ap ? '<span class="g-ap">' + ap + '</span>' : '') + '</span>';
    }
    return '<i class="g-range">' + one(a) + (b ? '<span class="g-dash">-</span>' + one(b) : '') + '</i>';
  }

  /* ---------- clock under the preview ---------- */
  var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function tickClock() {
    var d = new Date();
    var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    /* التاريخ واجهة: إنجليزي في الإنجليزي، وعربي في العربي */
    $('#g-date').textContent = (window.__ayLang === 'en')
      ? d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
      : DAYS[d.getDay()] + ' ' + arNum(d.getDate()) + ' ' + MONTHS[d.getMonth()];
    $('#g-time').textContent = window.AYShell && window.AYShell.clock12
      ? window.AYShell.clock12(d, true)
      : arNum(p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()));
  }
  tickClock();
  setInterval(tickClock, 1000);

  /* ---------- ruler ---------- */
  function buildRuler() {
    var h = '<div class="g-corner">الوقت</div>';
    var t = winStart;
    while (t < winEnd) {
      h += '<div class="g-tick" style="width:' + (HALF * PM) + 'px">' + timeSpan(hhmm(t)) + '</div>';
      t += HALF * 60;
    }
    $('#g-ruler').innerHTML = h;
  }

  /* ---------- rows ---------- */
  function rowHTML(ch) {
    return '<div class="g-row" data-id="' + ch.stream_id + '">' +
      '<div class="g-ch">' +
        '<span class="g-ch-num">' + pad3(ch.num) + '</span>' +
        '<span class="g-ch-logo"><img referrerpolicy="no-referrer" alt="" loading="lazy" src="' + ch.stream_icon + '"></span>' +
        '<span class="g-ch-name">' + ch.name + '</span>' +
      '</div>' +
      '<div class="g-cells" style="width:' + spanPx + 'px"></div>' +
    '</div>';
  }

  function fillRow(row, ch) {
    try { if (!window.__catchCh) { window.__catchCh = ch;
      var l0 = (state.epg[ch.stream_id] || []);
      window.__catchDbg = { now: now, winStart: winStart, winEnd: winEnd, n: l0.length,
        first: l0[0] ? { s: Number(l0[0].start_timestamp), e: Number(l0[0].stop_timestamp) } : null,
        last: l0.length ? { s: Number(l0[l0.length - 1].start_timestamp), e: Number(l0[l0.length - 1].stop_timestamp) } : null };
    } } catch (eD) {}
    var list = state.epg[ch.stream_id] || [];
    var cells = $('.g-cells', row);
    var h = '', i;
    for (i = 0; i < list.length; i++) {
      var p = list[i];
      var s = Number(p.start_timestamp), e = Number(p.stop_timestamp);
      if (!s || !e) continue;
      if (e <= winStart || s >= winEnd) continue;
      var left = Math.max(0, (s - winStart) / 60 * PM);
      var right = Math.min(spanPx, (e - winStart) / 60 * PM);
      var isNow = s <= now && now < e && badgeOn();
      /* برنامج خلص والخلاصة دي جوّه نافذة الإعادة عند القناة: بيتعلّم «إعادة»
         والضغط عليه بيشغّله من أولّه بدل ما يفتح البث الحالي */
      var durMin = Math.max(1, Math.round((e - s) / 60));
      var catchable = !isNow && e <= now && !!(window.AYCatchup && window.AYCatchup.inWindow(ch, s));
      /* البرنامج اللي لسّه مابدأش عليه جرس: ضغطة واحدة وهفكّره قبله بدقيقتين */
      var bell = '';
      /* مربع ضيق مايشيلش جرس ونص: الجرس للمربعات اللي فيها مساحة */
      if (s > now + 60 && (right - left) >= 84) {
        var rid = ch.stream_id + '@' + s;
        var on_ = window.AYRemind && window.AYRemind.has(rid);
        bell = '<span class="g-bell' + (on_ ? ' is-on' : '') + '" data-bell="' + rid + '" data-t="' + (s * 1000) + '"' +
          ' data-title="' + String(p.title || '').replace(/"/g, '&quot;') + '" data-ch="' + String(ch.name || '').replace(/"/g, '&quot;') + '">' +
          '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5H4.5S6 13 6 9z"/><path d="M10 18.5a2 2 0 0 0 4 0"/></svg></span>';
      }
      /* مربع أضيق من ٦٤ بكسل مايشيلش عنوان: بيظهر «…» ومكسور. الضيق بياخد
         الوقت بس، والعنوان بيتشال منه بدل ما يتقص. */
      var wpx = Math.max(24, right - left - 5);
      var tiny = wpx < 64;
      h += '<button class="g-prog' + (isNow ? ' is-now' : '') + (bell ? ' has-bell' : '') + (tiny ? ' is-tiny' : '') +
        (catchable ? ' is-catchup' : '') + (catchable && wpx < 108 ? ' is-ctight' : '') + '" type="button" data-open="' + ch.stream_id + '"' +
        (catchable ? ' data-catch="' + s + '" data-dur="' + durMin + '"' : '') +
        ' data-title="' + String(p.title || '').replace(/"/g, '&quot;') + '"' +
        ' style="left:' + left.toFixed(1) + 'px;width:' + wpx.toFixed(1) + 'px">' +
        '<b>' + p.title + '</b>' + timeSpan(hhmm(s), hhmm(e)) + bell +
        (catchable ? '<span class="g-catch">' + (window.__ayT ? window.__ayT('إعادة') : 'إعادة') + '</span>' : '') + '</button>';
    }
    cells.innerHTML = h;
  }

  function sayNoGuide() {
    try {
      var box = document.getElementById('g-empty');
      if (!box) return;
      var progs = document.querySelectorAll('#g-rows .g-row:not(.sk) .g-prog').length;
      box.hidden = progs > 0;
    } catch (e) {}
  }

  function render() {
    var list = state.all.filter(function (ch) {
      return state.cat === 'all' || String(ch.category_id) === state.cat;
    });
    var rows = $('#g-rows'), h = '', i;
    for (i = 0; i < list.length; i++) h += rowHTML(list[i]);
    rows.innerHTML = h;
    $$('.g-row', rows).forEach(function (row) {
      var id = row.getAttribute('data-id'), ch = null, k;
      for (k = 0; k < state.all.length; k++) if (String(state.all[k].stream_id) === String(id)) ch = state.all[k];
      if (ch) fillRow(row, ch);
    });
    placeNow();
    startNowClock();
    /* مفيش برامج في الدليل (قائمة قنوات من غير XMLTV): نقولها بالعربي
       وندّي مخرج، بدل شبكة مواعيد فاضية بلا كلمة */
    try {
      var hasProgs = $$('.g-prog', rows).length > 0;
      var old = document.getElementById('g-empty');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      if (!hasProgs) {
        var box = document.createElement('div');
        box.id = 'g-empty';
        box.style.cssText = 'margin:10px 12px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.06);color:#EDE7DA;font:600 13px/1.7 system-ui,Tahoma,sans-serif;text-align:center';
        box.innerHTML = 'مفيش دليل برامج لهذه القائمة — ضيف ملف XMLTV من الإضافة.' +
          '<br><button type="button" class="load-retry" style="margin-top:8px" onclick="location.href=\'index.html\'">إضافة ملف دليل</button>';
        var host = document.getElementById('g-epg') || rows.parentNode;
        if (host) host.insertBefore(box, host.firstChild);
      }
    } catch (eE) {}
  }

  /* the channel column is 138 wide on a phone and 152 from 900px up: measuring
     it beats a constant, which put the «now» line 14 minutes off on a desktop */
  function chWidth() {
    var el = document.querySelector('.g-ch');
    var w = el ? el.getBoundingClientRect().width : 0;
    return w || CH_W;
  }

  function placeNow() {
    var line = $('#g-now');
    if (!line) return;
    var offset = (Date.now() / 1000 - winStart) / 60 * PM;
    line.style.insetInlineStart = (chWidth() + offset).toFixed(1) + 'px';
  }

  /* the line is a clock: it moves with the hour, not only when the screen is
     rebuilt */
  function startNowClock() {
    clearInterval(NOW_T);
    NOW_T = setInterval(placeNow, 30000);
  }

  function scrollToNow() {
    var box = $('#g-epg');
    if (!box) return;
    var offset = (Date.now() / 1000 - winStart) / 60 * PM;
    var target = Math.max(0, offset - 60);
    /* بنقرّب لأقرب نص ساعة عشان حد الشاشة يقع على علامة وقت كاملة،
       مايبانش عمود أو وش وقت مقطوع في نصّه */
    /* العربي زي ما هو بالظبط (اللي كان شغال ومحدش اشتكى منه) */
    if (document.documentElement.dir === 'rtl') { box.scrollLeft = Math.max(0, offset - 60); return; }
    var step = PM * 30;
    if (step > 0) target = Math.round(target / step) * step;
    box.scrollLeft = target;
  }

  /* ---------- data ---------- */
  function loadEpg(list, done) {
    var i = 0, running = 0, MAX = 5;
    function next() {
      while (running < MAX && i < list.length) {
        (function (ch) {
          running++;
          /* الدليل بيجرّب XMLTV الأول (لو القائمة فيها رابط)، وبيرجع
             لـget_short_epg لو مفيش ملف أو الملف مافيهوش برامج للقناة */
          var take = function (err, rows) {
            state.epg[ch.stream_id] = (!err && rows) ? rows : [];
            running--;
            if (i >= list.length && running === 0) { done(); return; }
            next();
          };
          var viaShort = function () { window.AYData.epg(pl, ch.stream_id, take); };
          try {
            if (window.AYEpgXmltv && window.AYEpgXmltv.has(pl)) {
              window.AYEpgXmltv.forChannel(pl, ch, function (list) {
                if (list && list.length) take(null, list); else viaShort();
              });
            } else viaShort();
          } catch (e) { viaShort(); }
        })(list[i]);
        i++;
      }
      if (i >= list.length && running === 0) done();
    }
    next();
  }

  /* ---------- preview ---------- */
  function preview(ch) {
    state.first = ch;
    /* المربع مش بيبان غير لما الصورة تطلع فعلاً: مربع أسود ساكت أسوأ من
       مفيش مربع */
    var pv = $('#g-prev');
    if (pv) {
      pv.hidden = true;
      var show = function () { pv.hidden = false; };
      var v0 = $('#g-video');
      if (v0) {
        v0.addEventListener('playing', show, { once: true });
        v0.addEventListener('loadeddata', show, { once: true });
      }
    }
    var lg = $('#g-logo-img');
    if (lg) { lg.style.display = ''; lg.src = ch.stream_icon; }
    var box = $('#g-prev .g-logo'); if (box) box.style.display = '';
    var v = $('#g-video');
    v.src = window.AYData.liveUrl(pl, ch);
    v.muted = true;
    var pr = v.play();
    if (pr && pr.catch) pr.catch(function () {});
  }

  on($('#g-pause'), 'click', function () {
    var v = $('#g-video');
    state.playing = !state.playing;
    if (state.playing) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
    else v.pause();
    $('#g-pause-ic').innerHTML = state.playing
      ? '<path d="M8 5h3.4v14H8zM12.6 5H16v14h-3.4z"/>'
      : '<path d="M8 5.5v13l11-6.5z"/>';
  });

  on($('#g-chips'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !t.getAttribute('data-cat')) t = t.parentNode;
    if (!t || t === this) return;
    state.cat = t.getAttribute('data-cat');
    $$('.g-chip').forEach(function (c) { c.classList.toggle('is-on', c === t); });
    render();
    scrollToNow();
  });

  on($('#g-rows'), 'click', function (e) {
    var t = e.target;
    /* الجرس بيقدم على فتح القناة: هو جوّه الزر ولازم يبقى لوحده */
    var b = e.target && e.target.closest ? e.target.closest('[data-bell]') : null;
    if (b && window.AYRemind) {
      e.stopPropagation();
      e.preventDefault();
      var rid2 = b.getAttribute('data-bell');
      if (window.AYRemind.has(rid2)) {
        window.AYRemind.remove(rid2);
        b.classList.remove('is-on');
        if (window.AYShell) window.AYShell.toast('شلت التنبيه');
      } else if (window.AYRemind.add({ id: rid2, t: Number(b.getAttribute('data-t')), title: b.getAttribute('data-title'), ch: b.getAttribute('data-ch') })) {
        b.classList.add('is-on');
        if (window.AYShell) window.AYShell.toast('هفكّرك قبله بدقيقتين');
      }
      return;
    }
    while (t && t !== this) {
      if (t.getAttribute && t.getAttribute('data-open')) {
        var id = t.getAttribute('data-open'), ch = null, i;
        for (i = 0; i < state.all.length; i++) if (String(state.all[i].stream_id) === String(id)) ch = state.all[i];
        /* إعادة برنامج فات: نفس المشغّل، بس بالرابط المبني من الكاتش-أب */
        var cStart = t.getAttribute && t.getAttribute('data-catch');
        if (ch && cStart && window.AYCatchup) {
          var cUrl = window.AYCatchup.url(ch, Number(cStart), Number(t.getAttribute('data-dur')) || 60, pl);
          if (cUrl) {
            location.href = 'player.html?title=' + encodeURIComponent(ch.name + ' · ' + (t.getAttribute('data-title') || '')) +
              '&poster=' + encodeURIComponent(ch.stream_icon) +
              '&src=' + encodeURIComponent(cUrl);
            return;
          }
        }
        if (ch) {
          location.href = 'player.html?title=' + encodeURIComponent(ch.name) +
            '&poster=' + encodeURIComponent(ch.stream_icon) +
            '&src=' + encodeURIComponent(window.AYData.liveUrl(pl, ch)) + '&live=1';
        }
        return;
      }
      t = t.parentNode;
    }
  });

  window.__probe = function () {
    var box = $('#g-epg'), rows = $$('.g-row');
    var R = function (el) {
      if (!el) return null;
      var r = el.getBoundingClientRect();
      return { x: +r.left.toFixed(2), y: +r.top.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) };
    };
    return {
      vw: window.innerWidth, vh: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      rows: rows.length,
      progs: $$('.g-prog').length,
      chCol: R($('.g-ch')),
      row: R(rows[0]),
      boxH: box ? +box.clientHeight.toFixed(2) : 0,
      boxScrollH: box ? box.scrollHeight : 0,
      boxScrollW: box ? box.scrollWidth : 0,
      boxLeft: box ? +box.scrollLeft.toFixed(2) : 0,
      nowLine: R($('#g-now')),
      ticks: $$('.g-tick').slice(0, 4).map(function (e) { return e.textContent + '@' + Math.round(e.getBoundingClientRect().x); }),
      nowVisible: (function () { var n = R($('#g-now')); return n ? (n.x > 96 && n.x < window.innerWidth) : false; })(),
      preview: R($('#g-prev'))
    };
  };

  /* قبل ما القنوات والـEPG يوصلوا: صفوف سكيلتون بشكل الجدول بدل مساحة فاضية
     تحت الخط الزمني */
  function renderSkeleton() {
    var rows = $('#g-rows');
    if (!rows) return;
    var spanPx = chWidth ? chWidth() : 0;
    var h = '', i, k;
    for (i = 0; i < 6; i++) {
      h += '<div class="g-row g-sk-row">' +
        '<div class="g-ch"><span class="g-ch-logo sk"></span><span class="g-ch-name sk g-sk-name"></span></div>' +
        '<div class="g-cells" style="width:' + spanPx + 'px">';
      for (k = 0; k < 2; k++) {
        h += '<span class="g-prog sk g-sk-prog" style="left:' + (k * 150 + 8) + 'px;width:132px"></span>';
      }
      h += '</div></div>';
    }
    rows.innerHTML = h;
  }
  window.AYShell.init('guide');
  buildRuler();
  renderSkeleton();
  /* شعار المعاينة كان بيبان كمربع أبيض مكسور قبل ما القناة توصل */
  (function () {
    var lg = $('#g-logo-img'); if (lg) lg.style.display = 'none';
    var box = $('#g-prev .g-logo'); if (box) box.style.display = 'none';
    var pv = $('#g-prev'); if (pv) pv.hidden = true;   /* مفيش قناة = مفيش مربع أسود */
  })();

  $('#g-now').style.insetInlineStart = chWidth() + 'px';

  window.AYData.liveCats(pl, function (e1, cats) {
    if (cats && cats.length) {
      var h = '<button class="g-chip is-on" type="button" data-cat="all">الكل</button>', i;
      for (i = 0; i < cats.length; i++) {
        h += '<button class="g-chip" type="button" data-cat="' + String(cats[i].category_id) + '">' + cats[i].category_name + '</button>';
      }
      $('#g-chips').innerHTML = h;
    }
    window.AYData.live(pl, function (err, list) {
      /* قائمة قنوات من غير دليل: مفيش صفوف ولا برامج — الرسالة تظهر برضه */
      if (err || !list || !list.length) { setTimeout(sayNoGuide, 200); return; }
      state.all = list;
      render();
      preview(list[0]);
      loadEpg(list, function () {
        render();
        scrollToNow();
        document.body.setAttribute('data-loaded', '1');
        sayNoGuide();
      });
      /* الجدول من غير برامج: رسالة عربية ومخرج، مش شبكة مواعيد فاضية.
         بنفحص بعد الرسم وبعد ٢.٥ ثانية كمان لأن الصفوف بتتملي متأخر */
      setTimeout(sayNoGuide, 2500);
      setTimeout(scrollToNow, 60);
    });
  });
})();
