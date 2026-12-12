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
    return n.charAt(0).toUpperCase();
  }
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
      '<div class="ch-tile" data-open="' + id + '" role="button" tabindex="0" aria-label="' + ch.name + '">' +
        (ch.hd ? '<span class="ch-hd">HD</span>' : '') +
        '<img data-p="' + String(ch.stream_icon || '').replace(/"/g, '&quot;') + '" referrerpolicy="no-referrer" alt="" loading="lazy" decoding="async" src="' +
          (window.AYShell && window.AYShell.posterSrc ? window.AYShell.posterSrc(ch.stream_icon) : ch.stream_icon) +
          '" onerror="this.style.display=\'none\';var t=this.parentNode;if(t)t.classList.add(\'no-logo\')">' +
        '<span class="ch-letter">' + letter(ch.name) + '</span>' +
        (off ? '<span class="ch-off">متوقف</span>' : '') +
      '</div>' +
      '<button class="ch-fav' + (state.fav[id] ? ' is-on' : '') + '" type="button" data-fav="' + id + '" aria-label="المفضلة">' +
        (state.fav[id] ? HEART_ON : HEART) + '</button>' +
      (SHOW_NUMS ? '<span class="ch-num">' + chanNum(ch, idx || 0) + '</span>' : '') +
      '<span class="ch-name">' + ch.name + '</span>' +
    '</article>';
  }

  function chipsHTML(cats) {
    var h = '<button class="lv-cat is-on" type="button" data-cat="all">الكل</button>', i;
    for (i = 0; i < cats.length; i++) {
      h += '<button class="lv-cat" type="button" data-cat="' + String(cats[i].category_id) + '">' + cats[i].category_name + '</button>';
    }
    return h;
  }

  /* the settings this screen honours */
  var SET = function (k, d) { return (window.AYShell && window.AYShell.setting) ? window.AYShell.setting(k, d) : d; };
  state.liveOnly = SET('hideOff', false) === true;
  var SHOW_NUMS = SET('showNums', true) !== false;
  var NUM_WIDTH = String(SET('numFmt', '3'));

  function chanNum(ch, i) {
    var n = String(ch.num || ch.stream_id || (i + 1));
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
      if (state.cat !== 'all' && String(ch.category_id) !== state.cat) return false;
      if (q && normQ(ch.name).indexOf(q) === -1) return false;
      return true;
    });
  }

  var prevId = null;

  function render() {
    var list = visible();
    var grid = $('#lv-grid');
    if (!list.length) {
      /* a filter that finds nothing says so in its own words, not the
         group-is-empty line */
      grid.innerHTML = '<p class="lv-empty">' + (state.q ? 'مفيش قناة بالاسم ده.' : 'لا توجد قنوات في هذه المجموعة.') + '</p>';
    } else {
      var h = '', i;
      for (i = 0; i < list.length; i++) h += cardHTML(list[i], i);
      grid.innerHTML = h;
      /* اللوجو بيتجاب عن طريق الجسر زي البوسترات: كتير من السيرفرات بترفض الصورة من غير هيدر */
      if (window.AYShell && window.AYShell.applyPosters) window.AYShell.applyPosters(grid);
    }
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
    if (pick && window.AYLivePrev && (!prevId || String(prevId) !== String(pick.stream_id))) {
      prevId = pick.stream_id;
      window.AYLivePrev.show(pick, pl);
    }
  }

  function open(id) {
    try { localStorage.setItem('aytv.lastch', String(id)); } catch (e) {}
    var ch = null, i;
    for (i = 0; i < state.all.length; i++) if (String(state.all[i].stream_id) === String(id)) ch = state.all[i];
    if (!ch) return;
    var base = 'player.html?title=' + encodeURIComponent(ch.name) +
      '&poster=' + encodeURIComponent(ch.stream_icon);
    if (ch.status === 'off') { location.href = base + '&off=1'; return; }
    location.href = base + '&src=' + encodeURIComponent(window.AYData.liveUrl(pl, ch)) + '&live=1&id=' + encodeURIComponent(ch.stream_id);
  }

  function toggleFav(btn) {
    var id = btn.getAttribute('data-fav');
    state.fav[id] = !state.fav[id];
    btn.classList.toggle('is-on', !!state.fav[id]);
    btn.innerHTML = state.fav[id] ? HEART_ON : HEART;
    saveFav();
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

  on($('#lv-grid'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this) {
      if (t.getAttribute && t.getAttribute('data-fav')) { toggleFav(t); return; }
      if (t.getAttribute && t.getAttribute('data-open')) { open(t.getAttribute('data-open')); return; }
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
  var watch = setTimeout(function () {
    if (painted) return;
    window.AYShell.failCard('#lv-grid', window.AYShell.errText(null, 'تعذّر جلب القنوات من السيرفر.'), true);
    var c = $('#lv-count');
    if (c) c.textContent = '—';
  }, 9000);

  window.AYData.liveCats(pl, function (e1, cats) {
    if (cats && cats.length) $('#lv-cats').innerHTML = chipsHTML(cats);
    window.AYData.live(pl, function (err, list) {
      if (err || !list || !list.length) {
        clearTimeout(watch);
        window.AYShell.failCard('#lv-grid', window.AYShell.errText(err, 'تعذّر جلب القنوات من السيرفر.'), true);
        $('#lv-count').textContent = '—';
        return;
      }
      painted = true;
      clearTimeout(watch);
      state.all = list;
      /* قائمة القنوات بتتحفظ مختصرة: المشغّل بيقراها عشان ينقل بين القنوات من جوّه من غير ما يعيد جلبها */
      try {
        var slim = list.slice(0, 400).map(function (x) {
          return { id: String(x.stream_id), n: String(x.name || ''), i: String(x.stream_icon || ''), c: String(x.category_id || '') };
        });
        localStorage.setItem('aytv.chlist.v1', JSON.stringify(slim));
      } catch (e) {}
      sortChannels();
      if (window.AYShell && window.AYShell.saveCounts) window.AYShell.saveCounts(list.length, null, null);
      render();
      document.body.setAttribute('data-loaded', '1');
    });
  });
})();
