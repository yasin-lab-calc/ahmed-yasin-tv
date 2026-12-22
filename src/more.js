/* «عرض الكل»: one row opened as its own screen, same poster grid as the
   catalogue. ES5, no framework, everything offline. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl) { location.replace('index.html'); return; }

  var POS_KEY = 'aytv.pos.v1';
  var q = {};
  location.search.replace(/[?&]([^=&]+)=([^&]*)/g, function (m, k, v) {
    q[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
    return m;
  });

  var kind = q.k || 'new';
  var title = q.t || 'الكل';
  var catId = q.c || '';
  /* a series row's «عرض الكل» filters the series categories by the same words
     the row was built from, so the screen shows exactly the row it came from */
  var reArg = null;
  try { reArg = q.re ? new RegExp(q.re, 'i') : null; } catch (e) { reArg = null; }
  var arNum = window.AYShell.arNum;

  function resumeAll() {
    var all = {}, k, out = [];
    try { all = JSON.parse(localStorage.getItem(POS_KEY)) || {}; } catch (e) { all = {}; }
    for (k in all) if (all.hasOwnProperty(k) && all[k] && Number(all[k].pos) > 5) out.push(all[k]);
    out.sort(function (a, b) { return Number(b.ts) - Number(a.ts); });
    return out;
  }

  function card(it) {
    return '<article class="pc" data-id="' + it.id + '" data-kind="' + (it.kind || 'vod') + '"' +
      ' data-name="' + String(it.name || '').replace(/"/g, '&quot;') + '"' +
      ' data-poster="' + String(it.poster || '').replace(/"/g, '&quot;') + '">' +
      '<div class="pc-poster">' +
        (it.rating ? '<span class="pc-rate">★ ' + arNum(it.rating) + '</span>' : '') +
        '<img referrerpolicy="no-referrer" alt="" loading="lazy" src="' + (it.poster || '') + '">' +
      '</div>' +
      '<span class="pc-name">' + it.name + '</span>' +
    '</article>';
  }

  /* ---------- windowing ----------
     The same band as the catalogue grid: one screen of cards plus a screen of
     margin, with the hidden rows carried by the grid's padding. A row opened
     from the home screen can be the whole library, and 600 cards in the DOM is
     the cost this screen was paying for every card nobody had scrolled to. */
  var WIN = { list: [], cols: 3, rowH: 0, start: -1, end: -1, srow: -1, erow: -1,
              baseTop: 0, baseBottom: 0, guard: 0 };

  function gridEl() { return $('#cat-grid'); }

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
    for (i = a; i < b && i < list.length; i++) h += card(list[i]);
    return h;
  }
  function winPaint(force) {
    var g = gridEl(), list = WIN.list;
    if (!g || !list.length) return;
    if (!WIN.rowH) winMeasure(g);
    var v = winVisible(list.length);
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
    if (!WIN.guard) {
      var m = winRowH(g);
      if (m > 1 && Math.abs(m - WIN.rowH) > 1) {
        WIN.rowH = m; WIN.guard = 1; winPaint(true); WIN.guard = 0;
      }
    }
  }
  var winRaf = 0;
  function onWinScroll() {
    if (winRaf) return;
    winRaf = requestAnimationFrame(function () {
      winRaf = 0;
      if (WIN.list.length) winPaint(false);
    });
  }

  function render(items) {
    $('#more-title').textContent = title;
    $('#more-count').textContent = items.length ? arNum(items.length) + ' عنوان' : 'مفيش حاجة هنا';
    document.body.setAttribute('data-count', String(items.length));
    document.body.setAttribute('data-loaded', '1');
    var g = gridEl();
    if (!items.length) {
      WIN.list = []; WIN.start = -1; WIN.end = -1; WIN.srow = -1; WIN.erow = -1;
      if (g) { g.style.paddingTop = ''; g.style.paddingBottom = ''; g.innerHTML = '<p class="cat-empty">مفيش حاجة في القسم ده.</p>'; }
      return;
    }
    WIN.list = items;
    WIN.start = -1; WIN.end = -1; WIN.srow = -1; WIN.erow = -1;
    if (g) winMeasure(g);
    winPaint(true);
  }

  on($('#btn-back'), 'click', function () {
    if (history.length > 1) history.back(); else location.href = 'home.html';
  });

  on($('#cat-grid'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this) {
      if (t.getAttribute && t.getAttribute('data-id')) {
        var id = t.getAttribute('data-id');
        if (t.getAttribute('data-kind') === 'resume') {
          var r = null, all = resumeAll(), i;
          for (i = 0; i < all.length; i++) if (String(all[i].id) === String(id)) r = all[i];
          if (!r) return;
          location.href = 'player.html?id=' + encodeURIComponent(r.id) +
            '&title=' + encodeURIComponent(r.name) +
            '&poster=' + encodeURIComponent(r.poster || '') +
            '&pos=' + Math.floor(Number(r.pos) || 0) + '&dur=' + Math.floor(Number(r.dur) || 0);
          return;
        }
        window.AYShell.openWork({
          id: id,
          kind: t.getAttribute('data-kind') === 'series' ? 'series' : 'film',
          name: t.getAttribute('data-name') || '',
          poster: t.getAttribute('data-poster') || ''
        });
        return;
      }
      t = t.parentNode;
    }
  });

  on($('#scroll'), 'scroll', onWinScroll);
  on(window, 'resize', function () {
    WIN.rowH = 0;
    WIN.start = -1; WIN.end = -1; WIN.srow = -1; WIN.erow = -1;
    if (WIN.list.length) winPaint(true);
  });

  window.AYShell.init('home');

  if (kind === 'continue') {
    render(resumeAll().map(function (r) {
      return { id: r.id, name: r.name, poster: r.poster, kind: 'resume' };
    }));
    return;
  }

  /* series: the same screen, from the series list, opening the series page */
  if (kind === 'series' || kind === 'scat') {
    window.AYData.seriesCats(pl, function (e1, scats) {
      window.AYData.series(pl, function (e2, sers) {
        if (e2 || !sers || !sers.length) {
          if (window.AYShell.failCard('#cat-grid', window.AYShell.errText(e2, 'مش قادر أجيب القائمة من السيرفر.'))) {
            $('#more-count').textContent = '—';
          }
          return;
        }
        var all = sers.map(function (v) {
          return { id: v.series_id, name: v.name, poster: v.cover, cat: String(v.category_id),
            rating: v.rating, added: window.AYShell.addedTs(v.added), kind: 'series' };
        });
        var only = all;
        if (kind === 'scat') {
          if (catId) {
            only = all.filter(function (x) { return x.cat === String(catId); });
          } else if (reArg) {
            var ids = {}, i;
            for (i = 0; i < (scats || []).length; i++) {
              if (reArg.test(String(scats[i].category_name))) ids[String(scats[i].category_id)] = 1;
            }
            only = all.filter(function (x) { return ids[x.cat]; });
          }
        }
        render(only.sort(window.AYShell.byAdded));
      });
    });
    return;
  }

  /* the whole film list one category at a time, so no single response has to
     travel the whole list on a weak line */
  window.AYData.vodCats(pl, function (e0, cats) {
  window.AYData.vodByCats(pl, cats || [], null, function (err, items) {
    if (err || !items || !items.length) {
      /* never wipe a grid that is already on screen */
      if (window.AYShell.failCard('#cat-grid', window.AYShell.errText(err, 'مش قادر أجيب القائمة من السيرفر.'))) {
        $('#more-count').textContent = '—';
      }
      return;
    }
    var list = items.map(function (v) {
      var yv = v.year || v.releaseDate || v.release_date || v.releasedate || '';
      var ym = String(yv).match(/(19|20)[0-9]{2}/);
      return { id: v.stream_id, name: v.name, poster: v.stream_icon, cat: String(v.category_id),
        rating: v.rating, year: ym ? ym[0] : '', added: window.AYShell.addedTs(v.added) };
    });
    var byNew = window.AYShell.byAdded;

    if (kind === 'cat') {
      render(list.filter(function (x) { return x.cat === String(catId); }).sort(byNew));
      return;
    }
    /* «عرض الكل» بتاع صف سنة: نفس السنة بالظبط، من غير ما يظهر فيلم من سنة تانية */
    if (kind === 'year' && q.y) {
      render(list.filter(function (x) { return String(x.year) === String(q.y); }).sort(byNew));
      return;
    }
    if (kind === 'rate') {
      var rateOf = function (x) {
        var r = parseFloat(String(x.rating).replace(',', '.'));
        return isFinite(r) ? r : 0;
      };
      render(list.filter(function (x) { return rateOf(x) > 0; })
        .sort(function (a, b) { return rateOf(b) - rateOf(a); }));
      return;
    }
    if (kind === 'programs' || kind === 'anime') {
      var re = kind === 'programs' ? /برامج|برنامج|program/i : /أنمي|انمي|أنيمي|anime/i;
      window.AYData.vodCats(pl, function (e2, cats) {
        var ids = {}, i;
        for (i = 0; i < (cats || []).length; i++) if (re.test(String(cats[i].category_name))) ids[String(cats[i].category_id)] = 1;
        var only = list.filter(function (x) { return ids[x.cat]; });
        render((only.length ? only : list).sort(byNew));
      });
      return;
    }
    render(list.sort(byNew));
  });
  });
})();
