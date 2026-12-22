/* Favourites: the channels hearted on the channels screen (and anywhere else
   that uses the same store), read back and drawn as the same grid. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl) { location.replace('index.html'); return; }

  var arNum = window.AYShell.arNum;
  var fav = {};
  try { fav = JSON.parse(localStorage.getItem('aytv.fav.ch.v1')) || {}; } catch (e) { fav = {}; }

  var HEART_ON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9z"/></svg>';

  function save() {
    try { localStorage.setItem('aytv.fav.ch.v1', JSON.stringify(fav)); } catch (e) {}
  }

  function countText(n) {
    if (n === 0) return (window.AYL && window.AYL('لا توجد قنوات محفوظة')) || 'لا توجد قنوات محفوظة';
    if (n === 1) return 'قناة واحدة';
    if (n === 2) return 'قناتان';
    if (n <= 10) return arNum(n) + ' قنوات';
    return arNum(n) + ' قناة';
  }

  var all = [];
  var TAB = 'ch';
  var LOADED = false;

  function works() { return window.AYShell.workFav.list(); }

  function renderWorks() {
    var list = works();
    var box = $('#fv-works');
    var h = '', i;
    for (i = 0; i < list.length; i++) {
      var w = list[i];
      h += '<article class="fv" data-w="' + w.id + '">' +
        '<button class="fv-tile fv-poster" type="button" data-wopen="' + w.id + '" aria-label="' + (w.name || '') + '">' +
          (w.poster ? '<img referrerpolicy="no-referrer" alt="" loading="lazy" src="' + w.poster + '">' : '') +
        '</button>' +
        '<button class="fv-remove" type="button" data-wremove="' + w.id + '" aria-label="شيل من المفضلة">' + HEART_ON + '</button>' +
        '<span class="fv-name">' + (w.name || '—') + '</span>' +
      '</article>';
    }
    box.innerHTML = h;
  }

  /* one tab at a time: the channels he hearted, or the works */
  function showTab(tab) {
    TAB = tab === 'wk' ? 'wk' : 'ch';
    $$('.fv-tab').forEach(function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-tab') === TAB);
      b.setAttribute('aria-selected', b.getAttribute('data-tab') === TAB ? 'true' : 'false');
    });
    if (!LOADED) {
      /* لسه بنجيب: مفيش عدّاد ولا «لا توجد» قبل ما نعرف */
      $('#fv-empty').hidden = true;
      $('#fv-count').textContent = (window.AYL && window.AYL('بنجيب المفضلة…')) || 'بنجيب المفضلة…';
      $('#fv-n-ch').textContent = '…';
      $('#fv-n-wk').textContent = '…';
      document.body.setAttribute('data-tab', TAB);
      return;
    }
    var nCh = all.filter(function (ch) { return fav[String(ch.stream_id)]; }).length;
    var nWk = works().length;
    $('#fv-grid').hidden = TAB !== 'ch';
    $('#fv-works').hidden = TAB !== 'wk';
    $('#fv-n-ch').textContent = arNum(nCh);
    $('#fv-n-wk').textContent = arNum(nWk);
    var empty = TAB === 'ch' ? !nCh : !nWk;
    $('#fv-empty').hidden = !empty;
    if (empty) {
      var tr = function (x) { return (window.AYL && window.AYL(x)) || x; };
      $('#fv-empty-t').textContent = TAB === 'ch' ? tr('لا توجد قنوات في المفضلة بعد') : tr('لا توجد أعمال في المفضلة بعد');
      $('#fv-empty-s').textContent = TAB === 'ch'
        ? tr('دوس على القلب في أي قناة وهيظهر هنا.')
        : tr('دوس على القلب في أي فيلم أو مسلسل وهيظهر هنا.');
      $('#fv-go').textContent = TAB === 'ch' ? tr('افتح القنوات') : tr('افتح الأفلام');
    }
    $('#fv-count').textContent = TAB === 'ch' ? countText(nCh) : countWorks(nWk);
    document.body.setAttribute('data-tab', TAB);
  }

  function countWorks(n) {
    if (n === 0) return 'لا توجد أعمال محفوظة';
    if (n === 1) return 'عمل واحد';
    if (n === 2) return 'عملان';
    if (n <= 10) return arNum(n) + ' أعمال';
    return arNum(n) + ' عمل';
  }

  function render() {
    var list = all.filter(function (ch) { return fav[String(ch.stream_id)]; });
    var grid = $('#fv-grid');
    if (!list.length) {
      grid.innerHTML = '';
      $('#fv-empty').hidden = false;
    } else {
      $('#fv-empty').hidden = true;
      var h = '', i;
      for (i = 0; i < list.length; i++) {
        var ch = list[i];
        h += '<article class="fv" data-id="' + ch.stream_id + '">' +
          '<div class="fv-tile" data-open="' + ch.stream_id + '" role="button" tabindex="0">' +
            (ch.hd ? '<span class="fv-hd">HD</span>' : '') +
            '<img referrerpolicy="no-referrer" alt="" loading="lazy" src="' + ch.stream_icon + '">' +
          '</div>' +
          '<button class="fv-remove" type="button" data-remove="' + ch.stream_id + '" aria-label="شيل من المفضلة">' + HEART_ON + '</button>' +
          '<span class="fv-name">' + ch.name + '</span>' +
        '</article>';
      }
      grid.innerHTML = h;
    }
    document.body.setAttribute('data-count', String(list.length));
    renderWorks();
    showTab(TAB);
  }

  on($('#fv-grid'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this) {
      if (t.getAttribute && t.getAttribute('data-remove')) {
        delete fav[t.getAttribute('data-remove')];
        save(); render(); return;
      }
      if (t.getAttribute && t.getAttribute('data-open')) {
        var id = t.getAttribute('data-open'), ch = null, i;
        for (i = 0; i < all.length; i++) if (String(all[i].stream_id) === String(id)) ch = all[i];
        if (ch) {
          var base = 'player.html?title=' + encodeURIComponent(ch.name) + '&poster=' + encodeURIComponent(ch.stream_icon);
          location.href = ch.status === 'off' ? base + '&off=1'
            : base + '&src=' + encodeURIComponent(window.AYData.liveUrl(pl, ch)) + '&live=1';
        }
        return;
      }
      t = t.parentNode;
    }
  });

  on($('#fv-tabs'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this) {
      if (t.getAttribute && t.getAttribute('data-tab')) { showTab(t.getAttribute('data-tab')); return; }
      t = t.parentNode;
    }
  });

  on($('#fv-works'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this) {
      var rm = t.getAttribute && t.getAttribute('data-wremove');
      if (rm) {
        window.AYShell.workFav.remove(rm);
        renderWorks();
        showTab('wk');
        window.AYShell.toast('اتشال من المفضلة');
        return;
      }
      var op = t.getAttribute && t.getAttribute('data-wopen');
      if (op) {
        var one = null, list = works(), i;
        for (i = 0; i < list.length; i++) if (String(list[i].id) === String(op)) one = list[i];
        if (one) window.AYShell.openWork(one);
        return;
      }
      t = t.parentNode;
    }
  });

  on($('#fv-go'), 'click', function () { location.href = TAB === 'ch' ? 'live.html' : 'films.html'; });
  /* الخلط: ترتيب عشوائي حقيقي للشبكة، وضغطة تانية ترجّع الترتيب الأصلي */
  var shuffled = null;
  on($('#btn-shuffle'), 'click', function () {
    var grid = $('#fv-grid');
    if (!grid) return;
    var kids = Array.prototype.slice.call(grid.children);
    if (!kids.length) { window.AYShell.toast('مفيش حاجة تتخلط'); return; }
    if (shuffled) {
      kids = shuffled; shuffled = null;
      window.AYShell.toast('رجّع الترتيب');
    } else {
      shuffled = kids.slice();
      for (var i = kids.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = kids[i]; kids[i] = kids[j]; kids[j] = t;
      }
      window.AYShell.toast('اتخلط');
    }
    grid.innerHTML = '';
    for (var k = 0; k < kids.length; k++) grid.appendChild(kids[k]);
  });

  window.__probe = function () {
    var R = function (el) {
      if (!el) return null;
      var r = el.getBoundingClientRect();
      return { x: +r.left.toFixed(2), y: +r.top.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) };
    };
    var tiles = $$('.fv-tile');
    var cols = 0;
    if (tiles.length) {
      var y0 = tiles[0].getBoundingClientRect().top, i;
      for (i = 0; i < tiles.length; i++) if (Math.abs(tiles[i].getBoundingClientRect().top - y0) < 2) cols++;
    }
    return {
      vw: window.innerWidth, vh: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      count: document.body.getAttribute('data-count'),
      cols: cols, tiles: tiles.length,
      empty: !$('#fv-empty').hidden,
      first: R(tiles[0])
    };
  };

  window.AYShell.init('fav');
  window.addEventListener('pageshow', function () {
    renderWorks();
    showTab(TAB);
  });

  /* قبل ما القنوات توصل: هيكل تحميل بشكل الشبكة. الشاشة كانت بتقول
     «لا توجد قنوات محفوظة» وإحنا لسه بنجيب — كلام غلط في وش المستخدم */
  function renderSkeleton() {
    var grid = $('#fv-grid');
    if (!grid) return;
    $('#fv-empty').hidden = true;
    $('#fv-count').textContent = (window.AYL && window.AYL('بنجيب المفضلة…')) || 'بنجيب المفضلة…';
    var h = '', i;
    for (i = 0; i < 6; i++) {
      h += '<article class="fv"><div class="fv-tile sk"></div>' +
        '<span class="fv-name sk fv-sk-name"></span></article>';
    }
    grid.innerHTML = h;
  }
  renderSkeleton();

  window.AYData.live(pl, function (err, list) {
    all = list || [];
    LOADED = true;
    render();
    document.body.setAttribute('data-loaded', '1');
  });
})();
