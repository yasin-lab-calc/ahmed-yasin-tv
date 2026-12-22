/* Live channels screen.
   The grid is built at its final size (tiles, names, chips) before the first
   request, so filling it with logos moves nothing. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl) { location.replace('index.html'); return; }

  var SKELETON = 18;
  var state = { all: [], cat: 'all', liveOnly: false, fav: {}, q: '' };
  try { state.fav = JSON.parse(localStorage.getItem('aytv.fav.ch.v1')) || {}; } catch (e) { state.fav = {}; }

  var arNum = window.AYShell.arNum;

  function saveFav() {
    try { localStorage.setItem('aytv.fav.ch.v1', JSON.stringify(state.fav)); } catch (e) {}
  }

  /* 1 قناة · قناتان · 3 قنوات · 11 قناة */
  function countText(n) {
    if (n === 0) return 'لا توجد قنوات';
    if (n === 1) return 'قناة واحدة';
    if (n === 2) return 'قناتان';
    if (n <= 10) return arNum(n) + ' قنوات';
    return arNum(n) + ' قناة';
  }

  var HEART = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9z"/></svg>';
  var HEART_ON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9z"/></svg>';

  function skeleton() {
    var h = '', i;
    for (i = 0; i < SKELETON; i++) {
      h += '<article class="ch"><div class="ch-tile sk"></div><span class="ch-name sk"></span></article>';
    }
    $('#lv-grid').innerHTML = h;
    if (window.AYPerf) window.AYPerf.mark();
  }

  function letter(n) {
    n = String(n || '').replace(/^[^\u0621-\u064A\u0600-\u06FFA-Za-z0-9]+/, '');
    /* حرفين بدل حرف: مربّع غامق بحرف واحد كان بيبان فاضي من بعيد */
    return n.slice(0, 2).toUpperCase();
  }
  /* الأرقام تتبع لغة الواجهة: عربى هندى فى العربية (قرار أحمد ٥ ديسمبر) */
  function uiAr() {
    try {
      if (window.AYShell && typeof window.AYShell.uiAr === 'function') return window.AYShell.uiAr();
      if (document.documentElement && document.documentElement.lang === 'en') return false;
      if (document.body && document.body.classList && document.body.classList.contains('is-en')) return false;
    } catch (e) {}
    return true;
  }
  function arNum(s) {
    s = String(s);
    /* numFmt يحكم أرقام شاشة البث زي باقي الشاشات: '1' عربي-هندي، أي حاجة
       تانية (والافتراضي '3') لاتيني — نفس قاعدة arNum في shell.js */
    var fmt = '3';
    try { fmt = String(SET('numFmt', '3')); } catch (e) {}
    if (fmt !== '1') return s;
    return s.replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(Number(d)); });
  }
  document.addEventListener('load', function (e) {
    var t = e.target;
    if (t && t.tagName === 'IMG' && t.parentNode && String(t.parentNode.className).indexOf('ch-tile') === 0) {
      t.parentNode.classList.remove('sk');
    }
  }, true);
  /* a channel with no logo keeps its letter, never an empty skeleton */
  document.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t.tagName === 'IMG' && t.parentNode && t.parentNode.className.indexOf('ch-tile') === 0) {
      t.parentNode.classList.add('no-logo');
      t.parentNode.classList.remove('sk');
      t.style.display = 'none';
    }
  }, true);

  function cardHTML(ch, idx) {
    var id = String(ch.stream_id);
    var off = ch.status === 'off';
    /* the whole card opens the channel, not only the picture: a tap on the
       name used to do nothing at all */
    return '<article class="ch' + (off ? ' is-off' : '') + '" tabindex="0" role="button" data-id="' + id + '" data-open="' + id + '" data-cat="' + String(ch.category_id || '') + '">' +
      '<div class="ch-tile' + (ch.stream_icon ? ' sk' : ' no-logo') + '" data-open="' + id + '" role="button" tabindex="0" aria-label="' + ch.name + '">' +
        (ch.hd ? '<span class="ch-hd">HD</span>' : '') +
        '<img referrerpolicy="no-referrer" alt="" loading="lazy" decoding="async" src="' + ch.stream_icon + '" onerror="this.style.display=\'none\'">' +
        '<span class="ch-letter">' + letter(ch.name) + '</span>' +
        (off ? '<span class="ch-off">متوقف</span>' : '') +
      '</div>' +
      '<button class="ch-fav' + (state.fav[id] ? ' is-on' : '') + '" type="button" data-fav="' + id + '" aria-label="المفضلة">' +
        (state.fav[id] ? HEART_ON : HEART) + '</button>' +
      (SHOW_NUMS ? '<span class="ch-num">' + chanNum(ch, idx || 0) + '</span>' : '') +
      '<span class="ch-name">' + ch.name + '</span>' +
      '<span class="ch-now"></span>' +
    '</article>';
  }

  /* عدد القنوات جنب كل كاتيجوري: بيتحسب من القايمة اللي في اليد مرة واحدة،
     مش من طلب زيادة على البانل */
  function catCounts() {
    var m = {}, i, k;
    for (i = 0; i < state.all.length; i++) {
      k = String(state.all[i].category_id || '');
      if (!k) continue;
      m[k] = (m[k] || 0) + 1;
    }
    return m;
  }

  var lastCats = [];
  /* بعد أي تغيير في المفضلة الشرايص بتتبني تاني عشان «♥ المفضلة» تظهر/تختفي */
  function paintChipsOn() {
    var cat = state.cat || 'all';
    $$('#lv-cats .lv-cat').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-cat') === cat); });
  }

  function chipsHTML(cats) {
    var n = catCounts();
    var h = '<button class="lv-cat is-on" type="button" data-cat="all">الكل&nbsp;<b class="lv-cat-n">' + arNum(state.all.length) + '</b></button>', i;
    /* «المفضلة» أول عنصر — القلب موجود في كل صف أصلاً، فده مجرد فلتر عليه */
    var favN = 0;
    for (var fk in state.fav) if (state.fav[fk]) favN++;
    if (favN) h += '<button class="lv-cat" type="button" data-cat="fav">♥ ' + (window.AYI18n ? AYI18n.pick('المفضلة', 'Favourites') : (uiAr() ? 'المفضلة' : 'Favourites')) + '&nbsp;<b class="lv-cat-n">' + arNum(favN) + '</b></button>';
    for (i = 0; i < cats.length; i++) {
      var cid = String(cats[i].category_id);
      var c = n[cid] || 0;
      h += '<button class="lv-cat" type="button" data-cat="' + cid + '">' + cats[i].category_name + '&nbsp;' +
        '<b class="lv-cat-n">' + arNum(c) + '</b></button>';
    }
    return h;
  }

  /* الأعداد بتترسم بعد ما القنوات توصل: الشرايص بتتبني قبل التحميل فكانت
     كلها صفر. دي بتحدّث الأرقام بس، من غير ما تعيد رسم الشريط */
  var lastCountN = -1;
  function paintCounts() {
    if (state.all.length === lastCountN) return;
    lastCountN = state.all.length;
    var n = catCounts();
    $$('#lv-cats .lv-cat').forEach(function (b) {
      var k = b.getAttribute('data-cat');
      var v = (k === 'all') ? state.all.length : (k === 'fav' ? Object.keys(state.fav).filter(function (x) { return state.fav[x]; }).length : (n[k] || 0));
      var badge = b.querySelector('.lv-cat-n');
      if (badge) badge.textContent = arNum(v);
    });
  }

  /* the settings this screen honours */
  var SET = function (k, d) { return (window.AYShell && window.AYShell.setting) ? window.AYShell.setting(k, d) : d; };
  state.liveOnly = SET('hideOff', false) === true;
  var SHOW_NUMS = SET('showNums', true) !== false;
  var NUM_WIDTH = String(SET('numFmt', '3'));

  function chanNum(ch, i) {
    var n = String(ch.num || ch.stream_id || (i + 1));
    /* الأصفار الزيادة بتتكتب فى اللاتينى زى 003، لكن فى العربى الهندى الصفر
       نقطة صغيرة والواحد شرطة قصيرة، فـ«٠٠١» كانت بتتقرى كأنها مقطوعة.
       فى العربية الرقم بيظهر طبيعى من غير أصفار قدامه. */
    if (uiAr()) return arNum(n);
    while (n.length < Math.max(1, Number(NUM_WIDTH) || 1)) n = '0' + n;
    return n;
  }

  function sortChannels() {
    var how = SET('chSort', 'num');
    if (how === 'name') state.all.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
    else if (how === 'new') state.all.sort(function (a, b) { return (Number(b.added) || 0) - (Number(a.added) || 0); });
    else state.all.sort(function (a, b) { return (Number(a.num) || Number(a.stream_id) || 0) - (Number(b.num) || Number(b.stream_id) || 0); });
  }

  /* the same normalisation the search screen uses: Arabic letters that are
     written differently but typed the same, and Latin in one case */
  function normQ(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[ًٌٍَُِّْـ]/g, '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function visible() {
    var q = normQ(state.q);
    return state.all.filter(function (ch) {
      if (state.liveOnly && ch.status === 'off') return false;
      if (state.cat === 'fav') { if (!state.fav[String(ch.stream_id)]) return false; }
      else if (state.cat !== 'all' && String(ch.category_id) !== state.cat) return false;
      if (q && normQ(ch.name).indexOf(q) === -1) return false;
      return true;
    });
  }

  /* الساعة فى الشريط العلوى والتاريخ تحتها، بالأرقام العربية */
  (function topClock() {
    var MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    function two(n) { return (n < 10 ? '0' : '') + n; }
    function tick() {
      var d = new Date();
      var t = document.getElementById('top-clock-t'), dt = document.getElementById('top-clock-d');
      if (t) t.textContent = window.AYShell && window.AYShell.clock12 ? window.AYShell.clock12(d) : two(d.getHours()) + ':' + two(d.getMinutes());
      if (dt) {
        var line = d.getDate() + ' ' + MON[d.getMonth()];
        dt.textContent = window.AYShell && window.AYShell.arNum ? window.AYShell.arNum(line) : line;
      }
    }
    tick();
    setInterval(tick, 20000);
  })();

  var prevId = null;

  var lastRenderAt = 0, lastRenderN = 0;
  function render(quick) {
    /* أثناء التحميل: بنرسم من رأس القايمة مباشرة بدون فلترة ١١٩ ألف عنصر،
       وبس لما العدد يتغيّر أو تعدّي ثانية */
    var list;
    if (quick) {
      var now = Date.now();
      var head = state.all.length > 200 ? state.all.slice(0, 200) : state.all;
      if (now - lastRenderAt < 1000 && head.length === lastRenderN) return;
      lastRenderAt = now; lastRenderN = head.length;
      list = head;
    } else {
      list = visible();
    }
    /* قايمة ١١٩ ألف قناة مابنترسمش كلها: بنرسم أول دفعة، والباقي لما ينزل
       لتحت. العناصر اللي في الصفحة بتفضل محدودة فالشاشة مابتتقلش. */
    var cap = state.limit || 200;
    var shown = list.length > cap ? list.slice(0, cap) : list;
    var grid = $('#lv-grid');
    if (!list.length) {
      /* a filter that finds nothing says so in its own words, not the
         group-is-empty line */
      grid.innerHTML = '<p class="lv-empty">' + (state.q ? 'مفيش قناة بالاسم ده.' : 'لا توجد قنوات في هذه المجموعة.') + '</p>';
    } else {
      var h = '', i;
      for (i = 0; i < shown.length; i++) h += cardHTML(shown[i], i);
      if (list.length > shown.length) h += '<button class="lv-more" type="button" id="lv-more">' + (window.AYI18n ? AYI18n.pick('عرض المزيد', 'Show more') : (uiAr() ? 'عرض المزيد' : 'Show more')) + ' (' + (list.length - shown.length) + ')</button>';
      grid.innerHTML = h;
      var moreBtn = document.getElementById('lv-more');
      if (moreBtn) moreBtn.onclick = function () { state.limit = (state.limit || 200) + 200; render(); };
    }
    paintCounts();
    $('#lv-count').textContent = countText(list.length);
    document.body.setAttribute('data-count', String(list.length));
    /* the first channel of what is on screen plays above the list: the screen
       answers «what is on now» without opening the player. It only re-takes the
       picture when the channel changes, so switching a group does not restart
       the same stream for nothing. */
    /* the picture is the channel he is on, not the first one in the list: the
       one he last opened is kept and shown again when he comes back */
    var last = '';
    try { last = localStorage.getItem('aytv.lastch') || ''; } catch (e) { last = ''; }
    var pick = list[0], pi;
    if (last) {
      for (pi = 0; pi < list.length; pi++) if (String(list[pi].stream_id) === String(last)) { pick = list[pi]; break; }
    }
    /* الموضع: القناة اللى عليها الصورة من إجمالى اللى على الشاشة (٢١/٥) */
    var posEl = $('#lv-pos');
    if (posEl) {
      var idx = 0, k2;
      for (k2 = 0; k2 < list.length; k2++) { if (pick && String(list[k2].stream_id) === String(pick.stream_id)) { idx = k2 + 1; break; } }
      var a = window.AYShell && window.AYShell.arNum ? window.AYShell.arNum : function (x) { return String(x); };
      posEl.textContent = a(idx || 1) + '/' + a(list.length);
    }
    if (pick && window.AYLivePrev && (!prevId || String(prevId) !== String(pick.stream_id))) {
      prevId = pick.stream_id;
      /* رسم بس — مفيش بث من غير طلب المستخدم (خط واحد على البانل) */
      window.AYLivePrev.paint(pick, pl);
    }
  }

  function open(id) {
    /* قبل ما نروح للمشغل: اقفل خط المعاينة */
    try { if (window.AYLivePrev && window.AYLivePrev.stop) window.AYLivePrev.stop(); } catch (e) {}
    try { localStorage.setItem('aytv.lastch', String(id)); } catch (e) {}
    var ch = null, i;
    for (i = 0; i < state.all.length; i++) if (String(state.all[i].stream_id) === String(id)) ch = state.all[i];
    if (!ch) return;
    var base = 'player.html?title=' + encodeURIComponent(ch.name) +
      '&poster=' + encodeURIComponent(ch.stream_icon);
    if (ch.status === 'off') { location.href = base + '&off=1'; return; }
    location.href = base + '&src=' + encodeURIComponent(window.AYData.liveUrl(pl, ch)) + '&live=1&id=' + encodeURIComponent(ch.stream_id);
  }

  /* «آخر ما شفت»: مفتاح جديد ayty.recent بيسجل آخر ١٠ قنوات بالترتيب (الأحدث
     الأول). open() مقفول فالتسجيل بيحصل لحظة اختيار القناة في المعاينة. */
  function recentIds() {
    var a = [];
    try { a = JSON.parse(localStorage.getItem('aytv.recent') || '[]') || []; } catch (e) { a = []; }
    return Array.isArray(a) ? a : [];
  }
  function pushRecent(id) {
    if (!id) return;
    var a = recentIds().filter(function (x) { return String(x) !== String(id); });
    a.unshift(String(id));
    if (a.length > 10) a = a.slice(0, 10);
    try { localStorage.setItem('aytv.recent', JSON.stringify(a)); } catch (e) {}
    renderRecent();
  }
  function renderRecent() {
    var box = $('#lv-recent');
    if (!box) return;
    var ids = recentIds(), out = [], i, j;
    for (i = 0; i < ids.length; i++) {
      for (j = 0; j < state.all.length; j++) if (String(state.all[j].stream_id) === String(ids[i])) { out.push(state.all[j]); break; }
    }
    if (!out.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = '<span class="lr-t">آخر ما شفت</span>' + out.map(function (ch) {
      return '<button class="lr-c" type="button" data-recent="' + ch.stream_id + '">' + ch.name + '</button>';
    }).join('');
  }
  on($('#lv-recent'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this) {
      if (t.getAttribute && t.getAttribute('data-recent')) { pickPreview(t.getAttribute('data-recent')); return; }
      t = t.parentNode;
    }
  });
  function pickPreview(id) {
    var chx = null, ci;
    for (ci = 0; ci < state.all.length; ci++) if (String(state.all[ci].stream_id) === String(id)) chx = state.all[ci];
    if (!chx || chx.status === 'off') return;
    sidePreview = String(id);
    if (window.AYLivePrev) window.AYLivePrev.show(chx, pl);
    $$('.ch.is-prev').forEach(function (n2) { n2.classList.remove('is-prev'); });
    var row = document.querySelector('.ch[data-id="' + id + '"]');
    if (row) { row.classList.add('is-prev'); try { row.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
    pushRecent(id);
  }

  /* التالي/السابق من جوّه المعاينة: بيتنقل في القايمة اللي على الشاشة،
     وبيشغّل القناة الجديدة في المعاينة نفسها. مفيش أي تغيير في بناء الرابط —
     المعاينة هي اللي بتطلب بـAYData.liveUrl زي ما هي. */
  function stepChannel(d) {
    var list = visible();
    if (!list.length) return;
    var cur = sidePreview || '';
    var i, at = -1;
    for (i = 0; i < list.length; i++) if (String(list[i].stream_id) === String(cur)) { at = i; break; }
    if (at < 0) at = 0;
    var nx = list[(at + (d > 0 ? 1 : -1) + list.length) % list.length];
    if (!nx || nx.status === 'off') return;
    sidePreview = String(nx.stream_id);
    pushRecent(sidePreview);
    if (window.AYLivePrev) window.AYLivePrev.show(nx, pl);
    $$('.ch.is-prev').forEach(function (n2) { n2.classList.remove('is-prev'); });
    var row = document.querySelector('.ch[data-id="' + sidePreview + '"]');
    if (row) {
      row.classList.add('is-prev');
      if (row.scrollIntoView) { try { row.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
    }
  }
  window.AYLiveNav = { step: stepChannel };

  function toggleFav(btn) {
    var id = btn.getAttribute('data-fav');
    state.fav[id] = !state.fav[id];
    btn.classList.toggle('is-on', !!state.fav[id]);
    btn.innerHTML = state.fav[id] ? HEART_ON : HEART;
    saveFav();
    if (lastCats.length) { $('#lv-cats').innerHTML = chipsHTML(lastCats); paintChipsOn(); }
  }

  /* ---------- wiring ---------- */
  /* the schedule inside this screen: the same channels, as rows of programmes */
  on($('#lv-mode'), 'click', function () {
    if (!window.AYLiveGuide) return;
    window.AYLiveGuide.toggle(null, visible(), pl);
  });

  /* the filter above the list: it narrows as he types */
  on($('#lv-q'), 'input', function () {
    state.q = this.value || '';
    var c = $('#lv-q-clear');
    if (c) c.hidden = !state.q;
    render();
  });
  on($('#lv-q-clear'), 'click', function () {
    var i = $('#lv-q');
    if (i) { i.value = ''; i.focus(); }
    state.q = '';
    this.hidden = true;
    render();
  });

  on($('#lv-cats'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !t.getAttribute('data-cat')) t = t.parentNode;
    if (!t || t === this) return;
    state.cat = t.getAttribute('data-cat');
    $$('.lv-cat').forEach(function (c) { c.classList.toggle('is-on', c === t); });
    render();
  });

  /* the three name sizes sit in the same strip as the three view modes and
     are remembered with them: «صغير · وسط · كبير» */
  function applySize(k) {
    document.body.classList.remove('names-s', 'names-l', 'big-names');
    if (k === 'l') document.body.classList.add('names-l', 'big-names');
    else if (k === 's') document.body.classList.add('names-s');
    var bs = $$('.lv-size-b');
    for (var i = 0; i < bs.length; i++) {
      var on_ = bs[i].getAttribute('data-size') === k;
      bs[i].classList.toggle('is-on', on_);
      bs[i].setAttribute('aria-pressed', on_ ? 'true' : 'false');
    }
  }
  on($('#lv-size'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !t.getAttribute('data-size')) t = t.parentNode;
    if (!t || t === this) return;
    var k = t.getAttribute('data-size');
    try { localStorage.setItem('aytv.namesize', k); } catch (e) {}
    if (window.AYShell && window.AYShell.setSetting) window.AYShell.setSetting('nameSize', k);
    applySize(k);
  });
  (function () {
    var k = 'm';
    try { k = localStorage.getItem('aytv.namesize') || (window.AYShell ? window.AYShell.nameSize() : 'm'); } catch (e) { k = 'm'; }
    applySize(k);
  })();

  on($('#lv-live'), 'click', function () {
    state.liveOnly = !state.liveOnly;
    this.classList.toggle('is-on', state.liveOnly);
    this.setAttribute('aria-pressed', state.liveOnly ? 'true' : 'false');
    render();
  });

  /* في «جنب» على الشاشة الكبيرة: أول ضغطة على القناة بتشغلها في المعاينة
     وهي واقفة مكانها، والتانية (أو ضغطة على الصورة) بتدخل المشغل. خط البانل
     واحد: open() بيقفل المعاينة قبل ما يروح للمشغل. */
  var sidePreview = '';
  function inSide() { return document.body.getAttribute('data-chview') === 'side' && window.innerWidth >= 1100; }

  on($('#lv-grid'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this) {
      if (t.getAttribute && t.getAttribute('data-fav')) { toggleFav(t); return; }
      if (t.getAttribute && t.getAttribute('data-open')) {
        var cid = t.getAttribute('data-open');
        if (inSide() && window.AYLivePrev && String(sidePreview) !== String(cid)) {
          var chx = null, ci;
          for (ci = 0; ci < state.all.length; ci++) if (String(state.all[ci].stream_id) === String(cid)) chx = state.all[ci];
          if (chx && chx.status !== 'off') {
            sidePreview = String(cid);
            window.AYLivePrev.show(chx, pl);
            $$('.ch.is-prev').forEach(function (n2) { n2.classList.remove('is-prev'); });
            var row = t.closest ? t.closest('.ch') : null;
            if (row) {
              row.classList.add('is-prev');
              /* «شغال دلوقتي» للصف اللي في المعاينة: من نفس بيانات الـEPG
                 اللي المعاينة جابتها، مفيش طلب زيادة على البانل */
              var slot = row.querySelector('.ch-now');
              if (slot) {
                var nowTxt = $('#lp-now');
                slot.textContent = nowTxt ? nowTxt.textContent : '';
              }
            }
            pushRecent(cid);
            return;
          }
        }
        open(cid);
        return;
      }
      t = t.parentNode;
    }
  });

  on($('#lv-grid'), 'keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var t = e.target;
    if (t.getAttribute && t.getAttribute('data-open')) { e.preventDefault(); open(t.getAttribute('data-open')); }
  });

  /* ---------- the three ways to look at the list ---------- */
  var VIEWS = [
    { k: 'grid', t: 'شبكة' },
    { k: 'rows', t: 'قائمة' },
    { k: 'side', t: 'جنب' }
  ];
  var view = 'grid';
  try { view = localStorage.getItem('aytv.chview') || 'grid'; } catch (e) { view = 'grid'; }
  (function () {
    var ok = false, i;
    for (i = 0; i < VIEWS.length; i++) if (VIEWS[i].k === view) ok = true;
    if (!ok) view = 'grid';
  })();

  function viewLabel(k) {
    for (var i = 0; i < VIEWS.length; i++) if (VIEWS[i].k === k) return VIEWS[i].t;
    return 'شبكة';
  }
  function applyView() {
    document.body.setAttribute('data-chview', view);
    var b = $('#lv-view');
    if (b) {
      var sp = b.querySelector('span');
      if (sp) sp.textContent = viewLabel(view);
      b.setAttribute('aria-label', 'شكل العرض: ' + viewLabel(view));
    }
  }
  on($('#lv-view'), 'click', function () {
    var i = 0, n = 0;
    for (i = 0; i < VIEWS.length; i++) if (VIEWS[i].k === view) n = i;
    view = VIEWS[(n + 1) % VIEWS.length].k;
    try { localStorage.setItem('aytv.chview', view); } catch (e) {}
    applyView();
  });
  applyView();

  on($('#btn-shuffle'), 'click', function () {
    for (var i = state.all.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = state.all[i]; state.all[i] = state.all[j]; state.all[j] = tmp;
    }
    render();
  });

  /* ---------- probe for the measuring harness ---------- */
  window.__cls = 0;
  try {
    new PerformanceObserver(function (list) {
      list.getEntries().forEach(function (e) { if (!e.hadRecentInput) window.__cls += e.value; });
    }).observe({ type: 'layout-shift', buffered: true });
  } catch (e) {}

  window.__probe = function () {
    var R = function (el) {
      if (!el) return null;
      var r = el.getBoundingClientRect();
      return { x: +r.left.toFixed(2), y: +r.top.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) };
    };
    var grid = $('#lv-grid');
    var tiles = $$('.ch-tile', grid);
    var cols = 0;
    if (tiles.length) {
      var y0 = tiles[0].getBoundingClientRect().top, i;
      for (i = 0; i < tiles.length; i++) if (Math.abs(tiles[i].getBoundingClientRect().top - y0) < 2) cols++;
    }
    return {
      vw: window.innerWidth, vh: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      cls: +window.__cls.toFixed(4),
      count: document.body.getAttribute('data-count'),
      cols: cols,
      firstTile: R(tiles[0]),
      secondTile: R(tiles[1]),
      lastName: R($('.ch-name', grid)),
      gridW: grid ? +grid.getBoundingClientRect().width.toFixed(2) : 0,
      dock: R($('.dock')),
      scrollH: $('#scroll') ? $('#scroll').scrollHeight : 0,
      scrollClient: $('#scroll') ? $('#scroll').clientHeight : 0,
      liveOn: $('#lv-live').classList.contains('is-on')
    };
  };

  window.AYShell.init('live');
  skeleton();

  /* a screen that never answers is a failure too: after nine seconds the
     skeletons are replaced by one sentence and a retry, instead of an endless
     grey grid that says nothing */
  var painted = false;
  /* قايمة M3U كبيرة بتوصل بعد TTFB من السيرفر (٦+ ثواني) + تحميل: المهلة
     القصيرة كانت بتحط كارت فشل قبل ما التحميل يخلص */
  var watchMs = (pl && pl.type === 'm3u') ? 70000 : 9000;
  var watch = setTimeout(function () {
    if (painted) return;
    window.AYShell.failCard('#lv-grid', window.AYShell.errText(null, 'مش قادر أجيب القنوات من السيرفر.'), true);
    var c = $('#lv-count');
    if (c) c.textContent = '—';
  }, watchMs);

  /* آخر نتيجة ناجحة بتتعرض فوراً قبل الشبكة: الشاشة ماتبقاش فاضية والسيرفر لو اتأخر */
  try {
    var cachedList = JSON.parse(localStorage.getItem('aytv.livecache.v1') || 'null');
    if (cachedList && cachedList.length) {
      state.all = cachedList;
      sortChannels();
      render();
      painted = true;
      clearTimeout(watch);
      document.body.setAttribute('data-loaded', '1');
    }
  } catch (e) {}

  window.AYData.liveCats(pl, function (e1, cats) {
    if (cats && cats.length) { lastCats = cats; $('#lv-cats').innerHTML = chipsHTML(cats); paintChipsOn(); }
    renderRecent();
    window.AYData.live(pl, function (err, list, meta) {
      meta = meta || {};
      /* دفعة أثناء التحميل: الشاشة بترسم على طول، والعدّاد بيقول وصلت فين */
      if (!err && list && list.length && meta.progress) {
        painted = true;
        clearTimeout(watch);
        state.all = list;
        state.limit = state.limit || 200;
        render(true);
        document.body.setAttribute('data-loaded', '1');
        var c0 = $('#lv-count');
        if (c0) c0.textContent = 'بيتحمّل… ' + list.length.toLocaleString('ar-EG');
        return;
      }
      if (err || !list || !list.length) {
        clearTimeout(watch);
        window.AYShell.failCard('#lv-grid', window.AYShell.errText(err, 'مش قادر أجيب القنوات من السيرفر.'), true);
        $('#lv-count').textContent = '—';
        return;
      }
      painted = true;
      clearTimeout(watch);
      state.all = list;
      try { localStorage.setItem('aytv.livecache.v1', JSON.stringify(list.slice(0, 600))); } catch (e) {}
      /* ترتيب ١١٩ ألف عنصر بـlocaleCompare بياخد نص ثانية (long task)؛ القايمة
         بتيجي مرتبة من البانل أصلاً، فالترتيب بيتم عند الطلب من زر الترتيب */
      if (list.length <= 5000) sortChannels();
      if (window.AYShell && window.AYShell.saveCounts) window.AYShell.saveCounts(list.length, null, null);
      render();
      document.body.setAttribute('data-loaded', '1');
    });
  });
})();
