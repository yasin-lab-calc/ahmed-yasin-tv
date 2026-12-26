/* Home screen.
   The whole skeleton (hero box, row boxes, every poster box, every name line)
   is built with its final size before any request goes out. Data and posters
   only fill boxes that already exist, so nothing moves and CLS stays 0. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl) { location.replace('index.html'); return; }

  /* ten row boxes: the rows he named (newest series, Arabic series, foreign
     series, new programmes, new anime, the newest films, the top rated) and
     two left for whatever categories his panel actually has */
  var ROWS = 22, PER_ROW = 12;
  /* the strip carries the newest eight and stops: more cards meant more to
     paint and a longer slide, and the dots ran the whole width of the screen */
  var HERO_MAX = 7;
  /* the saved copy of the home rows. This name was used before it was ever
     declared, so every write threw and was swallowed by the try around it:
     the screen had no stored copy on any open, which is why it always began
     as a field of empty cards. */
  var CKEY = 'aytv.home.v1';
  var POS_KEY = 'aytv.pos.v1';

  /* resume points the player wrote: newest first */
  function resumeAll() {
    var all = {}, k, out = [];
    try { all = JSON.parse(localStorage.getItem(POS_KEY)) || {}; } catch (e) { all = {}; }
    /* the stored value does not carry its own key, and the card needs it to
       open the right title: without it the player was opened with id=undefined
       and the film never played */
    for (k in all) {
      if (!all.hasOwnProperty(k) || !all[k]) continue;
      var v = all[k];
      if (!(Number(v.pos) > 5)) continue;
      /* ser/ep لازم يعدّوا للكارت: من غيرهم كارت حلقة المسلسل كان بيروح
         للمشغل بدل صفحة المسلسل */
      out.push({ id: k, pos: v.pos, dur: v.dur, name: v.name, poster: v.poster, kind: v.kind,
        ser: v.ser || '', ep: v.ep || 0, ts: v.ts });
    }
    out.sort(function (a, b) { return Number(b.ts) - Number(a.ts); });
    return out;
  }
  function resumeOf(id) {
    var all = {};
    try { all = JSON.parse(localStorage.getItem(POS_KEY)) || {}; } catch (e) { all = {}; }
    return all[String(id)] || null;
  }
  function leftText(sec) {
    sec = Math.max(0, Math.floor(sec));
    var m = Math.floor(sec / 60), h = Math.floor(m / 60);
    m = m % 60;
    return h > 0 ? arNum(h) + ' س ' + arNum(m) + ' د' : arNum(m) + ' د';
  }
  var state = { items: [], pool: [], page: 0, fav: {}, series: [], sCats: [] };
  try { state.fav = JSON.parse(localStorage.getItem('aytv.fav.v1')) || {}; } catch (e) { state.fav = {}; }

  function saveFav() {
    try { localStorage.setItem('aytv.fav.v1', JSON.stringify(state.fav)); } catch (e) {}
  }

  function arNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return String(d); });
  }

  var STAR = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/></svg>';

  /* ---------- skeleton ---------- */
  function cardsHTML(n) {
    var h = '', i;
    for (i = 0; i < n; i++) {
      /* الكارت لازم يكون في ترتيب الفوكس: الريموت بيمشي على [tabindex]/a/button
         بس، وكان <article> بلا tabindex — يعني كروت الرئيسية كانت مستحيلة
         الوصول بالريموت على التلفزيون. */
      h += '<article class="card" tabindex="0" role="button"><div class="card-poster sk"><span class="card-num"></span></div>' +
        '<div class="card-name sk"></div></article>';
    }
    return h;
  }

  function buildShell() {
    var h = '', r;
    for (r = 0; r < ROWS; r++) {
      h += '<section class="row"><div class="row-head">' +
        /* no star glyph in the row header: the star already means a rating
           inside the cards, and a second, decorative meaning is noise */
        '<h3 class="row-title"><span class="row-name"></span></h3>' +
        '<button class="row-more" type="button" aria-label="عرض الكل"><span>عرض</span>' +
        '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6l-6 6 6 6"/></svg>' +
        '</button></div><div class="row-track">' + cardsHTML(PER_ROW) + '</div></section>';
    }
    $('#rows').innerHTML = h;

    var dots = '', i;
    for (i = 0; i < HERO_MAX; i++) dots += '<i></i>';
    $('#hero-dots').innerHTML = dots;
  }

  /* ---------- fill ---------- */
  /* a row is built when it comes near the screen: seven rows of cards built up
     front cost memory and main-thread time for cards nobody has looked at */
  var pendingRows = [];
  /* بعد ما كارت الفشل يطلع، مفيش صف جديد بيتضاف: كان صف «مفيش محتوى كفاية
     لسه» بيترسم تحت كارت الخطأ فيقول للمستخدم حاجتين متضادتين. */
  function failedNow() {
    return document.body.getAttribute('data-failed') === '1';
  }
  function queueRow(sec, title, items, moreUrl) {
    if (!sec) return;
    if (failedNow()) { if (sec.parentNode) sec.parentNode.removeChild(sec); return; }
    $('.row-name', sec).textContent = title;
    if (moreUrl) setMore(sec, moreUrl);
    pendingRows.push({ sec: sec, items: items });
  }
  function flushRow(p) {
    fillRow(p.sec, $('.row-name', p.sec).textContent, p.items);
  }
  /* ترتيب الأقسام من الإعدادات: بنسجّل أسماء الصفوف اللي اترسمت فعلًا (عشان
     صفحة الإعدادات تعرض الواقع مش قايمة مخترعة)، وبنرتب #rows على الترتيب
     المحفوظ. أي صف مش موجود في الترتيب بيفضل في مكانه بعد المرتّبين. */
  function applySectionOrder() {
    var rowsEl = document.getElementById('rows');
    if (!rowsEl) return;
    var rows = [], i, ch = rowsEl.children;
    for (i = 0; i < ch.length; i++) if (ch[i].classList && ch[i].classList.contains('row')) rows.push(ch[i]);
    if (!rows.length) return;
    /* الصفوف المخفية من الإعدادات بتختفي من الرئيسية، وترتيبها بيتحفظ زي ما هو */
    var hidden = [];
    try { hidden = (JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}') || {}).sectionHidden || []; } catch (eH) {}
    if (!(hidden instanceof Array)) hidden = [];
    var names = [], seenNames = [];
    for (i = 0; i < rows.length; i++) {
      var n = rows[i].querySelector('.row-name');
      names.push(n ? String(n.textContent || '').trim() : '');
      /* الصفوف من غير اسم (هيرو، صفوف فاضية) مش أقسام ومش بتتحفظ في الترتيب */
      if (names[i] && seenNames.indexOf(names[i]) < 0) seenNames.push(names[i]);
    }
    try { localStorage.setItem('aytv.sectionOrder.seen.v1', JSON.stringify(seenNames)); } catch (e) {}
    /* الإخفاء بيتطبق قبل الترتيب: صف مخفي بيختفي من الشاشة بس مكانه في
       القايمة بيفضل، فبيرجع بنفس ترتيبه لما يتشال الإخفاء */
    for (i = 0; i < rows.length; i++) {
      if (names[i] && hidden.indexOf(names[i]) > -1) rows[i].style.display = 'none';
    }
    var order = null;
    try { order = (JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}') || {}).sectionOrder; } catch (e) { order = null; }
    if (!order || !order.length) return;
    var rank = {}, k;
    for (i = 0; i < order.length; i++) rank[String(order[i])] = i;
    /* الصفوف المسماة بس هي اللي بتترتب، وبتاخد نفس أماكنها: الصفوف التانية
       (هيرو/فاضي) بتفضل مكانها بالظبط */
    var idx = [], els = [];
    for (i = 0; i < rows.length; i++) if (names[i]) { idx.push(i); els.push(rows[i]); }
    if (els.length < 2) return;
    var sorted = els.map(function (el2, j) {
      return { el: el2, k: rank.hasOwnProperty(names[idx[j]]) ? rank[names[idx[j]]] : 10000 + j, j: j };
    }).sort(function (a, b) { return a.k - b.k || a.j - b.j; });
    var kids = [], c2;
    for (i = 0; i < rowsEl.children.length; i++) kids.push(rowsEl.children[i]);
    for (i = 0; i < idx.length; i++) kids[idx[i]] = sorted[i].el;
    for (i = 0; i < kids.length; i++) rowsEl.appendChild(kids[i]);
  }

  function observeRows() {
    applySectionOrder();
    var root = document.getElementById('scroll');
    if (!pendingRows.length) return;
    if (!('IntersectionObserver' in window)) {
      pendingRows.slice().forEach(flushRow);
      pendingRows = [];
      return;
    }
    var io = new IntersectionObserver(function (ents) {
      var e, k;
      for (var i = 0; i < ents.length; i++) {
        e = ents[i];
        if (!e.isIntersecting) continue;
        for (k = 0; k < pendingRows.length; k++) {
          if (pendingRows[k].sec === e.target) { flushRow(pendingRows[k]); pendingRows.splice(k, 1); break; }
        }
        io.unobserve(e.target);
      }
    }, { root: root || null, rootMargin: '900px 0px' });
    pendingRows.forEach(function (p) { io.observe(p.sec); });
  }

  function fillRow(sec, title, items) {
    if (!sec) return;
    $('.row-name', sec).textContent = title;
    /* a row is born with PER_ROW cards; «أُضيف حديثًا» is his number, so the
       track grows to hold it instead of quietly dropping what he asked for */
    var track = $('.row-track', sec);
    var have = $$('.card', sec);
    while (track && have.length && have.length < items.length) {
      var extra = have[have.length - 1].cloneNode(true);
      track.appendChild(extra);
      have = $$('.card', sec);
    }
    $$('.card', sec).forEach(function (card, i) {
      var it = items[i];
      if (!it) { card.style.display = 'none'; return; }
      /* الكارت بيحمل id العمل عشان «× استكمال المشاهدة» يعرف يمسح مين */
      if (it.id != null) card.setAttribute('data-id', String(it.id));
      var box = $('.card-poster', card);
      box.classList.remove('sk');
      var img = document.createElement('img');
      img.alt = '';
      /* many panel image hosts answer nothing when a request carries a
         referrer from another site, which shows up as a blank slot */
      img.referrerPolicy = 'no-referrer';
      img.decoding = 'async';
      img.loading = 'lazy';
      img.width = 105; img.height = 158;
      img.src = it.stream_icon;
      if (it.stream_icon) img.setAttribute('data-p', it.stream_icon);
      box.insertBefore(img, box.firstChild);
      /* the letter of the work: reads as a fallback when the poster is missing */
      $('.card-num', card).textContent = firstLetter(it.name);
      var nm = $('.card-name', card);
      nm.classList.remove('sk');
      nm.textContent = it.name;
      card.setAttribute('data-id', it.stream_id);
      card.setAttribute('data-kind', it.kind || 'vod');
      card.style.cursor = 'pointer';
      /* a remote has no pointer: every card is a stop on the arrow path and
         answers Enter the way a button does */
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      /* الاسم بيتقرا من قارئ الشاشة: الكارت صورة، والاسم مكتوب تحته بره العنصر */
      card.setAttribute('aria-label', String(it.name || ''));
      card.addEventListener('click', function () { openItem(it.stream_id, it.kind); }, false);
      /* a hold asks for the work's own page: the tap stays the play button */
      if (window.AYShell.holdToDetails) {
        window.AYShell.holdToDetails(card, function () { openDetails(it); });
      }
      card.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ' || ev.keyCode === 13) {
          ev.preventDefault();
          openItem(it.stream_id, it.kind);
        }
      }, false);
    });
    if (window.AYShell && window.AYShell.applyPosters) window.AYShell.applyPosters(sec);
    /* الصف خلص: بقى له حكم — إما فيه كروت، أو فاضي بجد */
    try { sec.setAttribute('data-ready', '1'); } catch (eRD) {}
    /* محتوى وصل: تلميح «مفيش محتوى كفاية» بيتشال في نفس اللحظة، مش بعد
       دورة التنضيف الجاية */
    try {
      if ($$('.card', sec).length) {
        var hh = document.getElementById('home-hint');
        if (hh && hh.parentNode) hh.parentNode.removeChild(hh);
      }
    } catch (eH) {}
  }

  /* a card that carries its own progress line and resumes at the exact second */
  function fillContinue(sec, entries) {
    if (!sec) return;
    $('.row-name', sec).textContent = 'استكمال المشاهدة';
    $$('.card', sec).forEach(function (card, i) {
      var it = entries[i];
      if (!it) { card.style.display = 'none'; return; }
      /* الكارت بيحمل id العمل عشان «× استكمال المشاهدة» يعرف يمسح مين */
      if (it.id != null) card.setAttribute('data-id', String(it.id));
      var box = $('.card-poster', card);
      box.classList.remove('sk');
      var img = document.createElement('img');
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.loading = i < 4 ? 'eager' : 'lazy';
      img.src = it.poster || '';
      if (it.poster) img.setAttribute('data-p', it.poster);
      box.insertBefore(img, box.firstChild);
      $('.card-num', box).textContent = firstLetter(it.name);
      var pct = it.dur ? Math.min(100, Math.max(0, (Number(it.pos) / Number(it.dur)) * 100)) : 0;
      var bar = document.createElement('span');
      bar.className = 'card-bar';
      bar.innerHTML = '<i style="width:' + pct.toFixed(1) + '%"></i>';
      box.appendChild(bar);
      var left = document.createElement('span');
      left.className = 'card-left';
      left.textContent = it.dur ? 'باقي ' + leftText(Number(it.dur) - Number(it.pos)) : '';
      box.appendChild(left);
      var nm = $('.card-name', card);
      nm.classList.remove('sk');
      nm.textContent = it.name;
      card.style.cursor = 'pointer';
      card.setAttribute('aria-label', String(it.name || ''));
      card.addEventListener('click', function () {
        /* كارت «استكمال المشاهدة» بيرجّع للي كان بيتفرج عليه. حلقة مسلسل
           تروح لصفحة المسلسل بالـid بتاع المسلسل (مش id الحلقة) — ده اللي
           كان بيخلي الصفحة تفتح كأنها «تفاصيل الفيلم» باسم الحلقة. */
        var t2 = '&title=' + encodeURIComponent(it.name || '') +
          '&poster=' + encodeURIComponent(it.poster || '');
        if (it.kind === 'series' && it.ser) {
          location.href = 'detail.html?id=' + encodeURIComponent(it.ser) + '&kind=series' + t2;
          return;
        }
        if (it.kind === 'series' || !it.kind) {
          /* مسجل قديم من غير نوع: نكمّل الحلقة نفسها في المشغل، مش صفحة عمل
             بمعرّف حلقة (دي كانت بتطلع صفحة فيلم فاضية) */
          location.href = 'player.html?id=' + encodeURIComponent(it.id) +
            '&ep=1' + (it.ser ? '&ser=' + encodeURIComponent(it.ser) : '') + t2 +
            '&pos=' + Math.floor(Number(it.pos) || 0);
          return;
        }
        location.href = 'detail.html?id=' + encodeURIComponent(it.id) + '&kind=vod' + t2 +
          '&pos=' + Math.floor(Number(it.pos) || 0) +
          '&dur=' + Math.floor(Number(it.dur) || 0);
      }, false);
    });
  }

  /* every row arrow opens that row as its own screen */
  function setMore(sec, url) {
    var b = sec ? sec.querySelector('.row-more') : null;
    if (!b) return;
    /* a row with nowhere to go shows no «عرض»: a visible button that answers
       nothing is worse than no button */
    if (!url) { b.style.display = 'none'; b.removeAttribute('data-href'); return; }
    b.style.display = '';
    b.setAttribute('data-href', url);
  }

  /* حرف واحد مكان البوستر. في الإنجليزي بناخد أول حرف لاتيني لو الاسم فيه
     حروف لاتينية؛ الاسم العربي اللي مالوش حرف لاتيني بيفضل بحرفه العربي
     (مفيش ترجمة مخترعة لحرف). */
  function firstLetter(n) {
    n = String(n || '').replace(/^[^\u0621-\u064A\u0600-\u06FFA-Za-z0-9]+/, '');
    if (window.__ayLang === 'en') {
      var m = /[A-Za-z]/.exec(n);
      if (m) return m[0].toUpperCase();
    }
    return n.charAt(0).toUpperCase();
  }

  /* three posters across the width, all the same size, sliding one place at a
     time; the middle one is the title under the strip */
  function showHero(base) {
    var n = state.pool.length;
    if (!n) return;
    var slots = $$('.hero-slot'), i;
    state.page = ((base % n) + n) % n;
    for (i = 0; i < slots.length; i++) {
      var it = state.pool[(state.page + i) % n];
      var box = $('.hero-poster', slots[i]);
      if (!box || !it) continue;
      box.classList.remove('sk');
      var img = box.querySelector('img');
      if (!img) { img = document.createElement('img'); img.alt = ''; img.decoding = 'async'; box.appendChild(img); }
      img.width = 118; img.height = 118;
      img.src = it.poster || '';
      slots[i].setAttribute('data-id', String(it.id));
    }
    var mid = state.pool[(state.page + 1) % n];
    state.active = mid;
    var t = document.getElementById('hero-title');
    if (t) t.textContent = mid.name;
    var m = document.getElementById('hero-meta');
    if (m) {
      var kindLbl = mid.kind === 'series' ? 'مسلسل' : 'فيلم';
      var head = mid.genre ? String(mid.genre) : kindLbl;
      if (window.AYL) head = window.AYL(head) || head;
      var bits = [head];
      if (mid.year) bits.push(String(mid.year));
      /* التقييم بيتكتب بس لو البانل بعته فعلاً، مش «★ —» */
      if (mid.rating && String(mid.rating) !== '0') bits.push('★ ' + arNum(mid.rating));
      m.textContent = bits.join(' • ');
    }
    var dots = $$('#hero-dots i');
    for (i = 0; i < dots.length; i++) dots[i].className = i === state.page ? 'on' : '';
  }

  function openHero() {
    var it = state.active;
    if (!it) return;
    if (it.kind === 'series') { window.AYShell.openWork(it); return; }
    var r = resumeOf(it.id);
    location.href = 'player.html?id=' + encodeURIComponent(it.id) +
      '&title=' + encodeURIComponent(it.name) +
      '&poster=' + encodeURIComponent(it.poster) +
      /* no direct link for a film: it is not an address, the player builds one */
      (r ? '&pos=' + Math.floor(Number(r.pos) || 0) + '&dur=' + Math.floor(Number(r.dur) || 0) : '');
  }

  /* An M3U list has channels and nothing else: no films, no series, no panel.
     The home screen used to be blank for it, because every row it knows is built
     from a film or series list. A list of channels gets a channel row instead. */
  function loadChannels() {
    window.AYData.live(pl, function (err, list) {
      var secs = $$('.row');
      if (err || !list || !list.length) {
        document.body.setAttribute('data-loaded', '1');
        document.body.setAttribute('data-count', '0');
        if (window.AYShell && window.AYShell.failCard && err) {
          window.AYShell.failCard('#rows', window.AYShell.errText(err, 'مش قادر أقرا قائمة القنوات.'));
        }
        return;
      }
      var items = list.map(function (c) {
        return { stream_id: c.stream_id, stream_icon: c.stream_icon, name: c.name,
                 kind: 'live', url: c.url, added: 0, category_id: c.category_id };
      });
      if (secs[0]) {
        secs[0].className = 'row row--live';
        queueRow(secs[0], 'قنوات مباشرة', items.slice(0, 24), 'live.html?t=' + encodeURIComponent('قنوات مباشرة'));
      }
      var i;
      for (i = 1; i < secs.length; i++) secs[i].style.display = 'none';
      /* a channel list has no film to feature: the hero would sit there
         shimmering for something that is never coming */
      var heroEl = document.getElementById('hero');
      if (heroEl) heroEl.style.display = 'none';
      observeRows();
      document.body.setAttribute('data-loaded', '1');
      document.body.setAttribute('data-count', String(items.length));
      closeUpd();
    });
  }

  /* a panel has channels as well as films. The live row was only ever built for
     an M3U list, which is why his home screen showed films and no channels at
     all: the row is drawn here for any playlist that answers with channels. */
  /* the live row is a content row like the rest, so it takes its place inside
     #rows after the three named rows (continue, programmes, anime) instead of
     pushing them down */
  function liveHost() {
    var rowsEl = document.getElementById('rows');
    if (!rowsEl) return null;
    var box = document.getElementById('live-box');
    if (box) return box;
    box = document.createElement('div');
    box.id = 'live-box';
    var shown = [], i, kids = rowsEl.children;
    for (i = 0; i < kids.length; i++) {
      if (kids[i].classList && kids[i].classList.contains('row') && kids[i].style.display !== 'none') shown.push(kids[i]);
    }
    var anchor = shown.length > 3 ? shown[3] : null;
    if (anchor) rowsEl.insertBefore(box, anchor);
    else rowsEl.appendChild(box);
    return box;
  }

  function liveHostOld() {
    /* outside #rows on purpose: the row slots are counted from the sections
       inside #rows, and a section inserted there was reused by the first film
       row and painted over */
    var rowsEl = document.getElementById('rows');
    if (!rowsEl || !rowsEl.parentNode) return null;
    var box = document.getElementById('live-box');
    if (!box) {
      box = document.createElement('div');
      box.id = 'live-box';
      rowsEl.parentNode.insertBefore(box, rowsEl);
    }
    return box;
  }

  function paintLiveRow(list) {
    var host = liveHost();
    if (!host || document.getElementById('row-live')) return;
    if (!list || list.length < 3) return;
    var items = list.map(function (c) {
      return { stream_id: c.stream_id, stream_icon: c.stream_icon || c.icon || '', name: c.name,
               kind: 'live', url: c.url, added: 0, category_id: c.category_id };
    });
    /* the tap finds its channel here: a card that cannot resolve its own id is
       a card that answers nothing */
    state.channels = items;
    var sec = document.createElement('section');
    sec.className = 'row row--live';
    sec.id = 'row-live';
    sec.innerHTML = '<div class="row-head"><h3 class="row-title"><span class="row-name">قنوات مباشرة</span></h3>' +
      '<button class="row-more" type="button" aria-label="عرض الكل"><span>عرض</span>' +
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6l-6 6 6 6"/></svg>' +
      '</button></div><div class="row-track">' + cardsHTML(PER_ROW) + '</div>';
    host.appendChild(sec);
    fillRow(sec, 'قنوات مباشرة', items.slice(0, PER_ROW));
    /* سطر «دلوقتي / بعدين» تحت كل قناة: من دليل XMLTV اللي القائمة بتوفره
       أصلًا (نفس مصدر صفحة الدليل) — مفيش API جديد. لو مفيش دليل، مفيش سطر. */
    try {
      var plE = window.AYStore && window.AYStore.active ? window.AYStore.active() : null;
      if (plE && window.AYEpgXmltv && window.AYEpgXmltv.forChannel) {
        var applyEpg = function () {
          var cardsE = $$('.card', sec);
          for (var ci = 0; ci < cardsE.length && ci < list.length; ci++) {
            if (!cardsE[ci].querySelector('.card-epg')) epgLine(cardsE[ci], list[ci], plE);
          }
        };
        applyEpg();
        /* الصف بيتعاد رسمه بعد التحميل (كروت إضافية/ترتيب)، فبنعيد التطبيق
           مرتين بدل ما السطر يضيع مع أول إعادة رسم */
        setTimeout(applyEpg, 900);
        setTimeout(applyEpg, 2600);
      }
    } catch (eE) {}
    setMore(sec, 'live.html?t=' + encodeURIComponent('قنوات مباشرة'));
  }

  /* «دلوقتي: …» و«بعدين: …» تحت القناة، من نفس الدليل اللي صفحة الدليل بتقراه.
     النص بيتبني بـtextContent مش HTML: عناوين البرامج جاية من السيرفر. */
  function epgLine(card, ch, pl) {
    if (!card || !ch || !pl) return;
    window.AYEpgXmltv.forChannel(pl, ch, function (progs) {
      if (!progs || !progs.length) return;
      var now = Math.floor(Date.now() / 1000), cur = null, nxt = null, curEnd = 0, i;
      for (i = 0; i < progs.length; i++) {
        var st = Number(progs[i].start_timestamp || progs[i].start || 0);
        var en = Number(progs[i].stop_timestamp || progs[i].end || 0) || (st + 3600);
        if (st && st <= now && now < en) { cur = progs[i]; curEnd = en; }
        else if (st > now && (!nxt || st < Number(nxt.start_timestamp || nxt.start))) nxt = progs[i];
      }
      if (!cur && !nxt) return;
      var box = card.querySelector('.card-epg');
      if (!box) { box = document.createElement('div'); box.className = 'card-epg'; card.appendChild(box); }
      box.textContent = '';
      var T = function (k) { return window.__ayT ? window.__ayT(k) : k; };
      if (cur) {
        var a = document.createElement('span');
        a.className = 'epg-now';
        a.textContent = T('دلوقتي') + ': ' + String(cur.title || '');
        box.appendChild(a);
        if (curEnd > 0) {
          var st2 = Number(cur.start_timestamp || cur.start || 0);
          var pct = st2 ? Math.min(100, Math.max(0, ((now - st2) / (curEnd - st2)) * 100)) : 0;
          var bar = document.createElement('span');
          bar.className = 'epg-bar';
          var fill = document.createElement('i');
          fill.style.width = pct.toFixed(1) + '%';
          bar.appendChild(fill);
          box.appendChild(bar);
        }
      }
      if (nxt) {
        var b = document.createElement('span');
        b.className = 'epg-next';
        b.textContent = T('بعدين') + ': ' + String(nxt.title || '');
        box.appendChild(b);
      }
    });
  }

  function paintLiveEmpty() {
    var host = liveHost();
    if (!host || document.getElementById('row-live')) return;
    var sec = document.createElement('section');
    sec.className = 'row row--live';
    sec.id = 'row-live';
    sec.innerHTML = '<div class="row-head"><h3 class="row-title"><span class="row-name">قنوات مباشرة</span></h3></div>' +
      '<p class="row-empty">مفيش قنوات على السيرفر ده.</p>';
    try { sec.setAttribute('data-ready', '1'); } catch (eRD) {}
    host.appendChild(sec);
    try { if (window.console) console.log('[live] 0 channels from the server'); } catch (e) {}
  }

  /* «تبدأ من» في الإعدادات: كان بيحفظ ومفيش حاجة بتقراه. بيتنفذ مرة واحدة
     في كل فتحة تطبيق، وبس لو المستخدم مش راجع للرئيسية بنفسه */
  function startAt() {
    var want = '';
    try { want = (window.AYShell && window.AYShell.setting ? window.AYShell.setting('startAt', 'home') : 'home') || 'home'; } catch (e) { want = 'home'; }
    if (want === 'home' || !want) return false;
    var map = { live: 'live.html', films: 'films.html', series: 'series.html' };
    var to = map[want];
    if (!to) return false;
    try { if (sessionStorage.getItem('aytv.startat.v1') === '1') return false; sessionStorage.setItem('aytv.startat.v1', '1'); } catch (e) {}
    location.replace(to);
    return true;
  }

  function load() {
    if (startAt()) return;
    if (pl && pl.type === 'm3u' && window.AYM3U) { loadChannels(); return; }
    /* the channel row is asked for beside the films, so it is on screen in the
       same pass instead of after the whole library */
    /* the channel row is drawn only after the film rows have taken their
       slots: a section inserted before that pass was counted as one of them and
       moved into the continue box, on top of the row already there */
    function whenRowsPainted(fn) {
      var tries = 0;
      (function check() {
        var names = document.querySelectorAll('#rows .row .card-name');
        var painted = false, i;
        for (i = 0; i < names.length; i++) if (String(names[i].textContent || '').trim()) { painted = true; break; }
        if (document.querySelector('#rows .load-box')) painted = false;
        if (painted || tries++ > 40) { fn(); return; }
        setTimeout(check, 250);
      })();
    }
    try {
      window.AYData.live(pl, function (e0, chans) {
        updMark('live', true);
        if (!e0 && chans && chans.length) { whenRowsPainted(function () { paintLiveRow(chans); }); return; }
        /* an empty answer is said out loud: a server with no channels and an app
           that does not draw them are two different faults */
        if (!e0 && (!chans || !chans.length)) whenRowsPainted(paintLiveEmpty);
        /* أول نداء بيفشل بعد محاولتين = السيرفر مش بيرد: الكارت بيظهر هنا
           بدل ما نستنى سلسلة كاملة (كل نداء ٢٠ ثانية + محاولة) وتفضل الشاشة
           سكيلتون دقيقتين */
        if (e0) failCard(e0);
      });
    } catch (e) {}
    var rowsEl = document.getElementById('rows');
    var hm = document.getElementById('hero-meta');
    var catsNow = [], sCats = [];
    var paintedRows = false, rowsFailed = false, rowsDone = false, heroDone = false;
    var pending = null, timer = 0;
    /* سقف ٩ ثواني مش معناه فشل: البانل لسه بيرد. بيفتح شاشة «جارٍ التحديث»
       بس. وعند ٢٠ ثانية بنقول الحقيقة — «السيرفر بطيء» — بزرار إعادة محاولة
       مايمسحش أي حاجة اترسمت. كارت الفشل بقى للحالات اللي بترجع فشل فعلًا. */
    var slowStop = 0, slowSaid = false;
    /* three seconds, not nine: the document says the screen shows when loading
       passes three seconds, and the nine-second timer was the only thing that
       opened it */
    var updTimer = setTimeout(function () {
      if (paintedRows || rowsFailed) return;
      if (document.body.getAttribute('data-failed') === '1') return;
      var u0 = document.getElementById('upd');
      if (u0) u0.hidden = false;
      updMark('live', false); updMark('vod', false); updMark('ser', false);
    }, 3000);
    var hardStop = setTimeout(function () {
      slowSay(false);
      /* ٢٥ ثانية: بعد مهلة الطلب (٢٠) بفترة، عشان مانقولش «بطيء» في نفس
         لحظة ما المحاولة الأولى بتخلص وقتها */
      slowStop = setTimeout(function () { slowSay(true); }, 16000);
    }, 9000);

    function slowSay(late) {
      if (paintedRows) return;
      var u = document.getElementById('upd');
      if (!late) {
        if (rowsFailed || document.body.getAttribute('data-failed') === '1') return;
        if (u) u.hidden = false;
        return;
      }
      /* عند العشرين ثانية بنحوّل أي كارت فشل لكلام صحيح: البانل اتأخر */
      /* فشل حقيقي (err رجع من الطلب) مايتحولش لـ«بطيء»: الكارت بيفضل على
         الشاشة بالزرار واللينك. التحويل ده كان بيمسح كارت الفشل عند ٢٠ ثانية
         ويسيب الشاشة سكلتون للأبد — ده اللي أحمد شافه. */
      if (rowsFailed || document.body.getAttribute('data-failed') === '1') return;
      slowSaid = true;
      if (u) u.hidden = false;
      /* لو الكارت طلع قبل العشرين ثانية بسبب مهلة داخلية، بنشيله: اللي حصل
         إن البانل اتأخر، مش إنه رفض — واللوم الكاذب أسوأ من الانتظار */
      var fc = document.getElementById('btn-retry');
      if (fc && fc.parentNode && fc.parentNode.parentNode) {
        var lb = fc.parentNode;
        if (lb.parentNode) lb.parentNode.removeChild(lb);
        rowsFailed = false;
        document.body.removeAttribute('data-failed');
      }
      /* الرسالة بتبقى في نفس كارت التحديث اللي على الشاشة، مش سطر تحته
         في الضلمة: «السيرفر بطيء» + زرار إعادة محاولة مايمسحش اللي اترسم */
      if (u) {
        var ttl = u.querySelector('.upd-t');
        /* بعد ٢٥ ثانية أول طلب عدّى مهلته (٢٠) فعلًا: الرسالة بقت حقيقة
           والسيرفر مش بيرد — والزرار تحتها إعادة محاولة */
        if (ttl) ttl.textContent = 'السيرفر مش بيرد — إعادة المحاولة';
        var bx = document.getElementById('upd-x');
        if (bx) {
          bx.textContent = (window.__ayT ? window.__ayT('إعادة المحاولة') : 'إعادة المحاولة');
          bx.onclick = function () { u.hidden = true; load(); };
        }
        return;
      }
      var rows = document.getElementById('rows');
      if (!rows || !rows.parentNode) return;
      if (document.getElementById('slow-note')) return;
      var n = document.createElement('div');
      n.id = 'slow-note';
      n.className = 'slow-note';
      n.innerHTML = '<span>السيرفر بطيء — لسه بنستنى الرد، ومفيش حاجة اتلغت.</span>' +
        '<button class="slow-retry" type="button" id="slow-retry">' + (window.__ayT ? window.__ayT('إعادة المحاولة') : 'إعادة المحاولة') + '</button>';
      rows.parentNode.insertBefore(n, rows);
      var b = document.getElementById('slow-retry');
      if (b) b.onclick = function () { if (n.parentNode) n.parentNode.removeChild(n); load(); };
    }

    function updMark(kind, done) {
      var r = document.querySelector('#upd .upd-row[data-s="' + kind + '"]');
      if (!r) return;
      r.classList.toggle('is-done', !!done);
      r.classList.toggle('is-busy', !done);
    }
    function updClose() {
      clearTimeout(updTimer);
      var u = document.getElementById('upd');
      if (u) u.hidden = true;
    }
    var updX = document.getElementById('upd-x');
    if (updX) updX.onclick = updClose;

    /* the stored copy is on screen but the refresh failed: say so plainly
       instead of leaving the screen looking fresh when it is not */
    function staleNote() {
      if (document.getElementById('stale-note')) return;
      var n = document.createElement('p');
      n.id = 'stale-note';
      n.className = 'stale-note';
      n.textContent = 'تُعرض نسخة محفوظة من القائمة. مش قادر أحدّثها دلوقتي.';
      var rows = document.getElementById('rows');
      if (rows && rows.parentNode) rows.parentNode.insertBefore(n, rows);
    }

    /* the hero must never shimmer forever because the rows are what failed */
    function stopHeroSkeleton() {
      var boxes = $$('.hero-poster.sk');
      for (var i = 0; i < boxes.length; i++) boxes[i].classList.remove('sk');
      var t = document.getElementById('hero-title');
      if (t && !t.textContent) t.textContent = '\u2014';
      if (hm) hm.textContent = '\u00A0';
    }

    /* البانر مابيعرضش اسم قديم من الكاش لما البيانات تفشل: بنشيل الاسم
       والبوسترات ونقاط التنقل وزرار التشغيل، ونسيبه فاضي بشرطة واحدة. */
    function heroClear() {
      stopHeroSkeleton();
      var t = document.getElementById('hero-title');
      if (t) t.textContent = '\u2014';
      if (hm) hm.textContent = '\u00A0';
      var boxes = $$('.hero-poster');
      for (var i = 0; i < boxes.length; i++) {
        var img = boxes[i].querySelector('img');
        if (img && img.parentNode) img.parentNode.removeChild(img);
        boxes[i].removeAttribute('data-p');
      }
      var dots = document.getElementById('hero-dots');
      if (dots) dots.innerHTML = '';
      var play = document.querySelector('.hero-play, #hero-play');
      if (play) play.style.display = 'none';
    }

    /* the card goes up only when a call has definitely failed and nothing
       has been painted from the cache or from a response */
    /* https على http: المتصفح بيمنع الطلب قبل ما يخرج، والفشل العادي بيقول
       «السيرفر مش بيرد» — وده مضلّل. بنقول السبب الحقيقي والحل. */
    function mixedMsg() {
      try {
        var pl2 = window.AYStore && window.AYStore.active ? window.AYStore.active() : null;
        var h = pl2 && pl2.host ? String(pl2.host) : '';
        /* الوسيط مفعّل: الطلبات بتخرج من عنده، فلو فشلت الرسالة بتقول كده
           بدل ما تتهم المتصفح بمنع الطلبات */
        if (window.AYProxy && window.AYProxy.on && window.AYProxy.on()) {
          return 'الوسيط مردّش. الطلبات بقت تخرج من الوسيط لأن القائمة http والموقع https. جرّب تقفله من «متقدم ← وسيط البيانات»، أو عدّل عنوان القائمة لـhttps، أو كلّم مزوّدك.';
        }
        if (location.protocol === 'https:' && /^http:\/\//i.test(h)) {
          return 'القائمة دي عنوانها http والموقع https، فالمتصفح بيمنع الطلبات. عدّل عنوان القائمة في «القوائم» لعنوان https.';
        }
        /* الصفحة https والقائمة http: بنجرّب https تلقائيًا وقت التشغيل. لو المحاولة
           فشلت، بنقول الحقيقة — إننا جرّبنا https والسيرفر مردّش عليها. */
        if (location.protocol === 'https:' && window.__ayHttpsUp) {
          return 'القائمة دي عنوانها http والموقع https. جرّبنا نفس العنوان بـhttps والسيرفر مردّش. جرّب تعدّل عنوان القائمة من «القوائم» لعنوان https، أو كلّم مزوّدك.';
        }
      } catch (e) {}
      return '';
    }

    function failCard(err) {
      if (paintedRows) { staleNote(); return; }
      /* لو قلنا «السيرفر بطيء» وبعدها المحاولتين فشلتا، الكارت لازم يظهر:
         الشاشة الفاضية أسوأ من رسالة فشل، والزرار بيعيد المحاولة */
      if (rowsFailed) return;
      rowsFailed = true;
      /* the update layer covers the screen: it was left on top of the error
         card, so the message and its retry were there but unreachable */
      closeUpd();
      var updEl = document.getElementById('upd');
      if (updEl) updEl.hidden = true;
      if (!rowsEl) return;
      heroClear();
      /* طلب خلص وقته = السيرفر مش بيرد، مش الوسيط. الرسالة اللي بتتقال
         هي اللي بتوجّهه للتصرف الصح */
      var timedOut = !!(err && (err.timeout || err.net || err.status === 0));
      /* رقم الرد الحقيقي: اللي بيعرف منه إن السيرفر رفض الطلب (403) مش إن
         الشبكة وقعت. من غير أي بيانات من عنده — الرقم وبس. */
      var stc = err && err.status ? Number(err.status) : 0;
      var msg;
      if (err && err.parse) msg = 'رد السيرفر مش JSON — مش قادر أقرا القائمة. إعادة المحاولة';
      else if (timedOut) msg = 'مفيش رد من السيرفر — إعادة المحاولة';
      else if (stc === 403) msg = 'السيرفر رد 403 — رفض الطلب. إعادة المحاولة';
      else if (stc === 401) msg = 'السيرفر رد 401 — بيانات الدخول مرفوضة. إعادة المحاولة';
      else if (stc === 404) msg = 'السيرفر رد 404 — العنوان مش موجود. إعادة المحاولة';
      else if (stc >= 500) msg = 'السيرفر رد ' + stc + ' — مشكلة عند المزوّد. إعادة المحاولة';
      else if (stc) msg = 'السيرفر رد ' + stc + ' — إعادة المحاولة';
      else msg = mixedMsg() || ((window.AYShell && window.AYShell.errText) ? window.AYShell.errText(err) : 'مش قادر أحمّل المحتوى.');
      rowsEl.innerHTML = '<div class="load-box">' +
        '<p class="load-card">' + msg + '</p>' +
        '<div class="load-acts">' +
        '<button class="load-retry" type="button" id="btn-retry">' + (window.__ayT ? window.__ayT((timedOut || stc) ? 'إعادة المحاولة' : 'جرّب تاني') : ((timedOut || stc) ? 'إعادة المحاولة' : 'جرّب تاني')) + '</button>' +
        '<a class="load-lists" href="catlist.html">' + (window.__ayT ? window.__ayT('القوائم') : 'القوائم') + '</a>' +
        '</div></div>';
      var b = document.getElementById('btn-retry');
      if (b) b.onclick = function () {
        rowsEl.innerHTML = '';
        if (hm) hm.textContent = 'بنحمّل…';
        document.body.removeAttribute('data-failed');
        buildShell();
        load();
      };
      document.body.setAttribute('data-failed', '1');
      heroPool();
    }

    /* a late answer takes the card off the screen and puts the rows in its place */
    function clearFail() {
      document.body.removeAttribute('data-failed');
      rowsFailed = false;
      if (document.getElementById('btn-retry') || !$$('.row').length) buildShell();
    }

    function paintNow(items, cats) {
      clearTimeout(timer); timer = 0; pending = null;
      clearTimeout(hardStop); clearTimeout(slowStop);
      var sn = document.getElementById('slow-note');
      if (sn && sn.parentNode) sn.parentNode.removeChild(sn);
      clearFail();
      paint(items, cats);
      paintedRows = true;
      heroPool();
    }

    /* the first batch paints at once; later batches are folded together so a
       fast panel does not rebuild the rows twenty times */
    function schedulePaint(items, cats, now) {
      if (now || !paintedRows) { paintNow(items, cats); return; }
      pending = { items: items, cats: cats };
      if (timer) return;
      timer = setTimeout(function () {
        timer = 0;
        if (pending) paintNow(pending.items, pending.cats);
      }, 700);
    }

    /* the trending feed: the newest of every kind, taken in turn so no one
       kind fills the strip - programmes, Arabic films, foreign films, Arabic
       series, foreign series */
    function catNameOf(id, cats) {
      for (var i = 0; i < (cats || []).length; i++) {
        if (String(cats[i].category_id) === String(id)) return String(cats[i].category_name || '');
      }
      return '';
    }

    function heroPool() {
      if (state.pool.length) return;
      var films = state.items.slice().sort(window.AYShell.byAdded);
      var sers = (state.series || []).slice().sort(window.AYShell.byAdded);
      var all = [], i, x, c;
      for (i = 0; i < films.length; i++) {
        x = films[i];
        c = catNameOf(x.category_id, catsNow);
        all.push({ kind: 'vod', id: x.stream_id, name: x.name, poster: x.stream_icon,
          added: window.AYShell.addedTs(x.added), rating: x.rating, year: x.year, genre: c || x.genre,
          ext: x.container_extension, direct: x.direct_source || '' });
      }
      for (i = 0; i < sers.length; i++) {
        x = sers[i];
        c = catNameOf(x.category_id, sCats);
        all.push({ kind: 'series', id: x.series_id, name: x.name, poster: x.cover,
          added: window.AYShell.addedTs(x.added), rating: x.rating, year: x.year, genre: c || 'مسلسل' });
      }
      /* newest added first, across films and series together, then the eight */
      all.sort(window.AYShell.byAdded);
      var out = all.slice(0, HERO_MAX);
      if (!out.length) return;
      state.pool = out;
      var d = '';
      for (i = 0; i < out.length; i++) d += '<i></i>';
      if (document.getElementById('hero-dots')) document.getElementById('hero-dots').innerHTML = d;
      showHero(0);
      restoreScroll();
    }

    function finishRows(items) {
      schedulePaint(items, catsNow, true);
      cacheHome(items, catsNow);
    }

    /* the saved copy is the first thing he sees on the next open, so it is
       trimmed to the fields the rows draw and always written: a library too
       big for one key is saved at a smaller cap rather than not at all */
    function cacheHome(items, cats) {
      function slim(list) {
        var out = [], i, x;
        for (i = 0; i < list.length; i++) {
          x = list[i];
          out.push({ stream_id: x.stream_id, name: x.name, stream_icon: x.stream_icon,
            rating: x.rating, added: x.added, category_id: x.category_id,
            container_extension: x.container_extension, direct_source: x.direct_source });
        }
        return out;
      }
      var caps = [400, 200, 90], i, blob;
      for (i = 0; i < caps.length; i++) {
        try {
          blob = JSON.stringify({ ts: Date.now(), items: slim(items.slice(0, caps[i])), cats: cats });
          localStorage.setItem(CKEY, blob);
          return;
        } catch (e) {}
      }
    }

    function allDone() {
      /* اللي فضل سكيلتون لحد هنا ماعندوش محتوى: بيتحسب فاضي بدل ما يفضل
         «بيحمّل» للأبد فيمنع صف التلميح */
      try {
        var rr = document.querySelectorAll('#rows .row');
        for (var q = 0; q < rr.length; q++) if (!rr[q].getAttribute('data-ready')) rr[q].setAttribute('data-ready', '1');
      } catch (eRD) {}
      if (rowsDone && heroDone && !paintedRows) failCard();
    }

    /* the last good home rows live on the device: paint them before the
       network answers, then let the fresh answer replace them */
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem(CKEY)); } catch (e) { cached = null; }
    if (cached && cached.items && cached.items.length) {
      catsNow = cached.cats || [];
      paintNow(cached.items, catsNow);
      document.body.setAttribute('data-cache', '1');
    }

    /* films, in the order that keeps the connection free: the small category
       list, then the series (the hero needs them), then one category of films
       at a time so each response stays small on a weak line */
    /* the strip is built from films and series together. The series feed used
       to be asked for only on the slow path, so a panel that answered the whole
       film list in one call left the hero with films only and no series at all.
       It is asked for here, once, right behind the film list. */
    function startSeries() {
      window.AYData.seriesCats(pl, function (e4, list) {
        sCats = Array.isArray(list) ? list : [];
        state.sCats = sCats;
      });
      window.AYData.series(pl, function (e3, sers) {
        updMark('ser', true);
        heroDone = true;
        state.series = Array.isArray(sers) ? sers : [];
        if (state.series.length && window.AYShell && window.AYShell.saveCounts) {
          window.AYShell.saveCounts(null, null, state.series.length);
        }
        if (paintedRows || rowsFailed) {
          /* the rows may already be on screen from the stored copy, which is
             films only: the series rows are painted again now that the series
             are here, instead of staying empty under their own titles */
          if (paintedRows && state.series.length) paint(state.items, catsNow);
          if (state.pool.length) {
            var keep = state.page || 0;
            state.pool = [];
            heroPool();
            if (keep && state.pool.length > keep) showHero(keep);
          } else { heroPool(); }
        }
        allDone();
      });
    }

    function startCatalog() {
    /* one request for the whole film list first: most panels answer it fine
       and that is one round trip instead of twenty. The per-category walk is
       the fallback for a panel that refuses or times out on the big one. */
    window.AYData.vod(pl, function (eOne, one) {
      updMark('vod', true);
      if (!eOne && one && one.length) {
        rowsDone = true;
        if (!catsNow.length) window.AYData.vodCats(pl, function (e5, c5) { catsNow = c5 || catsNow; finishRows(one); allDone(); });
        else { finishRows(one); allDone(); }
        return;
      }
      walkCategories();
    });
    startSeries();
    }

    function walkCategories() {
    window.AYData.vodCats(pl, function (e2, c) {
      catsNow = (c && c.length) ? c : catsNow;
      if (!catsNow.length) {
        window.AYData.vod(pl, function (err, items) {
          rowsDone = true;
          if (err || !items || !items.length) { failCard(err || { empty: true }); allDone(); return; }
          finishRows(items);
          allDone();
        });
        return;
      }
      window.AYData.vodByCats(pl, catsNow, function (batch) {
        schedulePaint(batch, catsNow, false);
      }, function (err, items) {
        rowsDone = true;
        if (err || !items || !items.length) { failCard(err || { empty: true }); allDone(); return; }
        finishRows(items);
        allDone();
      });
    });

    }

    /* the film list goes out first: it is what fills the screen. The account
       call used to run ahead of it and every open waited for that round trip
       before the catalogue even started; the connection cap is already stored
       on the device, so the queue knows its limit without asking, and a refused
       login is reported by the catalogue call itself. */
    startCatalog();

    window.AYData.learnAccount(pl, function (e0) {
      if (e0 && e0.limit) { failCard(e0); allDone(); }
    });
  }

    function paint(items, cats) {
        state.items = items;

        /* His rule, 2026: the release year is not a signal. The panel does not
           send one for every title, and a 2007 film added last week belongs at
           the top. Every row is ordered by the date it was added, and a title
           with no add date at all sorts to the end instead of the front. */
        /* His rule for the home screen: nothing old dressed up as new. A title
           counts when the panel says it is from this year, or when it has no
           year but was added in the last twelve months. If that leaves the
           screen too thin, the window widens a year at a time — it never goes
           back to showing a 2007 film as new. */
        function yrOf(x) {
          var v = x && (x.year || x.releaseDate || x.release_date || x.releasedate);
          if (!v) return 0;
          var m = String(v).match(/(19|20)[0-9]{2}/);
          return m ? Number(m[0]) : 0;
        }
        /* قرار main (٢٠ ديسمبر ٢٠٢٦): «أُضيف حديثًا» معناه الأحدث **بالإضافة**،
           مهما كانت سنة الفيلم. مفيش فلتر سنة هنا خالص — الفلتر القديم كان
           بيشيل فيلم ٢٠٠٧ اتضاف النهاردة، وده كان بيخالف اسم الصف. الترتيب
           بـadded تنازلي والأول ١٢ بس. (yrOf لسه مستخدمة في فلتر «حديث» بتاع
           الأقسام تحت، فمش بنلمسها) */
        var byNew = items.filter(function (x) {
          return Number(window.AYShell.addedTs(x.added) || 0) > 0;
        }).sort(window.AYShell.byAdded);
        /* «أُضيف حديثًا» is the newest N he chose (7 / 14 / 30), not a day
           window and not one screenful */
        var nNew = window.AYShell.recentN();
        /* the rating row is the real rating from the panel: highest first, and a
           title with no rating never enters it */
        var rateOf = function (x) {
          var r = parseFloat(String(x.rating).replace(',', '.'));
          return isFinite(r) ? r : 0;
        };
        /* «الأعلى تقييم» is the best of what arrived in the last six months:
           a classic with a high rating from years ago is not news */
        var SIX_MONTHS = Math.floor(Date.now() / 1000) - 183 * 86400;
        var byRate = items.filter(function (x) {
          return rateOf(x) > 0 && Number(window.AYShell.addedTs(x.added) || 0) >= SIX_MONTHS;
        }).sort(function (a, b) { return rateOf(b) - rateOf(a); });

        state.pool = [];

        /* a row only exists when it has something in it */
        function catIds(re) {
          var out = {}, i;
          for (i = 0; i < cats.length; i++) if (re.test(String(cats[i].category_name))) out[String(cats[i].category_id)] = 1;
          return out;
        }
        function inCats(ids) {
          return byNew.filter(function (x) { return ids[String(x.category_id)]; });
        }

        var secs = $$('.row'), used = 0;

        /* series are their own rows. He reads films and series as two things,
           so the newest series, the Arabic ones and the foreign ones each get
           a row of their own instead of being buried in the film categories. */
        var sers = (state.series || []).slice().sort(window.AYShell.byAdded);
        var sNew = sers.map(function (x) {
          return { stream_id: x.series_id, stream_icon: x.cover, name: x.name,
                   category_id: x.category_id, kind: 'series', added: x.added,
                   seasons: x.seasons, episodes: x.episodes, rating: x.rating };
        });
        function sInCats(re) {
          var ids = {}, i;
          var sc = state.sCats || [];
          for (i = 0; i < sc.length; i++) {
            if (re.test(String(sc[i].category_name))) ids[String(sc[i].category_id)] = 1;
          }
          return sNew.filter(function (x) { return ids[String(x.category_id)]; });
        }

        /* one slot per named row: it is filled when it has enough to read as a
           row, and hidden when it does not. A row with one or two cards in it
           reads as a broken screen, so three is the floor everywhere. */
        function slot(title, items, url, kind) {
          var sec = secs[used];
          if (!sec) return;
          if (kind) sec.className = 'row row--' + kind;
          if (items && items.length >= 3) {
            queueRow(sec, title, items.slice(0, PER_ROW), url);
          } else {
            sec.style.display = 'none';
          }
          used++;
        }

        var resume = resumeAll();
        if (resume.length) {
          secs[used].className = 'row row--mix';
          fillContinue(secs[used], resume.slice(0, PER_ROW));
          setMore(secs[used], 'more.html?k=continue&t=' + encodeURIComponent('استكمال المشاهدة'));
          /* the row belongs above the hero: the thing he was watching is worth
             more than a poster he has already scrolled past */
          var contBox = document.getElementById('continue');
          if (contBox) contBox.appendChild(secs[used]);
        } else {
          /* مكان فاضي مقصود: بدل ما القسم يختفي خالص ومحدش يعرف إن التطبيق
             بيفتكر مكانه، بيظهر سطر صغير بيقول له إيه اللي هيحصّل هنا */
          var cb = document.getElementById('continue');
          /* الرسم بيحصل أكتر من مرة (نسخة محفوظة بعدين نسخة جديدة)، فالسطر
             بيتضاف مرة واحدة بس */
          /* الصف الفاضي بيتخفي خالص: مفيش صندوق «لسه مابدأتش حاجة» على
             الصفحة الرئيسية — حالة فراغ مش محتاجة تبان */
          if (cb) {
            var old = cb.querySelector('.cont-empty');
            if (old && old.parentNode) old.parentNode.removeChild(old);
          }
          secs[used].style.display = 'none';
        }
        used++;

        /* his order right under the hero: what he was watching, then the new
           programmes, then the new anime. These two were being skipped: they
           are series categories, and the loop that walks the panel's series
           categories ran out of slots before it reached them, so the rows never
           appeared at all. They are named rows now, and the loop below skips
           their categories so nothing is drawn twice. */
        function catListOf(items) {
          var seen = {}, out = [], i;
          for (i = 0; i < items.length; i++) {
            var id = String(items[i].category_id);
            if (!seen[id]) { seen[id] = 1; out.push(id); }
          }
          return out.join(',');
        }
        var progS = sInCats(/برامج|برنامج|program/i);
        var animS = sInCats(/أنمي|انمي|anime/i);
        slot('برامج جديدة', progS, 'more.html?k=scat&c=' + encodeURIComponent(catListOf(progS)) + '&t=' + encodeURIComponent('برامج جديدة'), 'series');
        slot('أنمي جديد', animS, 'more.html?k=scat&c=' + encodeURIComponent(catListOf(animS)) + '&t=' + encodeURIComponent('أنمي جديد'), 'series');

        /* «وصل حديثًا» comes first in the rows, before the sections: the newest
           20 titles by the date they were added, not by their production year */
        secs[used].className = 'row row--mix';
        queueRow(secs[used], 'أُضيف حديثًا', byNew.slice(0, nNew), 'more.html?k=new&t=' + encodeURIComponent('أُضيف حديثًا'));
        used++;

        /* item 38: صفوف بعنوان السنة («أفلام 2026»). بتتحسب من حقل year اللي
           البانل بيبعته، وبس الصفوف اللي فيها ٨ أفلام أو أكتر، واثنين بالكتير
           عشان الصفحة ماتبقاش كلها صفوف سنين. */
        (function () {
          var byY = {}, years = [], i, y;
          for (i = 0; i < items.length; i++) {
            y = yrOf(items[i]);
            if (!y || y < 1950) continue;
            if (!byY[y]) { byY[y] = []; years.push(y); }
            byY[y].push(items[i]);
          }
          years.sort(function (a, b) { return b - a; });
          var made = 0;
          for (i = 0; i < years.length && made < 2 && used < ROWS; i++) {
            var arr = byY[years[i]];
            if (arr.length < 8) continue;
            var ttl = 'أفلام ' + years[i];
            slot(ttl, arr, 'more.html?k=year&y=' + years[i] + '&t=' + encodeURIComponent(ttl), 'mix');
            made++;
          }
        })();

        /* «لأنك شاهدت…»: من آخر حاجة اتفرج عليها، نفس القسم ونفس النوع، ومن غير اللي شافه.
           الصف مايتعملش خالص لو مفيش حاجة مشاهدة أو مفيش رفيق في نفس القسم. */
        (function () {
          if (used >= ROWS) return;
          var pos = null, best = null, k;
          try { pos = JSON.parse(localStorage.getItem('aytv.pos.v1') || '{}') || {}; } catch (e) { return; }
          for (k in pos) {
            if (!pos.hasOwnProperty(k)) continue;
            var p = pos[k];
            if (!p || !p.name || String(p.kind || '') === 'live') continue;
            if (!best || Number(p.ts || 0) > Number(best.ts || 0)) best = p;
          }
          if (!best) return;
          var seenIt = null, i2;
          for (i2 = 0; i2 < items.length; i2++) {
            if (String(items[i2].stream_id) === String(best.id) || String(items[i2].name) === String(best.name)) { seenIt = items[i2]; break; }
          }
          if (!seenIt) return;
          var cid2 = String(seenIt.category_id), same = [];
          for (i2 = 0; i2 < items.length; i2++) {
            if (String(items[i2].category_id) !== cid2) continue;
            if (String(items[i2].stream_id) === String(seenIt.stream_id)) continue;
            same.push(items[i2]);
          }
          if (same.length < 3) return;
          same.sort(function (a, b) { return (rateOf(b) - rateOf(a)) || (Number(window.AYShell.addedTs(b.added) || 0) - Number(window.AYShell.addedTs(a.added) || 0)); });
          var nm2 = String(seenIt.name || '');
          if (nm2.length > 22) nm2 = nm2.slice(0, 21) + '…';
          var cname = '';
          for (i2 = 0; i2 < cats.length; i2++) if (String(cats[i2].category_id) === cid2) cname = String(cats[i2].category_name || '');
          secs[used].className = 'row row--film';
          queueRow(secs[used], 'لأنك شاهدت «' + nm2 + '»', same.slice(0, PER_ROW),
            'more.html?k=cat&c=' + encodeURIComponent(cid2) + '&t=' + encodeURIComponent(cname));
          used++;
        })();

        /* His order, and only his order: top rated, then Arabic films, then
           foreign films, then the programmes. Each of these is built from the
           film categories the panel itself named, so a row never invents a
           section that does not exist in his subscription. */
        slot('الأعلى تقييمًا', byRate, 'more.html?k=rate&t=' + encodeURIComponent('الأعلى تقييمًا'), 'mix');

        var arIds = catIds(/عربي|عربية|arabic/i);
        var foIds = catIds(/أجنبي|اجنبي|foreign/i);
        var pgIds = catIds(/برامج|برنامج|program/i);
        slot('أفلام عربي حديث', inCats(arIds), 'more.html?k=cat&c=' + encodeURIComponent(Object.keys(arIds).join(',')) + '&t=' + encodeURIComponent('أفلام عربي حديث'), 'film');
        slot('أفلام أجنبي حديث', inCats(foIds), 'more.html?k=cat&c=' + encodeURIComponent(Object.keys(foIds).join(',')) + '&t=' + encodeURIComponent('أفلام أجنبي حديث'), 'film');

        var i;
        for (i = 0; i < cats.length && used < ROWS; i++) {
          var cid = String(cats[i].category_id);
          /* وضع الأطفال: القسم اللي مش للعيال مابيتعملوش صف خالص */
          if (window.AYKids && window.AYKids.on() && window.AYKids.adult(cats[i].category_name)) continue;
          /* a category already carried by a named row is not repeated here */
          if (arIds[cid] || foIds[cid] || pgIds[cid]) continue;
          var list = byNew.filter(function (x) { return String(x.category_id) === cid; });
          if (list.length < 3) continue;
          secs[used].className = 'row row--film';
          queueRow(secs[used], cats[i].category_name, list.slice(0, PER_ROW), 'more.html?k=cat&c=' + encodeURIComponent(cid) + '&t=' + encodeURIComponent(cats[i].category_name));
          used++;
        }
        /* then the series categories his panel has, in the panel's own order */
        var sAll = state.sCats || [];
        var namedS = {};
        (function () {
          var a = progS.concat(animS), q;
          for (q = 0; q < a.length; q++) namedS[String(a[q].category_id)] = 1;
        })();
        for (i = 0; i < sAll.length && used < ROWS; i++) {
          var scid = String(sAll[i].category_id);
          if (namedS[scid]) continue;
          if (window.AYKids && window.AYKids.on() && window.AYKids.adult(sAll[i].category_name)) continue;
          var slist = sNew.filter(function (x) { return String(x.category_id) === scid; });
          if (slist.length < 3) continue;
          secs[used].className = 'row row--series';
          queueRow(secs[used], sAll[i].category_name, slist.slice(0, PER_ROW),
            'more.html?k=scat&c=' + encodeURIComponent(scid) + '&t=' + encodeURIComponent(sAll[i].category_name));
          used++;
        }
        while (used < ROWS) { secs[used].style.display = 'none'; used++; }

        /* the hero is a section, not the opening screen: after «وصل حديثًا» and
           the first section row, so the fold holds three blocks he can act on */
        /* the hero is the first thing on the screen, then «استكمال المشاهدة»,
           then the rows — his order, top to bottom */
        var heroEl = document.getElementById('hero');
        var contEl = document.getElementById('continue');
        var rowsEl2 = document.getElementById('rows');
        if (heroEl && contEl && heroEl.parentNode === contEl.parentNode) {
          contEl.parentNode.insertBefore(heroEl, contEl);
        }
        if (heroEl && rowsEl2 && heroEl.parentNode !== rowsEl2 && !contEl) {
          rowsEl2.insertBefore(heroEl, rowsEl2.firstChild);
        }
        observeRows();

        /* the series he is most likely to tap next are fetched while he is
           still reading this screen, so the tap does not wait on the panel */
        try {
          if (window.AYData && window.AYData.prefetchSeries) {
            var warm = [], wi;
            for (wi = 0; wi < sNew.length && warm.length < 3; wi++) warm.push(sNew[wi].stream_id);
            setTimeout(function () { window.AYData.prefetchSeries(pl, warm); }, 1500);
          }
        } catch (e) {}

        if (window.AYShell && window.AYShell.saveCounts) window.AYShell.saveCounts(null, items.length, null);
        closeUpd();
        document.body.setAttribute('data-loaded', '1');
        document.body.setAttribute('data-count', String(items.length));
        restoreScroll();
    }

  /* the update screen lives outside load(): closing it must work from any path
     that finishes the first paint, not only from inside that closure */
  function closeUpd() {
    var u = document.getElementById('upd');
    if (u) u.hidden = true;
  }

  function shuffle() {
    var track = $('.row-track');
    if (!track) return;
    var kids = $$('.card', track);
    for (var i = kids.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      track.appendChild(kids[j]);
      kids.splice(j, 1);
    }
  }

  /* one title out of the hero pool, by its id */
  function openById(id) {
    var it = null, i;
    for (i = 0; i < state.pool.length; i++) if (String(state.pool[i].id) === String(id)) it = state.pool[i];
    if (!it) return;
    if (it.kind === 'series') { window.AYShell.openWork(it); return; }
    var r = resumeOf(it.id);
    location.href = 'player.html?id=' + encodeURIComponent(it.id) +
      '&title=' + encodeURIComponent(it.name) +
      '&poster=' + encodeURIComponent(it.poster || '') +
      /* no direct link for a film: it is not an address, the player builds one */
      (r ? '&pos=' + Math.floor(Number(r.pos) || 0) + '&dur=' + Math.floor(Number(r.dur) || 0) : '');
  }

  /* the work's own page: poster, year and length, the story, play and the
     heart. Reached by a hold or by «خيارات», never by the tap */
  function openDetails(it) {
    if (!it) return;
    var q = '?id=' + encodeURIComponent(it.stream_id || it.id || '') +
      '&title=' + encodeURIComponent(it.name || '') +
      '&poster=' + encodeURIComponent(it.stream_icon || it.poster || '');
    location.href = (it.kind === 'series' ? 'detail.html' : 'film.html') + q;
  }

  /* a card opens the work it shows, the same way the hero does */
  function openItem(id, kind) {
    if (kind === 'live') {
      var ch = null, ci;
      for (ci = 0; ci < (state.items || []).length; ci++) if (String(state.items[ci].stream_id) === String(id)) ch = state.items[ci];
      if (!ch) {
        /* the M3U row keeps its channels in the row itself */
        for (ci = 0; ci < (state.channels || []).length; ci++) if (String(state.channels[ci].stream_id) === String(id)) ch = state.channels[ci];
      }
      if (!ch) return;
      location.href = 'player.html?title=' + encodeURIComponent(ch.name || '') +
        '&poster=' + encodeURIComponent(ch.stream_icon || '') +
        '&src=' + encodeURIComponent(ch.url || window.AYData.liveUrl(pl, ch)) +
        '&live=1&id=' + encodeURIComponent(ch.stream_id);
      return;
    }
    /* a series card opens the series page, never the film player: the two
       kinds carry different ids and a film player cannot play a series id */
    /* a series plays on the tap: the series page starts the last episode he
       watched, or the first one, and only stays open when asked for */
    if (kind === 'series') {
      /* الخريطة (بند ٢٢) + main: كارت المسلسل بيفتح صفحة تفاصيل المسلسل،
         والتشغيل من جوّاها. قبل كده كان بيروح للمشغل على طول، ولما كان
         بيوصل من كارت «استكمال المشاهدة» كان بيقع على صفحة الفيلم. */
      var sIt = null, si;
      for (si = 0; si < (state.series || []).length; si++) if (String(state.series[si].series_id) === String(id)) sIt = state.series[si];
      location.href = 'detail.html?id=' + encodeURIComponent(id) + '&kind=series' +
        '&title=' + encodeURIComponent((sIt && sIt.name) || '') +
        '&poster=' + encodeURIComponent((sIt && sIt.cover) || '');
      return;
    }
    var it = null, i;
    for (i = 0; i < state.items.length; i++) if (String(state.items[i].stream_id) === String(id)) it = state.items[i];
    if (!it) return;
    var r = resumeOf(it.stream_id);
    /* The address travels with the tap. Before this, the player opened with an
       id only and spent a round trip on get_vod_info before it could hand the
       shell anything, which is the wait he saw on a film. The address is built
       here, where the film's own record already is, so the player can start on
       its first frame of work. */
    var src = '';
    try {
      var cand = window.AYData && window.AYData.vodCandidates ? window.AYData.vodCandidates(pl, it) : [];
      src = (cand && cand[0]) || '';
    } catch (e) { src = ''; }
    /* الخريطة (بند ٢٢): كارت الفيلم بيفتح صفحة التفاصيل، والتشغيل من جوّاها */
    location.href = 'detail.html?id=' + encodeURIComponent(it.stream_id) +
      '&kind=vod' +
      '&title=' + encodeURIComponent(it.name) +
      '&poster=' + encodeURIComponent(it.stream_icon || '');
  }

  /* ---------- back from «see all» lands on the same scroll position ---------- */
  var scroller = document.getElementById('scroll');
  function saveScroll() {
    try { sessionStorage.setItem('aytv.home.scroll', String(scroller ? scroller.scrollTop : 0)); } catch (e) {}
  }
  var restored = false;
  function restoreScroll() {
    if (restored || !scroller) return;
    var v = 0;
    try { v = Number(sessionStorage.getItem('aytv.home.scroll')) || 0; } catch (e) { v = 0; }
    if (v > 0) { scroller.scrollTop = v; restored = true; }
  }
  on(window, 'pageshow', function () { restored = false; restoreScroll(); });

  on($('#rows'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this) {
      if (t.getAttribute && t.getAttribute('data-href')) {
        saveScroll();
        location.href = t.getAttribute('data-href');
        return;
      }
      t = t.parentNode;
    }
  });

  /* ---------- wiring (the drawer, sheet and dock come from shell.js) ---------- */
  on($('#btn-shuffle'), 'click', shuffle);

  /* any of the three posters opens its own title; the two round buttons keep
     their own job (play / options on the middle one) */
  on($('#hero-strip'), 'click', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('button')) return;
    while (t && t !== this) {
      var id = t.getAttribute ? t.getAttribute('data-id') : null;
      if (id) { openById(id); return; }
      t = t.parentNode;
    }
  });

  /* «عرض» on a row header is a real link: setMore() only wrote the address on
     the button and nothing ever listened for the tap, so the button did
     nothing at all */
  on($('#rows'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !(t.getAttribute && t.getAttribute('data-href'))) t = t.parentNode;
    if (!t || t === this) return;
    var href = t.getAttribute('data-href');
    if (href) { e.preventDefault(); location.href = href; }
  });

  on($('#hero-play'), 'click', openHero);
  /* the second button used to be a "+" labelled «خيارات» that only played the
     same film: it now opens the work's own page, so the two buttons do two
     different things */
  on($('#hero-alt'), 'click', function () {
    var it = state.active;
    if (!it) return;
    location.href = (it.kind === 'series' ? 'detail.html?id=' : 'film.html?id=') + encodeURIComponent(it.id);
  });

  window.AYShell.init('home');
  buildShell();

  /* قايمة M3U بتبدأ تتحمّل من أول ما التطبيق يفتح، مش لما يفتح شاشة القنوات:
     التحميل بياخد ٦+ ثواني (مهلة السيرفر) وكان المستخدم بيستناها كل مرة */
  (function prefetch() {
    var tries = 0;
    (function go() {
      if (pl && pl.type === 'm3u' && window.AYM3U) { window.AYM3U.load(pl, function () {}); return; }
      if (++tries < 40) setTimeout(go, 150);
    })();
  })();

  /* صف فيه كروت أقل من عرض الشاشة كان بيسيب فراغ كبير على الشمال. الصفوف
     القصيرة بتتوسّط وكروتها بتكبر لحد ٣٠٠؛ والصفوف اللي بتتمرر بيظهر على
     طرفها تلاشي بسيط يقول إن فيه كروت تانية. الحساب من المقاس الحقيقي. */
  /* أسهم ظاهرة على الصفوف اللي بتتمرر: التلاشي لوحده مش بيقول للريموت إن
     فيه كروت تانية. السهم اللي على الشمال بيكمّل، واللي على اليمين بيرجّع،
     وبيختفوا لما الصف يبقى في أوله أو آخره. */
  function rowArrows(t) {
    if (t.__arrows) return t.__arrows;
    var row = t.parentNode;
    if (!row) return null;
    var head = row.querySelector ? row.querySelector('.row-head') : null;
    var box = document.createElement('div');
    box.className = 'row-arrows';
    function mk(cls, label, dir, path) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'row-arrow ' + cls;
      b.setAttribute('aria-label', label);
      b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" ' +
        'stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="' + path + '"/></svg>';
      on(b, 'click', function () {
        var step = Math.round(t.clientWidth * 0.8);
        try { t.scrollBy({ left: dir * step, behavior: 'smooth' }); }
        catch (e) { t.scrollLeft = t.scrollLeft + dir * step; }
        setTimeout(fitRows, 420);
      });
      return b;
    }
    var next = mk('is-next', 'كروت أكتر', -1, 'M15 6l-6 6 6 6');   /* شمال */
    var prev = mk('is-prev', 'كروت قبل كده', 1, 'M9 6l6 6-6 6');   /* يمين */
    box.appendChild(prev);
    box.appendChild(next);
    /* الأسهم في سطر عنوان الصف، مش فوق الكروت: على الكارت كانت بتغطي الاسم */
    if (head) {
      var more = head.querySelector('.row-more');
      if (more) head.insertBefore(box, more); else head.appendChild(box);
    } else {
      row.appendChild(box);
    }
    t.__arrows = { box: box, next: next, prev: prev };
    return t.__arrows;
  }

  function fitRows() {
    var tracks = $$('.row-track');
    for (var i = 0; i < tracks.length; i++) {
      var t = tracks[i];
      if (t.querySelector('.card-poster.sk')) continue;
      var over = t.scrollWidth > t.clientWidth + 6;
      t.classList.toggle('can-scroll', over);
      t.classList.toggle('is-short', !over);
      var ar = rowArrows(t);
      if (!ar) continue;
      if (!over) { ar.box.style.display = 'none'; continue; }
      ar.box.style.display = '';
      var max = Math.max(0, t.scrollWidth - t.clientWidth);
      /* ٢٠ بكسل سماحية: RTL بيسيب الصف مزحزح شوية عند البداية */
      var atStart = Math.abs(t.scrollLeft) <= 20;
      var atEnd = Math.abs(t.scrollLeft) >= max - 20;
      ar.prev.style.display = atStart ? 'none' : '';
      ar.next.style.display = atEnd ? 'none' : '';
    }
  }
  on(window, 'resize', function () { setTimeout(fitRows, 180); });
  on(document, 'scroll', function () { setTimeout(fitRows, 60); }, true);

  /* the strip does not advance while he is scrolling: rotating it under his
     finger is work on the main thread for a slide nobody asked for */
  var scrolling = false, scrollT = 0;
  on(document, 'scroll', function () {
    scrolling = true;
    clearTimeout(scrollT);
    scrollT = setTimeout(function () { scrolling = false; }, 500);
  }, true);
  /* زرار إيقاف/تشغيل للهيرو: كان بيتنقل لوحده ومفيش طريقة توقفه وانت بتقرا */
  var HPK = 'aytv.hero.pause.v1';
  var heroPaused = false;
  try { heroPaused = localStorage.getItem(HPK) === '1'; } catch (e) {}
  function paintHeroBtn() {
    var b = document.getElementById('hero-pause');
    if (!b) return;
    b.innerHTML = heroPaused
      ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>'
      : '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
    b.setAttribute('aria-label', heroPaused ? 'تشغيل التنقل التلقائي' : 'إيقاف التنقل التلقائي');
    b.setAttribute('aria-pressed', heroPaused ? 'true' : 'false');
    b.classList.toggle('is-paused', heroPaused);
  }
  (function heroPauseBtn() {
    var hero = document.getElementById('hero');
    if (!hero || document.getElementById('hero-pause')) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.id = 'hero-pause';
    b.className = 'hero-pause';
    hero.appendChild(b);
    paintHeroBtn();
    on(b, 'click', function () {
      heroPaused = !heroPaused;
      try { localStorage.setItem(HPK, heroPaused ? '1' : '0'); } catch (e) {}
      paintHeroBtn();
    });
  })();

  var rotate = setInterval(function () {
    if (!state.pool.length || scrolling || document.hidden || heroPaused) return;
    showHero(state.page + 1);
  }, 6500);

  setTimeout(fitRows, 1200);
  setTimeout(fitRows, 4000);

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
      return { x: +r.left.toFixed(2), y: +r.top.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2), b: +r.bottom.toFixed(2) };
    };
    var cards = $$('.row')[0] ? $$('.card', $$('.row')[0]) : [];
    return {
      vw: window.innerWidth, vh: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      cls: +window.__cls.toFixed(4),
      loaded: document.body.getAttribute('data-loaded') === '1',
      count: document.body.getAttribute('data-count'),
      hero: { strip: R($('#hero-strip')), slots: $$('.hero-slot').map(R),
        title: R($('#hero-title')), meta: R($('#hero-meta')), img: R($('.hero-slot.is-mid .hero-poster img')) },
      heroPages: state.pool.length, heroPage: state.page,
      heroNames: $$('.hero-slot').map(function (s) { var i = s.querySelector('img'); return i ? i.src.split('/').pop() : null; }),
      rows: $$('.row').length,
      firstRowCards: cards.map(function (c) { return R($('.card-poster', c)); }),
      names: cards.map(function (c) { return R($('.card-name', c)); }),
      dock: R($('.dock')), topbar: R('#topbar' === '' ? null : $('#topbar')),
      scrollH: $('#scroll') ? $('#scroll').scrollHeight : 0,
      scrollClient: $('#scroll') ? $('#scroll').clientHeight : 0
    };
  };

  /* ---------- صفوف فاضية ----------
     قائمة قنوات بس (M3U) ملهاش أفلام ولا مسلسلات، فصفوف الـVOD بتفضل موجودة
     من غير كروت وتاخد مساحة بيضا. الصف اللي ملهوش كارت بيتشال، وبدله صف
     واحد بيقول الحقيقة ويدّي مخرج. الصفوف اللي لسه بتحمّل (فيها سكيلتون)
     مش بتتشال. */
  var hintDone = false;
  function pruneRows(late) {
    var rows = document.querySelectorAll('#rows .row');
    var withCards = 0, loading = 0, empties = [], i, r;
    var isM3U0 = false;
    try { var ap0 = window.AYStore && window.AYStore.active && window.AYStore.active(); isM3U0 = !!(ap0 && String(ap0.type) === 'm3u'); } catch (eT0) {}
    for (i = 0; i < rows.length; i++) {
      r = rows[i];
      if (r.id === 'home-hint') continue;   /* صف التلميح مش صف محتوى */
      var track = r.querySelector('.row-track');
      if (!track || r.style.display === 'none') continue;
      /* كارت حقيقي = كارت ظاهر ومفيهوش سكيلتون */
      var cards = track.querySelectorAll('.card'), real = 0, k;
      for (k = 0; k < cards.length; k++) {
        if (cards[k].style.display !== 'none' && !cards[k].querySelector('.sk')) real++;
      }
      if (real > 0) { withCards++; continue; }
      /* لسه بتحمّل: الصف اللي فيه سكيلتون مايتشالش ومايتحسبش فاضي */
      if (r.getAttribute('data-ready') !== '1') { loading++; continue; }
      empties.push(r);
    }
    /* التلميح اللي اتكتب والشاشة فاضية بيتشال أول ما محتوى يظهر: كان بيفضل
       فوق المحتوى ويقول «مفيش محتوى كفاية» والصفوف مليانة */
    if (withCards > 2 || (withCards > 0 && !isM3U0)) {
      var hOld = document.getElementById('home-hint');
      if (hOld && hOld.parentNode) hOld.parentNode.removeChild(hOld);
    }
    /* الصفوف الفاضية بتتشال بس لما فيه محتوى فعلاً على الشاشة: غير كده بنسيبها
       (سكيلتون) بدل ما الشاشة تبقى فاضية تمامًا وهي لسه بتسحب */
    if (late && withCards > 0) {
      for (i = 0; i < empties.length; i++) empties[i].style.display = 'none';
    }
    if (loading > 0) return;          /* فيه صفوف لسه بتوصل: مش وقت الحكم */
    if (withCards > 2) return;
    if (document.getElementById('home-hint')) return;
    /* كارت الفشل بيقول للمستخدم يعمل إيه؛ صف «مفيش محتوى كفاية» تحته كان
       بيقول العكس. */
    if (document.body.getAttribute('data-failed') === '1') return;
    var isM3U = false;
    try { var apl2 = window.AYStore && window.AYStore.active && window.AYStore.active(); isM3U = !!(apl2 && String(apl2.type) === 'm3u'); } catch (eT) {}
    /* قائمة Xtream فيها صف واحد ظاهر = فيه محتوى: مفيش تلميح «مفيش محتوى» */
    if (withCards > 0 && !isM3U) return;
    var hintMsg = isM3U
      ? 'القائمة دي فيها قنوات بس، فمفيش أفلام ولا مسلسلات تتعرض. ضيف قائمة فيها أفلام ومسلسلات وهتلاقيها هنا.'
      : 'لسه مفيش محتوى كفاية في القائمة دي. جرّب تحديث القائمة من الإعدادات، أو ضيف قائمة تانية.';
    var rowsEl = document.getElementById('rows');
    if (!rowsEl) return;
    var sec = document.createElement('section');
    sec.className = 'row';
    sec.id = 'home-hint';
    var hintTitle = isM3U ? 'قائمتك قنوات بس' : 'مفيش محتوى كفاية لسه';
    sec.innerHTML = '<div class="row-head"><h3 class="row-title"><span class="row-name">' + hintTitle + '</span></h3></div>' +
      '<div class="row-track" style="display:block;padding:14px;border-radius:16px;background:rgba(255,255,255,.05)">' +
      '<p style="margin:0 0 10px;font:600 13px/1.7 system-ui,Tahoma,sans-serif">' + hintMsg + '</p>' +
      '<button type="button" class="load-retry" id="home-hint-btn">إضافة قائمة</button></div></section>';
    rowsEl.appendChild(sec);
    var b = document.getElementById('home-hint-btn');
    if (b) b.onclick = function () { location.href = 'index.html'; };
    if (window.AYApplyText) { try { window.AYApplyText(); } catch (e) {} }
  }
  /* المؤقتات قبل load(): لو load() رمت أي حاجة، الصفوف الفاضية لسه بتتنضّف */
  setTimeout(function () { pruneRows(false); }, 5000);
  setTimeout(function () { pruneRows(true); }, 12000);
  setInterval(function () { pruneRows(true); }, 15000);
  load();
})();
