/* Work detail for films: backdrop, name, continue button, saved progress,
   rating row, plot, cast, more of the same, and the access contents list. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl) { location.replace('index.html'); return; }

  window.AYShell.init('films');
  var arNum = window.AYShell.arNum;
  function ar(t) { return String(t == null ? '' : t).replace(/[0-9]/g, function (d) { return String(d); }); }
  /* a number inside RTL text must keep its own order */
  function iso(t) {
    return String(t == null ? '' : t).replace(/([0-9\u0660-\u0669]+(?:[.\u066B][0-9\u0660-\u0669]+)?)/g,
      '<bdi dir="ltr">$1</bdi>');
  }
  function bdi(t) { return '<bdi dir="ltr">' + t + '</bdi>'; }
  function initial(n) {
    var t = String(n || '').replace(/\s+/g, ' ').trim();
    return t ? t.charAt(0) : '؟';
  }
  function ic(p, w) {
    return '<svg viewBox="0 0 24 24" width="' + (w || 16) + '" height="' + (w || 16) + '" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  }
  var q = {};
  location.search.replace(/[?&]([^=&]+)=([^&]*)/g, function (m, k, v) {
    q[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); return m;
  });
  var id = q.id || '1007';

  /* nothing here is invented: while the panel is being asked, the page shows a
     neutral placeholder, and if the answer never comes it says so. A made-up
     film (name, story, duration, rating, a resume point at 0:47) used to be
     painted on every open and stayed there when the call failed. */
  var LOADING = true;
  var WORK = { id: id, name: q.title || '', poster: q.poster || '', kind: 'film' };
  var state = { info: null };

  function seconds(t) {
    var p = String(t || '').split(':'), i, s = 0;
    for (i = 0; i < p.length; i++) s = s * 60 + (Number(p[i]) || 0);
    return s;
  }
  function clock(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    return h > 0 ? arNum(h) + ':' + arNum(p2(m)) + ':' + arNum(p2(s)) : arNum(m) + ':' + arNum(p2(s));
  }
  function savedAt() {
    try {
      var all = JSON.parse(localStorage.getItem('aytv.progress.v1')) || {};
      return Number(all[id]) || 0;
    } catch (e) { return 0; }
  }

  /* a neutral placeholder: the boxes of the page, no name, no story, no
     duration, no year, no rating and no resume point */
  function renderSkeleton() {
    LOADING = true;
    var h = '<div class="fm-hero fm-sk"></div><div class="fm-wrap"><div class="fm-in">' +
      '<div class="sk fm-sk-line fm-sk-t"></div>' +
      '<div class="sk fm-sk-line"></div>' +
      '<div class="sk fm-sk-line fm-sk-s"></div>' +
      '<div class="sk fm-sk-line fm-sk-s"></div>' +
      '</div></div>';
    var body = $('#fm-body');
    if (body) body.innerHTML = h;
    document.body.setAttribute('data-loaded', '0');
  }

  /* the panel did not answer: say it, and offer the one useful thing */
  function renderError(msg) {
    LOADING = false;
    var body = $('#fm-body');
    if (!body) return;
    body.innerHTML = '<div class="fm-wrap"><div class="fm-in">' +
      '<p class="fm-err">' + msg + '</p>' +
      '<button class="fm-play" id="fm-retry" type="button"><span>' +
        (window.__ayLang === 'en' ? 'Try again' : 'إعادة المحاولة') + '</span></button>' +
      '</div></div>';
    document.body.setAttribute('data-loaded', '1');
    document.body.setAttribute('data-failed', '1');
    var b = document.getElementById('fm-retry');
    if (b) b.onclick = function () {
      document.body.removeAttribute('data-failed');
      renderSkeleton();
      fetchInfo();
    };
  }

  /* the panel's own subtitle file, if it sent one: the player attaches it and
     the settings screen decides the size, the place and the language */
  function subParam(info) {
    var want = 'ar';
    try {
      var st = JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}');
      if (st.subLang) want = String(st.subLang);
    } catch (e) {}
    var list = info && info.subtitles, i, pick = '', any = '', it, u, lg;
    if (typeof list === 'string' && /^https?:/i.test(list)) {
      return '&sub=' + encodeURIComponent(list) + '&subLang=' + want;
    }
    if (list && list.length) {
      for (i = 0; i < list.length; i++) {
        it = list[i] || {};
        u = it.url || it.src || it.sub_url || '';
        if (!u) continue;
        if (!any) any = u;
        lg = String(it.language || it.lang || it.language_name || '').toLowerCase();
        if (!pick && lg.indexOf(want) === 0) pick = u;
      }
    }
    u = pick || any;
    return u ? '&sub=' + encodeURIComponent(u) + '&subLang=' + want : '';
  }


  function render(d) {
    LOADING = false;
    var info = d.info || {}, mv = d.movie_data || {};
    WORK.name = info.name || WORK.name;
    try { state.info = info; } catch (e) {}
    WORK.poster = info.cover || info.cover_big || info.backdrop || WORK.poster;
    var total = Number(info.duration_secs) || seconds(info.duration) || 0;
    var at = savedAt() || 0;
    var pct = total > 0 ? Math.min(100, Math.round(at / total * 100)) : 0;
    var cast = info.cast || [], more = info.more || [];
    var h = '';

    var art = info.backdrop || info.cover_big || info.cover || '';
    h += '<div class="fm-hero">';
    if (art) {
      var artSrc = (window.AYShell && window.AYShell.poster) ? (window.AYShell.poster(art) || art) : art;
      h += '<img referrerpolicy="no-referrer" src="' + artSrc + '" alt="" onerror="this.style.display=\'none\'">';
    }
    h += '<span class="fm-hero-ic"><i class="fm-hero-btn">' + ic('<path d="M8 5.5v13l11-6.5z"/>', 30) + '</i></span></div>';
    h += '<div class="fm-wrap"><div class="fm-in">';
    /* the vertical poster beside the name, the way a work page is read: the
       wide backdrop says what it looks like, the poster says what it is */
    var posterArt = info.cover || info.cover_big || '';
    var posterSrc = posterArt && window.AYShell && window.AYShell.poster ? (window.AYShell.poster(posterArt) || posterArt) : posterArt;
    var favOn = !!(window.AYShell && window.AYShell.workFav && window.AYShell.workFav.has(id));
    h += '<div class="fm-head">';
    if (posterSrc) {
      h += '<span class="fm-poster"><img referrerpolicy="no-referrer" src="' + posterSrc + '" alt="" onerror="this.parentNode.style.display=\'none\'"></span>';
    }
    h += '<div class="fm-headin">';
    h += '<h1 class="fm-title">' + ar(info.name || '—') +
      '<button class="fm-fav' + (favOn ? ' is-on' : '') + '" id="fm-fav" type="button"' +
      ' aria-label="' + (favOn ? (window.__ayT ? window.__ayT('شيل من المفضلة') : 'شيل من المفضلة') : (window.__ayT ? window.__ayT('أضف للمفضلة') : 'أضف للمفضلة')) + '"' +
      ' title="' + (favOn ? 'شيل من المفضلة' : 'أضف للمفضلة') + '">' +
      (favOn ? '♥' : '♡') + '</button></h1>';
    /* only what the panel said: a missing duration or year leaves no empty
       separator behind */
    var metaBits = [];
    if (info.languages) metaBits.push('<span>' + ar(info.languages) + '</span>');
    if (total > 0) metaBits.push('<span>' + bdi(clock(total)) + '</span>');
    if (info.year) metaBits.push('<span>' + bdi(ar(info.year)) + '</span>');
    if (metaBits.length) h += '<div class="fm-meta">' + metaBits.join('<i></i>') + '</div>';

    h += '<button class="fm-play" id="fm-go" type="button">' +
      ic('<path d="M8 5.5v13l11-6.5z"/>', 17) + '<span>تشغيل</span></button>';
    h += '</div></div>';

    /* a progress bar only when there is a real saved position and a real
       duration to measure it against */
    if (at > 0 && total > 0) {
      h += '<div class="fm-prog"><div class="fm-prog-h"><span>تمت مشاهدة ' + bdi(clock(at)) + ' / ' + bdi(clock(total)) +
        '</span><span>' + bdi(arNum(pct) + '%') + '</span></div><div class="fm-bar"><i style="width:' + pct + '%"></i></div></div>';
    }

    var rateBits = '';
    if (info.rating) {
      rateBits += '<span class="fm-star">' + ic('<path d="M12 4.5l2.3 4.9 5.2.7-3.8 3.7.9 5.3-4.6-2.5-4.6 2.5.9-5.3L4.5 10l5.2-.7z" fill="currentColor"/>', 15) + '</span>' +
        '<span>' + bdi(ar(info.rating)) + '</span><span class="fm-sp"></span>';
    }
    var audio = String(info.audio || '').split(/\s*[\d\u0660-\u0669]/)[0];
    if (audio) {
      rateBits += '<span class="fm-ico">' + ic('<path d="M11 5 6.5 9H4v6h2.5L11 19zM15.5 9.5a3.5 3.5 0 0 1 0 5"/>', 15) + ar(audio) + '</span>';
    }
    if (info.subtitles) {
      rateBits += '<span class="fm-ico">' + ic('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15h3M14 15h3"/>', 15) + iso(ar(info.subtitles)) + '</span>';
    }
    if (rateBits) h += '<div class="fm-rate">' + rateBits + '</div>';

    if (info.plot) {
      h += '<p class="fm-plot is-clip" id="fm-plot">' + ar(info.plot) + '</p>' +
        '<button class="fm-more" id="fm-more" type="button">المزيد</button>';
    }

    /* only a button that does something is drawn: the trailer appears when the
       panel really sent one, and «الاشتراك في القناة» is gone — it saved
       nothing and only said it did */
    var trailer = String(info.youtube_trailer || mv.youtube_trailer || '');
    if (trailer) {
      h += '<div class="fm-btns"><button class="fm-btn" type="button" id="fm-trailer">' +
        ic('<circle cx="12" cy="12" r="8"/><path d="M10 9l5 3-5 3z"/>', 15) + 'تريلر</button></div>';
    }
    h += '</div>';

    if (cast.length) {
      h += '<h2 class="fm-h">طاقم العمل</h2><div class="fm-cast">';
      for (var i = 0; i < cast.length; i++) {
        h += '<div class="fm-person"><span class="fm-av">' + initial(cast[i].name) + '</span><b>' + ar(cast[i].name || '') + '</b></div>';
      }
      h += '</div>';
    }

    if (more.length) {
      h += '<h2 class="fm-h">المزيد من هذا النوع</h2><div class="fm-row">';
      for (var j = 0; j < more.length; j++) {
        h += '<button class="fm-card" type="button" data-more="' + (more[j].stream_id || '') + '">' +
          '<img referrerpolicy="no-referrer" src="' + (more[j].poster || '') + '" alt=""><b>' + ar(more[j].name || '') + '</b></button>';
      }
      h += '</div>';
    }

    $('#fm-body').innerHTML = h;
    document.body.setAttribute('data-loaded', '1');
    /* RTL scrollers start at the right edge */
    var rows = document.querySelectorAll('.fm-row, .fm-cast'), ri;
    for (ri = 0; ri < rows.length; ri++) rows[ri].scrollLeft = 0;

    if ($('#fm-more')) on($('#fm-more'), 'click', function () {
      var p = $('#fm-plot');
      if (!p) return;
      p.classList.toggle('is-clip');
      this.textContent = p.classList.contains('is-clip') ? 'المزيد' : 'أقل';
    });
    /* The film's real address, worked out before he taps. The list often has
       no container extension, and the old code filled that gap with mkv, which
       answers 404 on every film when the panel stores mp4. The candidates come
       from what the panel said, the extension it reports for this film first,
       and the first one that answers is the address we hand over. */
    var v = { stream_id: info.stream_id || mv.stream_id || id,
      container_extension: info.container_extension || mv.container_extension || '',
      direct_source: info.direct_source || mv.direct_source || '' };
    /* never the panel's direct_source as a fallback: an empty list makes the
       player build the address from the id instead of handing over a page path */
    var cands = (window.AYData && window.AYData.vodCandidates) ? window.AYData.vodCandidates(pl, v) : [];
    var resolved = '', resolving = false, waiters = [];
    function resolveSrc(done) {
      if (resolved) { done(resolved); return; }
      waiters.push(done);
      if (resolving) return;
      resolving = true;
      var settle = function (u) {
        resolved = u || cands[0] || '';
        var list = waiters; waiters = [];
        for (var i = 0; i < list.length; i++) list[i](resolved);
      };
      var cap = setTimeout(function () { settle(cands[0] || ''); }, 3000);
      window.AYData.vodResolve(pl, v, function (url) { clearTimeout(cap); settle(url || cands[0] || ''); });
    }
    resolveSrc(function () {});

    /* بند ٩٦: المفضلة من صفحة التفاصيل */
    var favBtn = document.getElementById('fm-fav');
    if (favBtn) {
      on(favBtn, 'click', function () {
        if (!(window.AYShell && window.AYShell.workFav)) return;
        var onNow = window.AYShell.workFav.toggle({ id: id, name: (WORK && WORK.name) || '', poster: (WORK && WORK.poster) || '', kind: 'film' });
        favBtn.classList.toggle('is-on', !!onNow);
        favBtn.textContent = onNow ? '♥' : '♡';
        /* مفيش توست: كان بيغطي أسماء طاقم العمل. الحالة والـtitle كفاية */
        favBtn.setAttribute('title', onNow ? 'شيل من المفضلة' : 'أضف للمفضلة');
        favBtn.setAttribute('aria-label', onNow ? 'شيل من المفضلة' : 'أضف للمفضلة');
      });
    }
    on($('#fm-go'), 'click', function () {
      var pos = window.AYShell.savedPos ? window.AYShell.savedPos(id) : 0;
      var dur = Math.round(Number(String(info.duration || mv.duration || '').replace(/[^0-9]/g, '')) || 0);
      var go = function (from) {
        resolveSrc(function (src) {
          var _pu = 'player.html?id=' + encodeURIComponent(id) + '&t=' + at + '&title=' + encodeURIComponent(info.name || '') +
            (src ? '&src=' + encodeURIComponent(src) : '') +
            (dur ? '&dur=' + dur : '') +
            (from ? '&pos=' + Math.floor(from) : '') +
            subParam(info); if (!window.AYPlay || !window.AYPlay(_pu, '')) location.href = _pu;
        });
      };
      if (pos > 5 && window.AYShell.resumePrompt) window.AYShell.resumePrompt(pos, function () { go(pos); }, function () { go(0); });
      else go(0);
    });
    on($('#fm-trailer'), 'click', function () {
      var u = String((state.info && state.info.youtube_trailer) || '');
      if (!u) return;
      /* a youtube id is not a page address: the watch URL is the page */
      var url = /^https?:/i.test(u) ? u : ('https://www.youtube.com/watch?v=' + encodeURIComponent(u));
      window.open(url, '_blank', 'noopener');
    });
    on($('#fm-body'), 'click', function (e) {
      var t = e.target;
      while (t && t !== this && !t.getAttribute('data-more') && !t.getAttribute('data-seg')) t = t.parentNode;
      if (!t || t === this) return;
      if (t.getAttribute('data-more')) { location.href = 'film.html?id=' + encodeURIComponent(t.getAttribute('data-more')); return; }
      var _pu = 'player.html?id=' + encodeURIComponent(id) + '&title=' + encodeURIComponent(info.name || '') + subParam(info); if (!window.AYPlay || !window.AYPlay(_pu, '')) location.href = _pu;
    });
  }

  /* header hides while the page scrolls down, comes back on the way up */
  var last = 0, top = $('#topbar'), scroll = $('#scroll');
  on(scroll, 'scroll', function () {
    var y = scroll.scrollTop;
    if (y > last && y > 40) top.classList.add('is-hidden'); else top.classList.remove('is-hidden');
    last = y;
  });

  on($('#fm-back'), 'click', function () { if (history.length > 1) history.back(); else location.href = 'films.html'; });
  /* the heart keeps the work, and says what it did: added, or taken back out */
  var heart = $('#fm-heart');
  if (heart) heart.classList.toggle('is-on', window.AYShell.workFav.has(id));
  on(heart, 'click', function () {
    var on = window.AYShell.workFav.toggle(WORK);
    this.classList.toggle('is-on', on);
    window.AYShell.toast(on ? 'اتضاف للمفضلة' : 'اتشال من المفضلة');
  });
  /* the address of this work goes to the clipboard for real, and a copy the
     browser refused is reported as a failure, not as done */
  on($('#fm-share'), 'click', function () {
    window.AYShell.copyLink(location.href, function (ok) {
      if (ok) window.AYShell.toast('اتنسخ الرابط');
      else window.AYShell.linkBox(location.href);
    });
  });

  function fetchInfo() {
    if (!(window.AYData && AYData.vodInfo)) { renderError('مش قادر أحمّل بيانات العمل ده.'); return; }
    AYData.vodInfo(pl, id, function (err, d) {
      if (!err && d && d.info && (d.info.name || d.info.plot)) { render(d); return; }
      renderError(window.AYShell && window.AYShell.errText
        ? window.AYShell.errText(err, 'مش قادر أحمّل بيانات العمل ده من السيرفر.')
        : 'مش قادر أحمّل بيانات العمل ده من السيرفر.');
    });
  }

  renderSkeleton();
  fetchInfo();
})();
