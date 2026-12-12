/* Work detail (series): backdrop, name, the play button, the progress the app
   keeps, rating row, plot, seasons and their episodes, and more of the genre. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl) { location.replace('index.html'); return; }

  var q = {};
  location.search.replace(/[?&]([^=&]+)=([^&]*)/g, function (m, k, v) {
    q[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
    return m;
  });

  var arNum = window.AYShell.arNum;
  /* server strings can carry Latin digits; the app writes Arabic-Indic */
  function ar(text) {
    return String(text == null ? '' : text).replace(/[0-9]/g, function (d) { return '0123456789'.charAt(Number(d)); });
  }
  var state = { data: null, season: 1, id: q.id || '9000' };

  function arClock(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    return h > 0 ? arNum(h) + ':' + arNum(p2(m)) + ':' + arNum(p2(s)) : arNum(m) + ':' + arNum(p2(s));
  }

  /* Xtream panels answer with the episodes in a top-level map keyed by the
     season number ({"episodes":{"1":[...]}}), and some also carry a copy
     inside seasons[]. Both shapes are read here, plus a flat array. */
  function episodesOf(n) {
    var d = state.data || {}, i;
    var map = d.episodes;
    if (map && !Array.isArray(map) && map[String(n)]) return map[String(n)];
    if (Array.isArray(map)) {
      return map.filter(function (e) { return e && (e.season === undefined || Number(e.season) === Number(n)); });
    }
    var list = d.seasons || [];
    for (i = 0; i < list.length; i++) {
      if (Number(list[i].season_number) === Number(n)) return list[i].episodes || [];
    }
    return [];
  }

  /* the season list, built from whatever the panel gave us */
  function seasonList() {
    var d = state.data || {}, out = [], i, k;
    var list = d.seasons || [];
    for (i = 0; i < list.length; i++) {
      out.push({ n: Number(list[i].season_number) || (i + 1), name: list[i].name || '' });
    }
    if (!out.length && d.episodes && !Array.isArray(d.episodes)) {
      for (k in d.episodes) if (d.episodes.hasOwnProperty(k)) out.push({ n: Number(k), name: '' });
      out.sort(function (a, b) { return a.n - b.n; });
    }
    return out;
  }

  /* an episode row only carries an address when the panel sent a real one:
     host, /series/, the user, the password, the id and an extension. Anything
     else (his panel sends host/series/<user>) is left empty and the player
     builds the address from the id. */
  function epSrc(e) {
    var s = String((e && e.direct_source) || '');
    return /^https?:\/\/[^\/]+\/series\/[^\/?#]+\/[^\/?#]+\/[^\/?#]+\.[a-z0-9]{2,5}([?#]|$)/i.test(s) ? s : '';
  }

  function renderEpisodes() {
    var eps = episodesOf(state.season), h = '', i;
    for (i = 0; i < eps.length; i++) {
      var e = eps[i];
      h += '<button class="dt-ep" type="button" data-src="' + epSrc(e) + '" data-title="' +
        encodeURIComponent((state.data.info && state.data.info.name ? state.data.info.name + ' — ' : '') + 'الحلقة ' + (e.episode_num || i + 1)) + '">' +
        '<span class="dt-ep-num">' + arNum(e.episode_num || i + 1) + '</span>' +
        '<span class="dt-ep-txt"><span class="dt-ep-t">' + ar(e.title || ('الحلقة ' + (i + 1))) + '</span>' +
        '<span class="dt-ep-d">' + ar(e.duration || '') + '</span></span></button>';
    }
    $('#dt-eps').innerHTML = h || '<p class="dt-ep-d">لا توجد حلقات في هذا الموسم.</p>';
  }

  function renderSeasons() {
    var list = seasonList(), h = '', i;
    for (i = 0; i < list.length; i++) {
      var n = list[i].n;
      h += '<button class="dt-season' + (n === Number(state.season) ? ' is-on' : '') + '" type="button" data-season="' + n + '">' +
        ar(list[i].name || ('الموسم ' + n)) + '</button>';
    }
    $('#dt-seasons').innerHTML = h;
  }

  function fill() {
    var info = (state.data && state.data.info) || {};
    var eps = info.episodes || 0, seasons = info.seasons || 0;
    if (info.cover) { $('#dt-back-img').src = info.cover; $('#dt-back').classList.remove('sk'); }
    $('#dt-name').textContent = info.name || q.title || 'مسلسل';
    WORK.name = info.name || WORK.name;
    WORK.poster = info.cover || info.cover_big || WORK.poster;
    if (heartBtn) heartBtn.classList.toggle('is-on', window.AYShell.workFav.has(state.id));
    $('#dt-info').textContent = 'عربي · ' + arNum(seasons) + ' مواسم · ' + arNum(eps) + ' حلقة · ' + (info.year || '2026');
    $('#dt-score').textContent = info.rating || '—';
    $('#dt-plot').textContent = info.plot || '';
    /* this line was hardcoded to a made-up 47%: a bar that never moves reads
       as a load that never finishes. It only shows with a real position. */
    var pg = document.getElementById('dt-prog');
    if (pg) pg.style.display = 'none';
    renderSeasons();
    renderEpisodes();
    document.body.setAttribute('data-loaded', '1');
  }

  /* more of the same genre */
  function similar() {
    window.AYData.series(pl, function (err, list) {
      if (err || !list) return;
      var h = '', n = 0, i;
      for (i = 0; i < list.length && n < 10; i++) {
        if (String(list[i].series_id) === String(state.id)) continue;
        h += '<button class="dt-sim" type="button" data-open="' + list[i].series_id + '">' +
          '<span class="dt-sim-p"><img referrerpolicy="no-referrer" alt="" loading="lazy" src="' + list[i].cover + '"></span>' +
          '<span class="dt-sim-n">' + list[i].name + '</span></button>';
        n++;
      }
      $('#dt-similar').innerHTML = h;
    });
  }

  on($('#dt-seasons'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !t.getAttribute('data-season')) t = t.parentNode;
    if (!t || t === this) return;
    state.season = Number(t.getAttribute('data-season'));
    renderSeasons();
    renderEpisodes();
  });

  /* the episode's address is worked out the same way as a film's: the panel's
     own extension when it says one, then the plain shapes, first that answers
     wins. A season list without extensions used to send an empty address. */
  function epAddress(ep, done) {
    var pl = window.AYStore && window.AYStore.active ? window.AYStore.active() : null;
    /* the panel's direct_source is never the fallback: for his panel it is a
       page-shaped path (/live/<user>), and handing it over is what produced
       3003. No address is better: the player builds one from the id. */
    if (!pl || !window.AYData || !window.AYData.epResolve) { done(''); return; }
    var done2 = false;
    var cap = setTimeout(function () { if (!done2) { done2 = true; done(''); } }, 3000);
    window.AYData.epResolve(pl, ep, function (u) {
      if (done2) return;
      done2 = true; clearTimeout(cap); done(u || '');
    });
  }

  on($('#dt-eps'), 'click', function (e) {
    var t = e.target;
    /* an episode with no direct link still has the attribute, empty: walking
       on getAttribute() alone skipped every such row and the tap did nothing */
    while (t && t !== this && !(t.hasAttribute && t.hasAttribute('data-src'))) t = t.parentNode;
    if (!t || t === this) return;
    var title = t.getAttribute('data-title');
    var ep = null, list = episodesOf(state.season), i;
    for (i = 0; i < list.length; i++) {
      if (encodeURIComponent((state.data.info && state.data.info.name ? state.data.info.name + ' — ' : '') +
        'الحلقة ' + (list[i].episode_num || i + 1)) === title) { ep = list[i]; break; }
    }
    var go = function (src) {
      location.href = 'player.html?title=' + title + '&ep=1' +
        '&poster=' + encodeURIComponent(($('#dt-back-img') || {}).src || '') +
        (src ? '&src=' + encodeURIComponent(src) : '');
    };
    if (!ep) {
      /* a row without an episode record: its data-src is the panel's own link,
         which for his panel is a page-shaped path, not a stream address */
      var raw = t.getAttribute('data-src') || '';
      if (/^https?:\/\/[^\/]+\/series\/[^\/?#]+\/[^\/?#]+\/[^\/?#]+\.[a-z0-9]{2,5}/i.test(raw)) { go(raw); return; }
      go('');
      return;
    }
    epAddress(ep, go);
  });

  on($('#dt-play'), 'click', function () {
    var first = episodesOf(state.season)[0];
    if (!first) return;
    var go = function (from) {
      epAddress(first, function (src) {
        location.href = 'player.html?id=' + encodeURIComponent(first.id || '') + '&ep=1' +
          '&title=' + encodeURIComponent(((state.data.info || {}).name || '') + ' — الحلقة ' + (first.episode_num || 1)) +
          '&poster=' + encodeURIComponent(((state.data.info || {}).cover) || '') +
          (src ? '&src=' + encodeURIComponent(src) : '') +
          (from ? '&pos=' + Math.floor(from) : '');
      });
    };
    var pos = window.AYShell.savedPos ? window.AYShell.savedPos(first.id) : 0;
    if (pos > 5 && window.AYShell.resumePrompt) window.AYShell.resumePrompt(pos, function () { go(pos); }, function () { go(0); });
    else go(0);
  });

  on($('#dt-more'), 'click', function () {
    var p = $('#dt-plot');
    p.classList.toggle('is-open');
    this.textContent = p.classList.contains('is-open') ? 'أقل' : 'المزيد';
  });

  on($('#dt-similar'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !t.getAttribute('data-open')) t = t.parentNode;
    if (!t || t === this) return;
    location.href = 'detail.html?id=' + t.getAttribute('data-open');
  });

  on($('#btn-shuffle'), 'click', function () { window.AYShell.toast('الخلط شغال في الشبكة'); });

  window.__probe = function () {
    var R = function (el) {
      if (!el) return null;
      var r = el.getBoundingClientRect();
      return { x: +r.left.toFixed(2), y: +r.top.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) };
    };
    return {
      vw: window.innerWidth, vh: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      loaded: document.body.getAttribute('data-loaded') === '1',
      name: R($('#dt-name')), play: R($('#dt-play')),
      seasons: $$('.dt-season').length, eps: $$('.dt-ep').length,
      similar: $$('.dt-sim').length,
      scrollH: $('#scroll') ? $('#scroll').scrollHeight : 0
    };
  };

  /* the heart keeps the series and says what it did; the share copies the
     address for real and admits a copy the browser refused */
  var WORK = { id: state.id, name: q.title || '', poster: q.poster || '', kind: 'series' };
  var heartBtn = $('#dt-heart');
  if (heartBtn) heartBtn.classList.toggle('is-on', window.AYShell.workFav.has(state.id));
  on(heartBtn, 'click', function () {
    var added = window.AYShell.workFav.toggle(WORK);
    this.classList.toggle('is-on', added);
    window.AYShell.toast(added ? 'اتضاف للمفضلة' : 'اتشال من المفضلة');
  });
  on($('#dt-share'), 'click', function () {
    window.AYShell.copyLink(location.href, function (ok) {
      if (ok) window.AYShell.toast('تم نسخ الرابط');
      else window.AYShell.linkBox(location.href);
    });
  });

  window.AYShell.init('series');

  function loadInfo() {
    window.AYData.seriesInfo(pl, state.id, function (err, data) {
      if (err || !data) {
        seasonsFailed(err);
        return;
      }
      state.data = data;
      var list = seasonList();
      state.season = list.length ? list[0].n : 1;
      fill();
      if (!episodesOf(state.season).length && !list.length) seasonsFailed(null);
      /* a tap on a series card means play, not read: pick up where he left off
         — the last episode he watched, or the first one of a new series — and
         go. The page is still here when he opens it without this flag. */
      if (q.play === '1') autoPlay();
    });
  }

  /* the last episode he was on, across the seasons this page holds: the
     player writes a position per episode id, so the newest timestamp is the
     one he was watching. No history means the first episode. */
  function lastWatched() {
    var pos = {}, k, best = null;
    try { pos = JSON.parse(localStorage.getItem('aytv.pos.v1')) || {}; } catch (e) { pos = {}; }
    var eps = [], n, list;
    for (n in state.data && state.data.seasons ? state.data.seasons : {}) {
      if (!state.data.seasons.hasOwnProperty(n)) continue;
      list = episodesOf(Number(n));
      eps = eps.concat(list);
    }
    if (!eps.length) eps = episodesOf(state.season);
    for (k = 0; k < eps.length; k++) {
      var rec = pos[String(eps[k].id)];
      if (rec && Number(rec.pos) > 5 && (!best || Number(rec.ts) > Number(best.ts))) {
        best = { ep: eps[k], ts: Number(rec.ts), pos: Number(rec.pos) };
      }
    }
    return best || { ep: eps[0], ts: 0, pos: 0 };
  }

  function autoPlay() {
    var pick = lastWatched();
    if (!pick || !pick.ep) return;
    var ep = pick.ep;
    var title = ((state.data.info || {}).name || q.title || '') + ' — الحلقة ' + (ep.episode_num || 1);
    var go = function (src) {
      location.replace('player.html?id=' + encodeURIComponent(ep.id || '') + '&ep=1' +
        '&title=' + encodeURIComponent(title) +
        '&poster=' + encodeURIComponent(((state.data.info || {}).cover) || '') +
        (src ? '&src=' + encodeURIComponent(src) : '') +
        (pick.pos > 5 ? '&pos=' + Math.floor(pick.pos) : ''));
    };
    epAddress(ep, go);
  }

  /* an empty season list is not "this series has no episodes": it is a call
     that did not answer, and it has to say so and offer the retry */
  function seasonsFailed(err) {
    var box = document.getElementById('dt-eps');
    var msg = (window.AYShell && window.AYShell.errText) ? window.AYShell.errText(err, 'تعذّر تحميل الحلقات.') : 'تعذّر تحميل الحلقات.';
    if (box) {
      box.innerHTML = '<div class="load-box"><p class="load-card">' + msg + '</p>' +
        '<button class="load-retry" type="button" id="dt-retry">إعادة المحاولة</button></div>';
      var b = document.getElementById('dt-retry');
      if (b) b.onclick = function () {
        box.innerHTML = '';
        loadInfo();
      };
    }
    var pg = document.getElementById('dt-prog');
    if (pg) pg.style.display = 'none';
  }

  loadInfo();
  similar();
})();
