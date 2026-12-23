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
    return String(text == null ? '' : text).replace(/[0-9]/g, function (d) { return String(d); });
  }
  var state = { data: null, season: 1, id: q.id || '9000' };
  /* صفحة العمل بتخدم المسلسل والفيلم: الخريطة (بند ٢٢) بتقول الكارت بيفتح
     صفحة التفاصيل، والفيلم ملوش مواسم ولا حلقات */
  var KIND = (q.kind === 'vod') ? 'vod' : 'series';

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
      var sn = Number(list[i].season_number);
      /* البانل بيبعت 0 للمسلسلات اللي ملهاش مواسم: 0 مش موسم، ومايتعرضش
         كشرايبة «الموسم 0». لو مفيش مواسم حقيقية خالص، بنسيب موسم واحد بس
         بالحلقات اللي عنده (مش بنخفي حلقات) */
      if (sn >= 1) out.push({ n: sn, name: list[i].name || '' });
    }
    if (!out.length && d.episodes && !Array.isArray(d.episodes)) {
      for (k in d.episodes) if (d.episodes.hasOwnProperty(k) && Number(k) >= 1) out.push({ n: Number(k), name: '' });
      out.sort(function (a, b) { return a.n - b.n; });
    }
    if (!out.length && d.episodes && !Array.isArray(d.episodes)) {
      /* كله 0: نعرض الحلقات تحت موسم واحد بدل ما الشاشة تفضل فاضية */
      out.push({ n: Number(state.season) || 1, name: '' });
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
      /* item 54: كل حلقة بصورة مصغّرة + عنوان + وصف صغير. الصورة من البانل لو
         بعتها، ولو مبعتش بنحط بلاش مكتوب فيه رقم الحلقة — مفيش صورة وهمية */
      var eInfo = e.info || {};
      var thumb = eInfo.movie_image || e.movie_image || eInfo.cover_big || '';
      var desc = eInfo.plot || e.plot || '';
      if (!desc) desc = e.duration || eInfo.duration || '';
      h += '<button class="dt-ep" type="button" data-src="' + epSrc(e) + '" data-title="' +
        encodeURIComponent((state.data.info && state.data.info.name ? state.data.info.name + ' — ' : '') + 'الحلقة ' + (e.episode_num || i + 1)) + '">' +
        /* المربع الفاضي بيسوء أكتر من مفيش مربع: لو الصورة مش موجودة، أو
           البانل بعت صورة ١×١ شفافة، بنشيلها ونكتب رقم الحلقة بتباين واضح */
        '<span class="dt-ep-th' + (thumb ? '' : ' is-empty') + '">' +
          (thumb ? '<img referrerpolicy="no-referrer" loading="lazy" src="' + thumb + '" alt=""' +
            ' onerror="this.parentNode.classList.add(\'is-empty\');this.remove()"' +
            ' onload="if(this.naturalWidth<=1){this.parentNode.classList.add(\'is-empty\');this.remove();}">' : '') +
          '<b class="dt-ep-n">' + arNum(e.episode_num || i + 1) + '</b>' +
        '</span>' +
        '<span class="dt-ep-txt"><span class="dt-ep-t">' + ar(e.title || ('الحلقة ' + (i + 1))) + '</span>' +
        '<span class="dt-ep-d">' + ar(desc) + '</span></span></button>';
    }
    $('#dt-eps').innerHTML = h || '<p class="dt-ep-d">لا توجد حلقات في هذا الموسم.</p>';
  }

  /* أرقام المواسم بالحروف: الرقم ٥ بالخط العربي شكله دايرة زي الصفر،
     فكان بيقرا غلط على إنه «الموسم 0». الحروف مابتتلخبطش. */
  var SEASON_ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس',
    'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر'];
  var SEASON_COUNT_WORD = { 3: 'ثلاثة', 4: 'أربعة', 5: 'خمسة', 6: 'ستة', 7: 'سبعة', 8: 'ثمانية', 9: 'تسعة', 10: 'عشرة' };
  function seasonLabel(n) {
    var w = SEASON_ORD[n - 1];
    return w ? ('الموسم ' + w) : ('موسم ' + n);
  }
  /* البانل بيسمّي الموسم «الموسم 5» بالرقم، و٥ بالخط العربي شكلها زي الصفر
     فبتتقري «الموسم 0». بنحوّل الاسم الرقمي لحروف، وأي اسم تاني من البانل
     بيفضل زي ما هو */
  function seasonText(name, n) {
    var t = (name || '').trim();
    if (!t || /^(الموسم|موسم|Season|season)\s*[0-9٠-٩]+$/.test(t)) return seasonLabel(n);
    return t;
  }
  function renderSeasons() {
    var list = seasonList(), h = '', i;
    for (i = 0; i < list.length; i++) {
      var n = list[i].n;
      h += '<button class="dt-season' + (n === Number(state.season) ? ' is-on' : '') + '" type="button" data-season="' + n + '">' +
        ar(seasonText(list[i].name, n)) + '</button>';
    }
    $('#dt-seasons').innerHTML = h;
  }

  function fill() {
    var skMore = document.getElementById('dt-more');
    if (skMore) skMore.style.display = '';
    var info = (state.data && state.data.info) || {};
    var eps = info.episodes || 0, seasons = info.seasons || 0;
    /* لو البانل مبعتش بوستر، مكانه مايفضلش فاضي: خلفية بلون مشتق من اسم
       العمل والاسم بخط كبير في نص المكان */
    var back = $('#dt-back');
    if (info.cover) {
      $('#dt-back-img').src = info.cover;
      back.classList.remove('sk', 'is-plain');
      document.body.classList.remove('dt-plain');
    } else if (back) {
      document.body.classList.add('dt-plain');
      var nm = info.name || q.title || 'مسلسل';
      var h = 0, ci;
      for (ci = 0; ci < nm.length; ci++) h = (h * 31 + nm.charCodeAt(ci)) % 360;
      back.classList.add('is-plain');
      back.classList.remove('sk');
      back.style.background = 'linear-gradient(160deg, hsl(' + h + ' 46% 26%) 0%, hsl(' + ((h + 40) % 360) + ' 52% 14%) 60%, #06101F 100%)';
      var big = back.querySelector('.dt-back-name');
      if (!big) {
        big = document.createElement('span');
        big.className = 'dt-back-name';
        back.appendChild(big);
      }
      big.textContent = nm;
    }
    $('#dt-name').textContent = info.name || q.title || 'مسلسل';
    WORK.name = info.name || WORK.name;
    WORK.poster = info.cover || info.cover_big || WORK.poster;
    if (heartBtn) heartBtn.classList.toggle('is-on', window.AYShell.workFav.has(state.id));
    /* «٠ مواسم» مش معلومة: لو البانل مبعتش عدد مواسم بنشيل الجزء ده */
    var bitsInfo = ['عربي'];
    /* عدد المواسم بالحروف: «٥ مواسم» الرقم فيها شكله زي الصفر فبيتقري «٠ مواسم» */
    var sn = Number(seasons);
    if (sn === 1) bitsInfo.push('موسم واحد');
    else if (sn === 2) bitsInfo.push('موسمان');
    else if (sn >= 3 && sn <= 10) bitsInfo.push(SEASON_COUNT_WORD[sn] + ' مواسم');
    else if (sn > 10) bitsInfo.push(arNum(sn) + ' موسم');
    if (Number(eps) >= 1) bitsInfo.push(arNum(eps) + ' حلقة');
    if (info.year) bitsInfo.push(arNum(String(info.year)));
    $('#dt-info').textContent = bitsInfo.join(' · ');
    $('#dt-score').textContent = info.rating || '—';
    $('#dt-plot').textContent = info.plot || '';
    /* this line was hardcoded to a made-up 47%: a bar that never moves reads
       as a load that never finishes. It only shows with a real position. */
    var pg = document.getElementById('dt-prog');
    if (pg) pg.style.display = 'none';
    renderCast(info);
    renderSeasons();
    renderEpisodes();
    document.body.setAttribute('data-loaded', '1');
  }

  /* more of the same genre */
  /* طاقم العمل: البانل بيبعت الأسماء نص مفصول بفواصل. مفيش صور ممثلين في
     البانل، فبنعرض دايرة بحرف الاسم الأول — مفيش صور مخترعة */
  function renderCast(info) {
    var sec = document.getElementById('dt-cast-sec');
    var row = document.getElementById('dt-cast');
    if (!sec || !row) return;
    var raw = String((info && (info.cast || info.actors)) || '').trim();
    var names = raw.split(/[,،|]/).map(function (x) { return x.trim(); }).filter(function (x) { return x; });
    if (!names.length) { sec.style.display = 'none'; row.innerHTML = ''; return; }
    var h = '', i;
    for (i = 0; i < names.length && i < 20; i++) {
      h += '<div class="dt-person"><i>' + names[i].charAt(0) + '</i><span>' + names[i] + '</span></div>';
    }
    row.innerHTML = h;
    sec.style.display = '';
  }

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

  /* فحص كل مرشحين الحلقة قبل أي تسليم: أول عنوان بيرد ٢٠٠/٢٠٦ هو اللي
     يروح للمشغّل. ولو كل العناوين ردّت بكود فشل، بنعرض كود كل عنوان بالحرف
     هنا في صفحة المسلسل بدل ما المشغّل يتفتح على عنوان ميت. ولو الأكواد كلها
     مش مقروءة (صفحة https وبانل http)، بنسلّم أول مرشح — mp4 الأول — والمشغّل
     بيكمّل على المرشح اللي بعده لو فشل. */
  function pickAddress(ep, cb) {
    var pl = window.AYStore && window.AYStore.active ? window.AYStore.active() : null;
    var cands = [], log = [], i = 0;
    try { cands = (window.AYData && window.AYData.epCandidates) ? (window.AYData.epCandidates(pl, ep) || []) : []; } catch (e) { cands = []; }
    if (!cands.length) { cb('', log); return; }
    function next() {
      if (i >= cands.length) {
        var real = false;
        for (var k = 0; k < log.length; k++) if (log[k].s) real = true;
        /* كل الأكواد مش مقروءة: منقفش قدام المستخدم بعنوان مش متأكد منه */
        cb(real ? '' : cands[0], log);
        return;
      }
      var u = cands[i++];
      window.AYData.probe(u, function (st) {
        log.push({ u: u, s: st });
        if (st === 200 || st === 206) { cb(u, log); return; }
        next();
      });
    }
    next();
  }

  function maskAddr(u) {
    return String(u || '').replace(/^(https?:\/\/[^\/]+\/series\/)[^\/?#]+\/[^\/?#]+\//i, '$1•••/•••/');
  }

  function showEpFail(log) {
    var box = document.getElementById('dt-epfail');
    if (!box) {
      box = document.createElement('div');
      box.id = 'dt-epfail';
      box.className = 'dt-epfail';
      var host = document.getElementById('dt-eps');
      if (host && host.parentNode) host.parentNode.insertBefore(box, host);
    }
    var rows = '';
    for (var i = 0; i < log.length; i++) {
      rows += '<div class="ef-row"><bdi dir="ltr">' + maskAddr(log[i].u) + '</bdi><span>' +
        (log[i].s ? ('كود ' + ar(String(log[i].s))) : 'مفيش رد') + '</span></div>';
    }
    box.innerHTML = '<b>مفيش عنوان حلقة بيرد</b>' +
      '<div class="ef-sub">جرّبنا كل العناوين دي وكلها فشلت:</div>' + rows;
    box.style.display = 'block';
    if (window.AYShell && window.AYShell.toast) window.AYShell.toast('مفيش عنوان حلقة بيرد');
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
      var _pu = 'player.html?title=' + title + '&ep=1' +
        '&ser=' + encodeURIComponent(String((state.data && state.data.info && (state.data.info.series_id || state.data.info.id)) || state.id || '')) +
        (ep && ep.id ? '&id=' + encodeURIComponent(ep.id) : '') +
        '&poster=' + encodeURIComponent(($('#dt-back-img') || {}).src || '') +
        (src ? '&src=' + encodeURIComponent(src) : ''); if (!window.AYPlay || !window.AYPlay(_pu, '')) location.href = _pu;
    };
    if (!ep) {
      /* a row without an episode record: its data-src is the panel's own link,
         which for his panel is a page-shaped path, not a stream address */
      var raw = t.getAttribute('data-src') || '';
      if (/^https?:\/\/[^\/]+\/series\/[^\/?#]+\/[^\/?#]+\/[^\/?#]+\.[a-z0-9]{2,5}/i.test(raw)) { go(raw); return; }
      go('');
      return;
    }
    /* نفحص كل المرشحين الأول، وبعدين نسلّم اللي بيرد */
    var box = document.getElementById('dt-epfail');
    if (box) box.style.display = 'none';
    pickAddress(ep, function (url, log) {
      if (url) { go(url); return; }
      showEpFail(log);
    });
  });

  on($('#dt-play'), 'click', function () {
    if (KIND === 'vod') {
      var inf = state.data && state.data.info ? state.data.info : {};
      var cand = [];
      try { cand = window.AYData.vodCandidates(pl, { stream_id: state.id, container_extension: inf.ext || '' }) || []; } catch (e0) { cand = []; }
      var pos0 = window.AYShell.savedPos ? window.AYShell.savedPos(state.id) : 0;
      var goFilm = function (at) {
        var _pu = 'player.html?id=' + encodeURIComponent(state.id) +
          '&title=' + encodeURIComponent(inf.name || '') +
          '&poster=' + encodeURIComponent(inf.cover || '') +
          (cand[0] ? '&src=' + encodeURIComponent(cand[0]) : '') +
          (at ? '&pos=' + Math.floor(at) : ''); if (!window.AYPlay || !window.AYPlay(_pu, '')) location.href = _pu;
      };
      if (pos0 > 5 && window.AYShell.resumePrompt) window.AYShell.resumePrompt(pos0, function () { goFilm(pos0); }, function () { goFilm(0); });
      else goFilm(0);
      return;
    }
    var first = episodesOf(state.season)[0];
    if (!first) return;
    var go = function (from) {
      epAddress(first, function (src) {
        var _pu = 'player.html?id=' + encodeURIComponent(first.id || '') + '&ep=1' +
          '&title=' + encodeURIComponent(((state.data.info || {}).name || '') + ' — الحلقة ' + (first.episode_num || 1)) +
          '&poster=' + encodeURIComponent(((state.data.info || {}).cover) || '') +
          (src ? '&src=' + encodeURIComponent(src) : '') +
          (from ? '&pos=' + Math.floor(from) : ''); if (!window.AYPlay || !window.AYPlay(_pu, '')) location.href = _pu;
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
    location.href = 'detail.html?id=' + encodeURIComponent(t.getAttribute('data-open')) +
      (t.getAttribute('data-kind') === 'vod' ? '&kind=vod' : '');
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
      if (ok) window.AYShell.toast('اتنسخ الرابط');
      else window.AYShell.linkBox(location.href);
    });
  });

  /* العنصر النشط في الدوك بيتبع نوع العمل: فيلم → الأفلام، مسلسل → المسلسلات */
  window.AYShell.init(KIND === 'vod' ? 'films' : 'series');

  /* أفلام شبهه: نفس نوع الفيلم من قايمة الأفلام، والاسم والصورة زي صف المسلسلات */
  function similarFilms() {
    var row = document.querySelector('#dt-similar');
    var sec = document.querySelector('.dt-similar');
    var title = document.querySelector('.dt-similar-title');
    if (title) title.textContent = 'أفلام شبهه';
    if (!row) return;
    window.AYData.vod(pl, function (err, list) {
      if (err || !list || !list.length) { if (sec) sec.style.display = 'none'; return; }
      var g = String((state.data && state.data.info && state.data.info.genre) || '').split(',')[0].trim();
      var h = '', n = 0, i, pass;
      for (pass = 0; pass < 2 && n < 10; pass++) {
        for (i = 0; i < list.length && n < 10; i++) {
          if (String(list[i].stream_id) === String(state.id)) continue;
          if (pass === 0 && g && String(list[i].genre || '').split(',')[0].trim() !== g) continue;
          h += '<button class="dt-sim" type="button" data-open="' + list[i].stream_id + '" data-kind="vod">' +
            '<span class="dt-sim-p"><img referrerpolicy="no-referrer" alt="" loading="lazy" src="' + (list[i].stream_icon || '') + '"></span>' +
            '<span class="dt-sim-n">' + (list[i].name || '') + '</span></button>';
          n++;
        }
      }
      row.innerHTML = h;
      if (sec) sec.style.display = n ? '' : 'none';
    });
  }

  /* الفيلم: نفس الصفحة، بس البيانات من get_vod_info ومفيش مواسم */
  function loadFilm() {
    window.AYData.vodInfo(pl, state.id, function (err, data) {
      if (err || !data || !data.info) { seasonsFailed(err); return; }
      var i2 = data.info || {}, md = data.movie_data || {};
      state.data = {
        info: {
          name: i2.name || md.name || q.title || 'فيلم',
          cover: i2.cover_big || i2.movie_image || i2.cover || q.poster || '',
          plot: i2.plot || i2.description || '',
          rating: i2.rating || '',
          year: String(i2.releasedate || i2.releaseDate || '').slice(0, 4),
          genre: i2.genre || '',
          cast: i2.cast || i2.actors || '',
          ext: md.container_extension || i2.container_extension || '',
          kind: 'vod'
        },
        episodes: {}
      };
      document.body.setAttribute('data-kind', 'vod');
      fill();
      /* المواسم والحلقات و«المزيد من هذا النوع» مالهاش معنى في فيلم */
      /* بنخفي القسم نفسه مش الأب: الأب هنا هو جسم الصفحة كله */
      ['#dt-seasons', '#dt-eps'].forEach(function (sel) {
        var el = document.querySelector(sel);
        if (el) el.style.display = 'none';
      });
      similarFilms();
    });
  }

  /* بند ١١٦: هيكل تحميل بشكل الصفحة نفسها (اسم · سطر معلومات · ملخص ·
     صفوف حلقات) بدل شاشة فاضية فيها زرار «تشغيل» على لا شيء. بيتبني قبل
     النداء، وأول ما البيانات توصل fill() بتكتب فوقه. */
  function skeleton() {
    var name = document.getElementById('dt-name'),
        info = document.getElementById('dt-info'),
        plot = document.getElementById('dt-plot'),
        eps = document.getElementById('dt-eps'),
        more = document.getElementById('dt-more'), i, h = '';
    if (name) name.innerHTML = '<span class="sk dt-sk-name"></span>';
    if (info) info.innerHTML = '<span class="sk dt-sk-info"></span>';
    if (plot) plot.innerHTML = '<span class="sk dt-sk-line"></span>' +
      '<span class="sk dt-sk-line w2"></span><span class="sk dt-sk-line w3"></span>';
    if (more) more.style.display = 'none';
    if (eps && KIND !== 'vod') {
      for (i = 0; i < 3; i++) {
        h += '<div class="dt-ep dt-ep-sk"><span class="dt-ep-th sk"></span>' +
          '<span class="dt-ep-txt"><span class="dt-ep-t sk"></span>' +
          '<span class="dt-ep-d sk"></span></span></div>';
      }
      eps.innerHTML = h;
    }
  }

  function loadInfo() {
    if (KIND === 'vod') { loadFilm(); return; }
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
      var _pr = 'player.html?id=' + encodeURIComponent(ep.id || '') + '&ep=1' +
        '&ser=' + encodeURIComponent(state.id || '') +
        '&title=' + encodeURIComponent(title) +
        '&poster=' + encodeURIComponent(((state.data.info || {}).cover) || '') +
        (src ? '&src=' + encodeURIComponent(src) : '') +
        (pick.pos > 5 ? '&pos=' + Math.floor(pick.pos) : ''); if (!window.AYPlay || !window.AYPlay(_pr, '')) location.replace(_pr);
    };
    epAddress(ep, go);
  }

  /* الهيكل بيتشال لما النداء يفشل: كارت خطأ جنب شرايط تحميل لامعة بيقول
     للمستخدم إن حاجة لسه بتحمّل وهو شايف رسالة فشل في نفس الوقت */
  function clearSkeleton() {
    ['dt-name', 'dt-info', 'dt-plot'].forEach(function (id) {
      var e = document.getElementById(id);
      if (e && e.querySelector && e.querySelector('.sk')) e.innerHTML = '';
    });
    var more = document.getElementById('dt-more');
    if (more && more.style.display === 'none') more.style.display = '';
    var eps = document.getElementById('dt-eps');
    if (eps) {
      var rows = eps.querySelectorAll('.dt-ep-sk');
      for (var k = 0; k < rows.length; k++) eps.removeChild(rows[k]);
    }
  }

  /* an empty season list is not "this series has no episodes": it is a call
     that did not answer, and it has to say so and offer the retry */
  function seasonsFailed(err) {
    clearSkeleton();
    var box = document.getElementById('dt-eps');
    var msg = (window.AYShell && window.AYShell.errText) ? window.AYShell.errText(err, 'مش قادر أحمّل الحلقات.') : 'مش قادر أحمّل الحلقات.';
    if (box) {
      box.innerHTML = '<div class="load-box"><p class="load-card">' + msg + '</p>' +
        '<button class="load-retry" type="button" id="dt-retry">' + (window.__ayT ? window.__ayT('إعادة المحاولة') : 'إعادة المحاولة') + '</button></div>';
      var b = document.getElementById('dt-retry');
      if (b) b.onclick = function () {
        box.innerHTML = '';
        loadInfo();
      };
    }
    var pg = document.getElementById('dt-prog');
    if (pg) pg.style.display = 'none';
  }

  /* العمل اللي مش في القائمة: كان بيفتح صفحة بعنوان فاضي وبوستر فاضي وأزرار
     «تشغيل» و«★» شغالة على لا شيء + «تعذّر تحميل الحلقات». بقى رسالة واحدة
     ومخرج واحد، ومفيش زرار بيعمل حاجة على الهوا */
  function unavailable() {
    var hide = ['dt-back', 'dt-name', 'dt-info', 'dt-play', 'dt-prog', 'dt-plot', 'dt-more',
      'dt-seasons', 'dt-heart', 'dt-share'];
    var i, el;
    for (i = 0; i < hide.length; i++) { el = document.getElementById(hide[i]); if (el) el.style.display = 'none'; }
    var sc = document.getElementById('dt-score');
    if (sc && sc.parentNode) sc.parentNode.style.display = 'none';
    var star = document.querySelector('.dt-star'); if (star) star.style.display = 'none';
    var box = document.getElementById('dt-eps');
    if (box) {
      box.innerHTML = '<div class="load-box"><p class="load-card">العمل ده مش متاح في قائمتك.</p>' +
        '<button class="load-retry" type="button" id="dt-home">رجوع للقنوات</button></div>';
      var b = document.getElementById('dt-home');
      if (b) b.onclick = function () { location.href = 'live.html'; };
    }
    var t = document.querySelector('h1, .dt-name');
    if (t) t.textContent = 'العمل ده مش متاح';
    if (window.AYApplyText) { try { window.AYApplyText(); } catch (e) {} }
  }

  /* بند ٥٦: صفحة المسلسل كانت الهيدر فيها ثابت في التزحلق في الاتجاهين.
     نفس سلوك صفحة الفيلم: يختفي لما تنزل ويرجع لما تطلع، وبيتجاهل
     الحركة أقل من ٤px عشان مايرفّش مع أول لمسة. */
  (function () {
    var top = document.getElementById('topbar'), sc = document.getElementById('scroll');
    if (!top || !sc) return;
    var last = sc.scrollTop || 0;
    sc.addEventListener('scroll', function () {
      var y = sc.scrollTop;
      if (Math.abs(y - last) < 4) return;
      if (y > last && y > 40) top.classList.add('is-hidden'); else top.classList.remove('is-hidden');
      last = y;
    }, false);
  })();

  if (!q.id || !/^\d+$/.test(String(q.id))) { unavailable(); return; }
  skeleton();
  loadInfo();
  similar();
})();
