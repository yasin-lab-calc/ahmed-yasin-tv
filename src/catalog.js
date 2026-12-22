/* Catalogue screens: films (get_vod_streams) and series (get_series).
   One file for both; the page says which list it wants in <body data-catalog>.
   The grid is built at its final size first, so posters land without a shift. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl) { location.replace('index.html'); return; }

  var kind = document.body.getAttribute('data-catalog') || 'films';
  var isSeries = kind === 'series';
  var SKELETON = 18;
  var state = { all: [], cat: 'all', sort: 'new', year: '', cats: [], chunks: 0, shown: 0, win: 0 };
  /* the two settings this screen honours, read once */
  var SET = function (k, d) { return (window.AYShell && window.AYShell.setting) ? window.AYShell.setting(k, d) : d; };
  if (kind === 'films') {
    var vs0 = SET('vodSort', 'new');
    if (vs0 === 'rate' || vs0 === 'name' || vs0 === 'new') state.sort = vs0;
  }
  var SHOW_RATE = SET('showRate', true) !== false;
  /* the sort bar has to show the order the screen is actually in, not the
     first button in the markup */
  (function syncSortBar() {
    var btns = $$('.cat-sort-btn'), i;
    for (i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('is-on', btns[i].getAttribute('data-sort') === state.sort);
    }
  })();

  /* Two shapes for the sort control, drawn for review on the same build:
       ?sortui=a   a small «ترتيب» button beside the title, menu under it
       ?sortui=b   a text line «مرتّب: الأحدث ‹» above the categories
     The old sort row was a second chip row next to the categories: the same
     shape for two different jobs. The sorting itself is unchanged: the same
     three buttons and the same handler, only the trigger differs. */
  var SORTUI = (String(location.search).match(/[?&]sortui=(a|b)/) || [])[1] || 'a';
  var SORT_LABEL = { 'new': 'الأحدث', name: 'الأبجدي', rate: 'التقييم', year: 'سنة الإنتاج' };
  var sortShape = (function () {
    var pick = $('#sort-pick'), line = $('#sort-line'), bar = $('#cat-sort');
    if (!bar) return { label: function () {}, close: function () {} };
    bar.classList.add('is-pop');
    if (SORTUI === 'b') { if (pick) pick.style.display = 'none'; }
    else if (line) line.style.display = 'none';
    function label() {
      var v = $('#sort-line-v');
      if (v) v.textContent = SORT_LABEL[state.sort] || '';
    }
    function toggle(force) {
      var open = typeof force === 'boolean' ? force : !bar.classList.contains('is-on');
      bar.classList.toggle('is-on', open);
      if (pick) pick.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (line) line.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    function hit(el, t) { return !!(el && t && (el === t || el.contains(t))); }
    on(pick, 'click', function (e) { e.stopPropagation(); toggle(); });
    on(line, 'click', function (e) { e.stopPropagation(); toggle(); });
    on(document, 'click', function (e) {
      if (hit(bar, e.target) || hit(pick, e.target) || hit(line, e.target)) return;
      toggle(false);
    });
    label();
    return { label: label, close: function () { toggle(false); } };
  })();

  /* a year may arrive as 2021, as Arabic-Indic digits, or inside a date: read
     the digits whatever their script, so ordering by year is not silently
     thrown away on a panel that writes them in Arabic */
  function yr(v) {
    var t = String(v == null ? '' : v).replace(/[\u0660-\u0669]/g, function (d) {
      return String(d.charCodeAt(0) - 0x0660);
    }).replace(/[\u06F0-\u06F9]/g, function (d) {
      return String(d.charCodeAt(0) - 0x06F0);
    });
    var m = t.match(/\d{4}/);
    return m ? Number(m[0]) : (Number(t.replace(/[^0-9]/g, '')) || 0);
  }
  var arNum = window.AYShell.arNum;

  function countText(n) {
    var word = isSeries ? 'مسلسل' : 'فيلم';
    if (n === 0) return 'لا توجد نتائج';
    if (n === 1) return word + ' واحد';
    if (n === 2) return word + 'ان';
    if (n <= 10) return arNum(n) + ' ' + (isSeries ? 'مسلسلات' : 'أفلام');
    return arNum(n) + ' ' + word;
  }

  function skeleton() {
    var h = '', i;
    for (i = 0; i < SKELETON; i++) {
      h += '<article class="pc"><div class="pc-poster sk"></div><span class="pc-name sk"></span>' +
        (isSeries ? '<span class="pc-meta sk"></span>' : '') + '</article>';
    }
    $('#cat-grid').innerHTML = h;
  }

  function cardHTML(it) {
    var meta = '';
    if (isSeries) {
      /* what the panel actually said. A series list that carries no counts
         used to print «موسم واحد · 0 حلقات» — a claim that the series has no
         episodes, which is not what «البانل مابيبعتش» means. */
      var bits = [];
      if (Number(it.seasons) > 0) bits.push(seasonsText(it.seasons));
      if (Number(it.episodes) > 0) bits.push(episodesText(it.episodes));
      if (bits.length) meta = '<span class="pc-meta">' + bits.join(' · ') + '</span>';
    }
    return '<article class="pc" tabindex="0" role="button" data-id="' + it.id + '">' +
      '<div class="pc-poster">' +
        (SHOW_RATE && it.rating ? '<span class="pc-rate">★ ' + arNum(it.rating) + '</span>' : '') +
        '<span class="pc-letter">' + letterOf(it.name) + '</span>' +
        '<img referrerpolicy="no-referrer" alt="" loading="lazy" decoding="async" data-p="' + String(it.cover || '').replace(/"/g, '&quot;') + '" src="' + it.cover + '">' +
      '</div>' +
      '<span class="pc-name">' + it.name + '</span>' + meta +
    '</article>';
  }

  /* the letter that stands in for a poster that never arrived: never a broken
     image icon, never alt text */
  function letterOf(n) {
    var t = String(n == null ? '' : n).replace(/^[\s\u064B-\u0652]+/, '');
    return t ? t.charAt(0) : '•';
  }

  /* 3..10 in words: the Arabic-Indic five and zero are the same shape on a
     TV at three metres, so the season count is never a bare digit */
  var WORDS = ['', 'موسم واحد', 'موسمان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];

  function seasonsText(n) {
    n = Number(n) || 0;
    if (n === 0) return 'موسم واحد';
    if (n === 1) return 'موسم واحد';
    if (n === 2) return 'موسمان';
    /* the count and its noun stay on one line: the pair wraps as a unit, so a
       card never ends up with a lone «حلقة» on its own line.
       Three to ten are written as words: «٥ مواسم» reads as «٠ مواسم» on the
       screen, because the Arabic-Indic five looks like a zero. */
    if (n <= 10) return WORDS[n] + '\u00A0مواسم';
    return arNum(n) + '\u00A0موسم';
  }

  function episodesText(n) {
    n = Number(n) || 0;
    if (n === 1) return 'حلقة واحدة';
    if (n === 2) return 'حلقتان';
    if (n <= 10) return arNum(n) + '\u00A0حلقات';
    return arNum(n) + '\u00A0حلقة';
  }

  /* only the groups this section really has items in, so a film list never
     offers a series group and the other way round */
  function chipsHTML(cats, items) {
    var h = '<button class="cat-chip is-on" type="button" data-cat="all">الكل</button>', i, used = {};
    for (i = 0; i < items.length; i++) used[String(items[i].cat)] = 1;
    for (i = 0; i < cats.length; i++) {
      var id = String(cats[i].category_id);
      if (!used[id]) continue;
      h += '<button class="cat-chip" type="button" data-cat="' + id + '">' + cats[i].category_name + '</button>';
    }
    return h;
  }

  /* سنوات الإنتاج اللي عندها أفلام فعلًا، الأحدث الأول. أقل من سنتين مش
     فلتر — زرار واحد مالوش معنى */
  function yearsHTML(items) {
    var seen = {}, years = [], i, y;
    for (i = 0; i < items.length; i++) {
      y = yr(items[i].year);
      if (y > 0 && !seen[y]) { seen[y] = 1; years.push(y); }
    }
    if (years.length < 2) return '';
    years.sort(function (a, b) { return b - a; });
    var en = window.__ayLang === 'en';
    var h = '<button class="cat-chip is-on" type="button" data-year="">' + (en ? 'All years' : 'كل السنوات') + '</button>';
    for (i = 0; i < years.length; i++) {
      h += '<button class="cat-chip" type="button" data-year="' + years[i] + '">' + arNum(years[i]) + '</button>';
    }
    return h;
  }

  function visible() {
    var list = state.all.filter(function (it) {
      if (!(state.cat === 'all' || String(it.cat) === state.cat)) return false;
      /* سنة الإنتاج فلتر حقيقي على القايمة، مش ترتيب بس: الأرقام جاية من
         عناوين البانل نفسها، ومفيش سنة مخترعة */
      if (state.year !== '' && String(yr(it.year)) !== String(state.year)) return false;
      return true;
    });
    /* المسلسلات بقت تتبع نفس الترتيب بالحرف: «الأحدث» = بالإضافة تنازلي،
       زي الأفلام — المستخدم بيدور على اللي اتضاف جديد على البانل، مش على سنة
       إنتاج العمل. سنة الإنتاج بقت اختيار لوحده في زرار الترتيب. */
    {
      if (state.sort === 'name') list.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
      else if (state.sort === 'rate') list.sort(function (a, b) { return Number(b.rating) - Number(a.rating); });
      else if (state.sort === 'year') list.sort(function (a, b) {
        var ya = yr(a.year), yb = yr(b.year);
        if (ya !== yb) return yb - ya;
        return window.AYShell.byAdded(a, b);
      });
      else list.sort(function (a, b) {
        /* newest first from the panel's own add date, read in whatever shape
           it sends it; when there is no date at all the year decides, then the
           id, instead of leaving the order to chance */
        var da = window.AYShell.addedTs(a.added), db = window.AYShell.addedTs(b.added);
        if (da !== db) return db - da;
        var ya = yr(a.year), yb = yr(b.year);
        if (ya !== yb) return yb - ya;
        return window.AYShell.idOf(b) - window.AYShell.idOf(a);
      });
    }
    return list;
  }

  /* ---------- windowing ----------
     A panel can answer with a thousand films. Every card in the DOM is what
     makes a genre change and a scroll cost real work on a TV box or an old
     receiver, so the grid holds one screen plus a screen of margin on each
     side and the rows above and below are carried by the grid's own padding.
     The list stays the source of truth and the DOM is a window onto it, so
     opening a film, sorting, the chips, the count and the back button all keep
     working exactly as they did. */
  var WIN = { list: [], cols: 3, rowH: 0, start: -1, end: -1, srow: -1, erow: -1,
              baseTop: 0, baseBottom: 0, guard: 0 };

  function gridEl() { return $('#cat-grid'); }

  /* the grid's own padding, read once, before anything is written to it */
  function winBase(g) {
    if (WIN.baseTop || WIN.baseBottom) return;
    var cs = getComputedStyle(g);
    WIN.baseTop = parseFloat(cs.paddingTop) || 0;
    WIN.baseBottom = parseFloat(cs.paddingBottom) || 0;
  }

  function winCols(g) {
    var t = '';
    try { t = getComputedStyle(g).gridTemplateColumns || ''; } catch (e) {}
    var n = t.split(/\s+/).filter(Boolean).length;
    return n > 0 ? n : 1;
  }

  /* the height of one row, measured from two real cards, never assumed */
  function winRowH(g) {
    var kids = g.children, d = 0;
    if (kids.length > WIN.cols) {
      d = kids[WIN.cols].getBoundingClientRect().top - kids[0].getBoundingClientRect().top;
    }
    if (d > 1) return d;
    if (WIN.rowH) return WIN.rowH;
    var h = kids.length ? kids[0].getBoundingClientRect().height : 0;
    var gap = parseFloat(getComputedStyle(g).rowGap) || 16;
    return (h || 200) + gap;
  }

  function winMeasure(g) {
    winBase(g);
    WIN.cols = winCols(g);
    WIN.rowH = winRowH(g);
  }

  /* the rows the screen can see right now */
  function winVisible(n) {
    var rows = Math.ceil(n / WIN.cols);
    var sc = $('#scroll'), g = gridEl();
    var st = sc ? sc.scrollTop : 0;
    var vh = sc ? sc.clientHeight : (window.innerHeight || 720);
    var gTop = 0;
    if (sc && g) gTop = g.getBoundingClientRect().top - sc.getBoundingClientRect().top + st;
    var vf = Math.floor((st - gTop - WIN.baseTop) / WIN.rowH);
    var vl = Math.floor((st + vh - gTop - WIN.baseTop) / WIN.rowH);
    if (vf < 0) vf = 0;
    if (vl < vf) vl = vf;
    if (vf > rows - 1) vf = rows - 1;
    if (vl > rows - 1) vl = rows - 1;
    return { rows: rows, vf: vf, vl: vl, vh: vh };
  }

  function cardsHTML(list, a, b) {
    var h = '', i;
    for (i = a; i < b && i < list.length; i++) h += cardHTML(list[i]);
    return h;
  }

  function winPaint(force) {
    var g = gridEl(), list = WIN.list;
    if (!g || !list.length) return;
    if (!WIN.rowH) winMeasure(g);
    var v = winVisible(list.length);
    /* a screen of rows on each side. The band is only rebuilt when the screen
       walks out of it, not on every scroll frame: scrolling inside the band
       costs two measurements and nothing else. */
    var margin = Math.max(2, Math.ceil(v.vh / WIN.rowH));
    var srow, erow;
    if (!force && WIN.srow >= 0 && v.vf >= WIN.srow && v.vl <= WIN.erow - 1 &&
        WIN.srow >= v.vf - margin - 1) {
      srow = WIN.srow; erow = WIN.erow;
    } else {
      srow = Math.max(0, v.vf - margin);
      erow = Math.min(v.rows, v.vl + 1 + margin);
      if (erow <= srow) erow = Math.min(v.rows, srow + 1);
    }
    if (!force && srow === WIN.srow && erow === WIN.erow) return;

    var s = srow * WIN.cols;
    var e = Math.min(list.length, erow * WIN.cols);
    /* the height is set before the cards are swapped, so a rebuild in the
       middle of a scroll never collapses the page and loses the position */
    g.style.paddingTop = (WIN.baseTop + srow * WIN.rowH) + 'px';
    g.style.paddingBottom = (WIN.baseBottom + (v.rows - erow) * WIN.rowH) + 'px';

    if (force || WIN.start < 0 || s >= WIN.end || e <= WIN.start) {
      g.innerHTML = cardsHTML(list, s, e);
    } else {
      if (s < WIN.start) g.insertAdjacentHTML('afterbegin', cardsHTML(list, s, WIN.start));
      if (e > WIN.end) g.insertAdjacentHTML('beforeend', cardsHTML(list, WIN.end, e));
      var i, dropTop = s - WIN.start, dropEnd = WIN.end - e;
      for (i = 0; i < dropTop; i++) if (g.firstElementChild) g.removeChild(g.firstElementChild);
      for (i = 0; i < dropEnd; i++) if (g.lastElementChild) g.removeChild(g.lastElementChild);
    }
    WIN.start = s; WIN.end = e; WIN.srow = srow; WIN.erow = erow;

    /* the first window may have been sized from the skeletons; once real cards
       are there, the row height is read again and the band is redrawn once */
    if (!WIN.guard) {
      var m = winRowH(g);
      if (m > 1 && Math.abs(m - WIN.rowH) > 1) {
        WIN.rowH = m;
        WIN.guard = 1;
        winPaint(true);
        WIN.guard = 0;
      }
    }
  }

  /* a new list: measure the grid, then paint the window that covers the screen */
  function winSet(list) {
    var g = gridEl();
    WIN.list = list || [];
    WIN.start = -1; WIN.end = -1; WIN.srow = -1; WIN.erow = -1;
    if (!WIN.list.length) return;
    if (g) winMeasure(g);
    winPaint(true);
    if (window.AYShell && window.AYShell.applyPosters) window.AYShell.applyPosters(g);
    if (window.AYPerf) window.AYPerf.mark();
  }

  /* nothing to show: the spacers go away with the list */
  function winClear() {
    var g = gridEl();
    WIN.list = [];
    WIN.start = -1; WIN.end = -1; WIN.srow = -1; WIN.erow = -1;
    if (g) { g.style.paddingTop = ''; g.style.paddingBottom = ''; }
  }

  /* the scroll only has to move the window when the screen leaves it */
  var winRaf = 0;
  function onWinScroll() {
    if (winRaf) return;
    winRaf = requestAnimationFrame(function () {
      winRaf = 0;
      if (WIN.list.length) winPaint(false);
    });
  }

  /* ---------- sections ----------
     «الكل» used to be one long grid: a thousand titles of every kind in one
     pile, which is what he meant by «كله سايح في بعضه». When no category is
     chosen the page now shows one block per category the panel named, each
     with its own header and its own newest-first strip. Choosing a category
     chip still gives the full grid with the sort row. */
  function sectionsEl() {
    var el = document.getElementById('cat-sections');
    if (!el) {
      el = document.createElement('div');
      el.id = 'cat-sections';
      el.className = 'cat-sections';
      var grid = $('#cat-grid');
      if (grid && grid.parentNode) grid.parentNode.insertBefore(el, grid);
    }
    return el;
  }

  function paintSections() {
    var box = sectionsEl();
    if (!box) return;
    var i, h = '';
    var cats = state.cats || [];
    for (i = 0; i < cats.length; i++) {
      var cid = String(cats[i].category_id);
      var list = state.all.filter(function (it) { return String(it.cat) === cid; });
      /* اختيار «ترتيب» لازم يبان في الصفوف كمان، مش في القايمة المسطّحة بس:
         الصفوف كانت دايمًا مرتبة بالإضافة فالزرار كان بيقول حاجة والقائمة حاجة */
      if (state.sort === 'name') list.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
      else if (state.sort === 'rate') list.sort(function (a, b) { return Number(b.rating) - Number(a.rating); });
      else if (state.sort === 'year') list.sort(function (a, b) {
        var ya = yr(a.year), yb = yr(b.year);
        if (ya !== yb) return yb - ya;
        return window.AYShell.byAdded(a, b);
      });
      else list.sort(window.AYShell.byAdded);
      if (list.length < 3) continue;
      var cards = '', k;
      for (k = 0; k < list.length && k < 12; k++) cards += cardHTML(list[k]);
      h += '<section class="cs-row row--' + (isSeries ? 'series' : 'film') + '">' +
        '<div class="cs-head"><h3 class="cs-name">' + cats[i].category_name + '</h3>' +
        '<span class="cs-count">' + countText(list.length) + '</span>' +
        '<button class="cs-more" type="button" data-cat="' + cid + '">عرض</button></div>' +
        '<div class="cs-track">' + cards + '</div></section>';
    }
    box.innerHTML = h || '';
    if (window.AYShell && window.AYShell.applyPosters) window.AYShell.applyPosters(box);
  }

  function render() {
    var list = visible();
    var box = sectionsEl();
    /* sections need the panel's categories: with none (a failed category
       call) the grid is the screen, never a hidden grid and an empty box */
    /* a chosen year is a filter over the whole list: showing the category
       sections instead would ignore it and leave the count unchanged */
    if (state.cat === 'all' && state.year === '' && state.all.length && (state.cats || []).length) {
      if (box) box.hidden = false;
      paintSections();
      var g0 = $('#cat-grid');
      if (g0) g0.hidden = true;
      winClear();
      $('#cat-count').textContent = countText(state.all.length);
      document.body.setAttribute('data-count', String(state.all.length));
      return;
    }
    if (box) box.hidden = true;
    var g1 = $('#cat-grid');
    if (g1) g1.hidden = false;
    if (!list.length) {
      winClear();
      $('#cat-grid').innerHTML = '<p class="cat-empty">مفيش حاجة في القسم ده.</p>';
    } else {
      winSet(list);
    }
    $('#cat-count').textContent = countText(list.length);
    document.body.setAttribute('data-count', String(list.length));
  }

  function open(id) {
    var it = null, i;
    for (i = 0; i < state.all.length; i++) if (String(state.all[i].id) === String(id)) it = state.all[i];
    if (!it) return;
    if (it.dev && it.url) {
      location.href = 'player.html?title=' + encodeURIComponent(it.name || '') + '&src=' + encodeURIComponent(it.url);
      return;
    }
    /* the tap is the play button: the player opens and loads the work.
       العنوان بيتبني هنا، والسجل قدامنا — المشغّل ما يستناش round trip. */
    var vSrc = '', vExt = '';
    try {
      var cand = window.AYData && window.AYData.vodCandidates ? window.AYData.vodCandidates(pl, it) : [];
      vSrc = (cand && cand[0]) || '';
      vExt = it.container_extension ? String(it.container_extension).replace(/^\./, '') : '';
    } catch (e) { vSrc = ''; vExt = ''; }
    /* فيلم: على المشغّل مباشرة بالعنوان جاهز، زي كارت الرئيسية بالحرف.
       مسلسل: راوت المسلسل زي ما هو (openWork) — مش بنلمسه. */
    if (!isSeries) {
      location.href = 'player.html?id=' + encodeURIComponent(it.id) +
        '&title=' + encodeURIComponent(it.name || '') +
        '&poster=' + encodeURIComponent(it.cover || it.stream_icon || '') +
        (vSrc ? '&src=' + encodeURIComponent(vSrc) : '') +
        (vExt ? '&ext=' + encodeURIComponent(vExt) : '');
      return;
    }
    window.AYShell.openWork({
      id: it.id,
      kind: 'series',
      name: it.name || '',
      poster: it.cover || it.stream_icon || ''
    });
  }

  /* تغيير القسم بسرعة مايدخلش الشاشة في إعادة رسم متراكمة:
     آخر اختيار بس هو اللي بيترسم، بعد ١٢٠ms */
  var renderSoon = (function () {
    var t = 0;
    return function () { clearTimeout(t); t = setTimeout(render, 120); };
  })();

  /* ---------- wiring ---------- */
  on($('#cat-chips'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !t.getAttribute('data-cat')) t = t.parentNode;
    if (!t || t === this) return;
    state.cat = t.getAttribute('data-cat');
    $$('.cat-chip').forEach(function (c) { c.classList.toggle('is-on', c === t); });
    renderSoon();
  });

  var yearsBox = document.getElementById('cat-years');
  if (yearsBox) on(yearsBox, 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !(t.hasAttribute && t.hasAttribute('data-year'))) t = t.parentNode;
    if (!t || t === this) return;
    state.year = t.getAttribute('data-year') || '';
    $$('#cat-years .cat-chip').forEach(function (c) { c.classList.toggle('is-on', c === t); });
    renderSoon();
  });

  on($('#cat-sort'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !t.getAttribute('data-sort')) t = t.parentNode;
    if (!t || t === this) return;
    state.sort = t.getAttribute('data-sort');
    $$('.cat-sort-btn').forEach(function (c) { c.classList.toggle('is-on', c === t); });
    sortShape.label();
    sortShape.close();
    render();
  });

  on(document.getElementById('cat-sections') || document.body, 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !(t.getAttribute && (t.getAttribute('data-cat') || t.getAttribute('data-id')))) t = t.parentNode;
    if (!t || t === this) return;
    var cid = t.getAttribute && t.getAttribute('data-cat');
    if (cid) {
      state.cat = cid;
      $$('.cat-chip').forEach(function (c) { c.classList.toggle('is-on', c.getAttribute('data-cat') === cid); });
      renderSoon();
      return;
    }
    var id = t.getAttribute('data-id');
    if (id) open(id);
  });

  /* a hold on a card asks for the work's own page; the tap still plays */
  on(document, 'pointerdown', function (e) {
    var t = e.target;
    while (t && t !== document.body && !(t.getAttribute && t.getAttribute('data-id'))) t = t.parentNode;
    if (!t || t === this || !window.AYShell.holdToDetails) return;
    var id = t.getAttribute('data-id'), it = null, i;
    for (i = 0; i < state.all.length; i++) if (String(state.all[i].id) === String(id)) it = state.all[i];
    if (!it) return;
    window.AYShell.holdToDetails(t, function () {
      location.href = (isSeries ? 'detail.html' : 'film.html') + '?id=' + encodeURIComponent(it.id) +
        '&title=' + encodeURIComponent(it.name || '') + '&poster=' + encodeURIComponent(it.cover || '');
    });
  });

  /* على document مش على #cat-grid: السكربت بيتحمّل قبل ما العنصر يتولد،
     فالمراسي كانت بتتربط على null والكارت مايفتحش من أول دوسة */
  on(document, 'click', function (e) {
    var t = e.target;
    while (t && t !== document) {
      if (t.getAttribute && t.getAttribute('data-id')) { open(t.getAttribute('data-id')); return; }
      if (t === document.body) return;
      t = t.parentNode;
    }
  });

  on($('#btn-shuffle'), 'click', function () {
    for (var i = state.all.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = state.all[i]; state.all[i] = state.all[j]; state.all[j] = tmp;
    }
    state.sort = 'shuffle';
    $$('.cat-sort-btn').forEach(function (c) { c.classList.remove('is-on'); });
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
    var grid = $('#cat-grid');
    var posters = $$('.pc-poster', grid);
    var cols = 0;
    if (posters.length) {
      var y0 = posters[0].getBoundingClientRect().top, i;
      for (i = 0; i < posters.length; i++) if (Math.abs(posters[i].getBoundingClientRect().top - y0) < 2) cols++;
    }
    return {
      vw: window.innerWidth, vh: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      cls: +window.__cls.toFixed(4),
      count: document.body.getAttribute('data-count'),
      cols: cols,
      firstPoster: R(posters[0]),
      firstName: R($('.pc-name', grid)),
      gridW: grid ? +grid.getBoundingClientRect().width.toFixed(2) : 0,
      dock: R($('.dock')),
      scrollH: $('#scroll') ? $('#scroll').scrollHeight : 0,
      scrollClient: $('#scroll') ? $('#scroll').clientHeight : 0
    };
  };

  on($('#scroll'), 'scroll', onWinScroll, { passive: true });
  on(window, 'resize', function () {
    WIN.rowH = 0;
    WIN.start = -1; WIN.end = -1; WIN.srow = -1; WIN.erow = -1;
    if (WIN.list.length) winPaint(true);
  });

  window.AYShell.init(kind === 'series' ? 'series' : 'films');
  skeleton();

  /* ---------- the list: cache first, then streamed in pieces ---------- */
  var CKEY = 'aytv.list.v1.' + (pl.id || 'x') + '.' + kind;
  var ACTION = isSeries ? 'get_series' : 'get_vod_streams';
  var CATS = isSeries ? 'get_series_categories' : 'get_vod_categories';

  function mapItem(it) {
    if (isSeries) {
      /* سنة الإنتاج لازم تتنقل مع العنصر: اختيار «سنة الإنتاج» كان بيقارن
         حقل مش موجود فيقع على ترتيب الإضافة ويبان الزرار ما بيعملش حاجة */
      return { id: it.series_id, name: it.name, cover: it.cover || it.poster || it.stream_icon || '', cat: it.category_id,
        seasons: it.seasons, episodes: it.episodes, rating: it.rating, added: it.added, year: it.year };
    }
    return { id: it.stream_id, name: it.name, cover: it.stream_icon || it.poster || it.cover || '', cat: it.category_id,
      rating: it.rating, added: it.added, year: it.year, direct: it.direct_source || '' };
  }

  /* The catalogue cache lives in IndexedDB, in chunks: localStorage caps at a
     few megabytes and the old guard (a string under 2,000,000 characters)
     meant a big library was never cached at all, so every open was cold. A
     small copy still goes to localStorage for the first synchronous paint. */
  var IDB_NAME = 'aytv.cat', IDB_STORE = 'lists';
  function idbOpen(cb) {
    try {
      var r = indexedDB.open(IDB_NAME, 1);
      r.onupgradeneeded = function () { try { r.result.createObjectStore(IDB_STORE); } catch (e) {} };
      r.onsuccess = function () { cb(r.result); };
      r.onerror = function () { cb(null); };
    } catch (e) { cb(null); }
  }
  function idbSet(kindKey, items) {
    idbOpen(function (db) {
      if (!db) return;
      try {
        var CH = 300, tx = db.transaction(IDB_STORE, 'readwrite'), st = tx.objectStore(IDB_STORE), i;
        st.put({ ts: Date.now(), count: items.length, chunks: Math.ceil(items.length / CH) || 1 }, kindKey + ':meta');
        for (i = 0; i < items.length; i += CH) st.put(items.slice(i, i + CH), kindKey + ':' + (i / CH));
        tx.oncomplete = function () { try { db.close(); } catch (e) {} };
        tx.onerror = function () { try { db.close(); } catch (e) {} };
      } catch (e) {}
    });
  }
  function idbGet(kindKey, cb) {
    idbOpen(function (db) {
      if (!db) { cb(null); return; }
      try {
        var tx = db.transaction(IDB_STORE, 'readonly'), st = tx.objectStore(IDB_STORE);
        var mq = st.get(kindKey + ':meta');
        mq.onerror = function () { cb(null); };
        mq.onsuccess = function () {
          var meta = mq.result;
          if (!meta || !meta.chunks) { cb(null); return; }
          var out = [], left = meta.chunks, i;
          var fin = function () {
            if (--left) return;
            var flat = [], j;
            for (j = 0; j < out.length; j++) if (out[j]) flat = flat.concat(out[j]);
            cb(flat.length ? { ts: meta.ts, items: flat } : null);
          };
          for (i = 0; i < meta.chunks; i++) {
            (function (n) {
              var rq = st.get(kindKey + ':' + n);
              rq.onsuccess = function () { out[n] = rq.result || []; fin(); };
              rq.onerror = function () { out[n] = []; fin(); };
            })(i);
          }
        };
      } catch (e) { cb(null); }
    });
  }

  /* the stored list is written in the shape this screen uses (id, cover, cat)
     on a cold load and in the panel's shape (stream_id, stream_icon) on a
     silent refresh. Reading it through mapItem turned every stored row into
     {id: undefined}: the second visit had no id on any card and no poster.
     One reader accepts both shapes instead of trusting one. */
  function fromCache(it) {
    if (it && it.id !== undefined && it.id !== null && it.id !== '') return it;
    return mapItem(it);
  }

  function cacheGet() {
    try {
      var o = JSON.parse(localStorage.getItem(CKEY));
      if (o && o.list && o.list.length) return o.list;
    } catch (e) {}
    return null;
  }
  /* writing a thousand films back to the device is not urgent: it happens
     when the browser is idle, never on the frame that opened the screen */
  function cacheSet(list) {
    /* the full list always goes to IndexedDB; the small copy for the first
       paint is written only when it fits, and both happen off the critical
       path */
    var write = function () {
      idbSet(kind, list);
      try {
        var small = list.length > 240 ? list.slice(0, 240) : list;
        var s = JSON.stringify({ ts: Date.now(), list: small });
        if (s.length < 1500000) localStorage.setItem(CKEY, s);
      } catch (e) {}
    };
    if (window.requestIdleCallback) requestIdleCallback(write, { timeout: 2000 });
    else setTimeout(write, 300);
  }

  function appendCards(items) {
    if (!items.length) return;
    /* Every order is a real order, including «الأحدث». The panel does not send
       its rows newest-first, so painting them as they land put whatever batch
       arrived first at the top of a screen that says «الأحدث» - and the same
       screen came out in a different order on the next open. Sort what has
       arrived and paint that. */
    render();
    document.body.setAttribute('data-loaded', '1');
    return;
    winSet(state.all);
    document.body.setAttribute('data-loaded', '1');
    document.body.setAttribute('data-count', String(state.all.length));
    document.body.setAttribute('data-chunks', String(state.chunks));
    var c = $('#cat-count');
    if (c) c.textContent = countText(state.all.length);
  }

  var silentBuf = null;
  /* mapping a thousand panel rows is real work; it happens a slice at a time so
     no single frame carries the whole library */
  function onChunk(items) {
    if (silentBuf) { silentBuf = silentBuf.concat(items); return; }
    var i = 0;
    (function slice() {
      var end = Math.min(items.length, i + 150), mapped = [], k;
      for (k = i; k < end; k++) mapped.push(mapItem(items[k]));
      state.all = kidsItems(state.all.concat(mapped));
      state.chunks++;
      appendCards(mapped);
      i = end;
      if (i < items.length) setTimeout(slice, 12);
    })();
  }

  /* الأقسام اللي مش للعيال ماتتعرضش خالص خلال وضع الأطفال، ولا أفلامها جوه القائمة الكاملة */
  var blockedCats = {};
  /* «إخفاء البالغين» إعداد مستقل عن وضع الأطفال: بيشتغل لوحده على كل الأقسام */
  function hideAdultOn() {
    return !!(window.AYShell && window.AYShell.setting && window.AYShell.setting('hideAdult', false));
  }
  function kidsCats(list) {
    if (!(window.AYKids && window.AYKids.on()) && !hideAdultOn()) return list;
    return list.filter(function (c) {
      var bad = window.AYKids.adult(c && (c.category_name || c.name));
      if (bad) blockedCats[String(c.category_id)] = 1;
      return !bad;
    });
  }
  function kidsItems(list) {
    if (!(window.AYKids && window.AYKids.on()) && !hideAdultOn()) return list;
    return list.filter(function (x) { return !blockedCats[String(x.cat)]; });
  }

  function loadCats(done) {
    window.AYData.api(pl, CATS, function (err, cats) {
      if (!err && Array.isArray(cats) && cats.length) {
        cats = kidsCats(cats);
        state.all = kidsItems(state.all);
        state.cats = cats;
        $('#cat-chips').innerHTML = chipsHTML(cats, state.all);
        var yb = document.getElementById('cat-years');
        if (yb) yb.innerHTML = yearsHTML(state.all);
      }
      if (done) done();
    });
  }

  /* one automatic retry, and the error card only after both attempts */
  var keep = [];
  function onWalk(items) {
    state.all = kidsItems(items.map(mapItem));
    state.chunks++;
    render();
  }

  function fetchOnce(attempt) {
    /* categories first, then one small request per category: the whole list in
       one answer is what a weak line waits on. A panel that ignores
       category_id is caught by the walk itself and answered with one plain
       request instead. */
    function walkOrWhole() {
      var walk = isSeries ? window.AYData.seriesByCats : window.AYData.vodByCats;
      /* the walk hands over the whole list so far after each category, so the
         screen is set to that list rather than adding it again */
      if (state.cats && state.cats.length && walk) { walk(pl, state.cats, onWalk, done); return; }
      window.AYData.streamList(pl, ACTION, onChunk, done);
    }
    function done(err) {
      if (!err) {
        cacheSet(silentBuf || state.all);
        if (silentBuf) { silentBuf = null; return; }
        loadCats();
        document.body.setAttribute('data-loaded', '1');
        document.body.setAttribute('data-count', String(state.all.length));
        $('#cat-count').textContent = countText(state.all.length);
        if (window.AYShell && window.AYShell.saveCounts && state.all.length) {
          if (isSeries) window.AYShell.saveCounts(null, null, state.all.length);
          else window.AYShell.saveCounts(null, state.all.length, null);
        }
        return;
      }
      if (attempt < 2) {
        keep = state.all.slice();          /* whatever already reached the screen */
        state.all = []; state.shown = 0; state.chunks = 0;
        fetchOnce(attempt + 1);
        return;
      }
      if (keep.length || state.all.length) {
        /* some of the list is on screen: keep it, never cover it with an error */
        if (!state.all.length) { state.all = keep; render(); }
        document.body.setAttribute('data-loaded', '1');
        document.body.setAttribute('data-partial', '1');
        return;
      }
      /* the skeletons are cards as far as failCard is concerned, so a dead
         panel left the screen shimmering forever with no word and no retry.
         Nothing real is on the grid here, so the placeholders go first. */
      var g0 = $('#cat-grid');
      if (g0 && !g0.querySelector('.pc-name:not(.sk)')) g0.innerHTML = '';
      /* تلات حالات مختلفة، مش رسالة واحدة: قائمة قنوات (مفيش أفلام أصلًا —
         دي مش غلطة)، نت مقطوع، أو رفض من السيرفر. الرسالة العامة كانت
         بتقول «تعذّر جلب القائمة من السيرفر» على قائمة قنوات سليمة. */
      var _pl0 = window.AYStore ? window.AYStore.active() : null;
      var _m3u = !!(_pl0 && _pl0.type === 'm3u');
      var _net = !err || err.net || err.status === 0 || /net|fetch|network|failed/i.test(String((err && (err.message || err.code)) || ''));
      if (_m3u) {
        if (window.AYShell.failCard('#cat-grid', 'قائمتك الحالية قنوات بس — ضيف قائمة فيها أفلام.', true)) {
          $('#cat-count').textContent = '٠';
          var _b0 = document.querySelector('#cat-grid .load-retry');
          if (_b0) { _b0.textContent = 'إضافة قائمة'; _b0.onclick = function () { location.href = 'index.html'; }; }
        }
      } else if (_net) {
        if (window.AYShell.failCard('#cat-grid', 'مفيش نت — القايمة محتاجة اتصال.', true)) {
          $('#cat-count').textContent = '٠';
          var _b1 = document.querySelector('#cat-grid .load-retry');
          if (_b1) { _b1.textContent = 'جرّب تاني'; _b1.onclick = function () { location.reload(); }; }
        }
      } else if (window.AYShell.failCard('#cat-grid', window.AYShell.errText(err, 'مش قادر أجيب القائمة من السيرفر.'))) {
        $('#cat-count').textContent = '٠';
      }
    }
    if (state.cats && state.cats.length) { walkOrWhole(); return; }
    loadCats(function () { walkOrWhole(); });
  }

  var cached = cacheGet();
  if (cached) {
    state.all = cached.map(fromCache);
    appendCards(state.all);
    document.body.setAttribute('data-cache', '1');
    /* the small copy above is only the first paint: the full list comes from
       IndexedDB straight after it, so a big library is warm on open */
    idbGet(kind, function (full) {
      if (!full || !full.items || full.items.length <= state.all.length) return;
      state.all = full.items.map(fromCache);
      render();
      document.body.setAttribute('data-cache', 'full');
    });
    /* A warm start paints the shelves only once the category list is in:
       without it paintSections() has nothing to group by, the grid is hidden
       and the screen stays empty on every reload. This was the reload bug. */
    loadCats(function () { render(); });
    /* the screen is already filled from the device: the network is only a
       background refresh, and a slow one changes nothing on screen */
    var age = 0;
    try { age = Date.now() - (JSON.parse(localStorage.getItem(CKEY)).ts || 0); } catch (e) { age = 1e9; }
    if (age > 600000) { silentBuf = []; fetchOnce(1); }
  } else {
    fetchOnce(1);
  }

  /* تحديث القوايم: الشل بيمسح نسخ القوايم كل المدة المختارة، والصفحة بتجيب من
     السيرفر من غير ما الشاشة تفضل فاضية — القديمة معروضة لحد ما الجديدة توصل */
  document.addEventListener('aytv-refresh', function () {
    if (document.visibilityState === 'hidden') return;
    silentBuf = [];
    fetchOnce(1);
  });

  /* حقل تجربة للمشغّل بملف محلي h264+aac، بيتفتح بـ?devmedia=1 بس.
     مش بيشتغل في الاستخدام العادي ولا بيأثر على أي حاجة. */
  if (/[?&]devmedia=1/.test(location.search)) {
    setTimeout(function () {
      state.all.unshift({
        id: 'devmedia1', dev: true, name: 'فيلم تجريبي (ملف محلي)',
        url: 'media/film.mp4', cover: '', rating: '8.0', year: '2026',
        cat: (state.all[0] && state.all[0].cat) || '0'
      });
      render();
      document.body.setAttribute('data-devmedia', '1');
    }, 1500);
  }
})();
