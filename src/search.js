/* One search box over the three lists the panel gives us: live channels,
   films and series. Results are grouped, and the search itself is local, so
   typing never waits on the network. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl) { location.replace('index.html'); return; }

  var arNum = window.AYShell.arNum;
  var state = { ch: [], vod: [], ser: [], q: '' };

  /* one shape for both sides of the comparison: Arabic letters that are
     written differently and typed the same way collapse to one, the marks and
     the tatweel go, and Latin is lower-cased. So «أحمد» finds «احمد», «مصطفي»
     finds «مصطفى», and «The Crown» is found by «crown». */
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[ًٌٍَُِّْـ]/g, '')
      .replace(/\s+/g, ' ')
      .replace(/^\s+|\s+$/g, '');
  }

  /* the name he sees and the name the panel kept: a title is often listed in
     Arabic and in its original language, and either one should find it */
  function names(it) {
    return norm(it.name) + ' ' + norm(it.alt || '') + ' ' + norm(it.num || '');
  }

  /* الحروف العربية باللاتيني: عشان من يكتب «ahmed» يلاقي «أحمد» */
  var LAT = { '\u0627': 'a', '\u0623': 'a', '\u0625': 'a', '\u0622': 'a', '\u0628': 'b', '\u062a': 't', '\u062b': 'th',
    '\u062c': 'j', '\u062d': 'h', '\u062e': 'kh', '\u062f': 'd', '\u0630': 'dh', '\u0631': 'r', '\u0632': 'z',
    '\u0633': 's', '\u0634': 'sh', '\u0635': 's', '\u0636': 'd', '\u0637': 't', '\u0638': 'z', '\u0639': 'a',
    '\u063a': 'gh', '\u0641': 'f', '\u0642': 'q', '\u0643': 'k', '\u0644': 'l', '\u0645': 'm', '\u0646': 'n',
    '\u0647': 'h', '\u0648': 'w', '\u064a': 'y', '\u0649': 'a', '\u0629': 'a', '\u0621': '', '\u0624': 'w', '\u0626': 'y' };
  function lat(s) {
    var t = norm(s), out = '', i, c;
    for (i = 0; i < t.length; i++) {
      c = t.charAt(i);
      out += LAT[c] !== undefined ? LAT[c] : c;
    }
    return out.replace(/[^a-z0-9]+/g, '');
  }

  /* مسافة حرفين: الغلطة الواحدة في الكلمة ماتمنعش النتيجة */
  function lev(a, b) {
    var m = a.length, n = b.length, i, j, prev = [], cur = [];
    if (!m) return n;
    if (!n) return m;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur[0] = i;
      for (j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      }
      prev = cur.slice();
    }
    return prev[n];
  }

  function score(name, q) {
    var nm = norm(name), qq = norm(q), nw, qw, i, j, hit, best;
    if (!qq) return 0;
    if (nm.indexOf(qq) !== -1) return 3;
    /* كلمة بكلمة: كل كلمة في البحث لازم تلاقي كلمة في الاسم، بخطأ حرف واحد كتير */
    nw = nm.split(' '); qw = qq.split(' ');
    hit = 0;
    for (i = 0; i < qw.length; i++) {
      best = 9;
      for (j = 0; j < nw.length; j++) {
        if (!qw[i] || !nw[j]) continue;
        if (nw[j].indexOf(qw[i]) !== -1) { best = 0; break; }
        best = Math.min(best, lev(nw[j], qw[i]));
      }
      if (best <= 1 && qw[i].length >= 3) hit++;
    }
    if (hit === qw.length) return 2;
    /* لاتيني ضد عربي: «ahmed» و«أحمد» */
    var ln = lat(name), lq = lat(q);
    if (lq.length >= 3 && ln.length >= 3) {
      if (ln.indexOf(lq) !== -1) return 2;
      /* كلمة بكلمة بعد التحويل: «ahmed» تلاقي «أحمد» */
      var lw = ln.match(/[a-z]+/g) || [], ql = lat(q).match(/[a-z]+/g) || [], qq2 = q.replace(/[^A-Za-z\s]+/g, ' ').toLowerCase().split(/\s+/), bi = 0;
      var lwN = nm.split(' '), qwN = qq.split(' ');
      for (i = 0; i < qwN.length; i++) {
        best = 9;
        for (j = 0; j < lwN.length; j++) {
          var lj = lat(lwN[j]);
          if (!lj || !qwN[i]) continue;
          if (lj.indexOf(lat(qwN[i])) !== -1) { best = 0; break; }
          best = Math.min(best, lev(lj, lat(qwN[i])));
        }
        if (best <= 1 && lat(qwN[i]).length >= 3) bi++;
      }
      if (bi === qwN.length) return 1;
      if (lev(ln, lq) <= 2) return 1;
    }
    return 0;
  }

  function countText(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n <= 10) return arNum(n) + ' ' + few;
    return arNum(n) + ' ' + many;
  }

  /* the count in the header is the real number of matches; the row itself
     carries the first 24 of them. Capping the count at 24 told him a 300-film
     match was a 24-film one. */
  function match(list, q) {
    var out = [], total = 0, i, sc, keep = [];
    for (i = 0; i < list.length; i++) {
      sc = score(names(list[i]), q);
      if (sc > 0) {
        total++;
        if (out.length < 24) keep.push({ it: list[i], sc: sc });
      }
    }
    /* الأقرب أول: اللي اسمه فيه الكلمة بالظبط قبل اللي فيه غلطة */
    keep.sort(function (a, b) { return b.sc - a.sc; });
    for (i = 0; i < keep.length; i++) out.push(keep[i].it);
    return { list: out, total: total };
  }

  /* a poster that never arrives must not leave an empty square: the first
     letter of the name on a colour of its own, picked from the name itself so
     the same title always gets the same colour */
  function letterOf(n) {
    var s = String(n || '').replace(/^[^\u0621-\u064A\u0600-\u06FFA-Za-z0-9]+/, '');
    return (s.charAt(0) || '?').toUpperCase();
  }
  function hueOf(n) {
    var s = String(n || ''), h = 0, i;
    for (i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
    return h;
  }

  /* the same shape the guide uses for a channel number: 001, 002, 014 */
  function pad3(n) {
    var v = String(n == null ? '' : n);
    while (v.length < 3) v = '0' + v;
    return v;
  }

  function chHTML(ch) {
    return '<button class="sr-ch" type="button" data-ch="' + ch.stream_id + '">' +
      '<span class="sr-ch-logo"><span class="sr-ch-l" style="--h:' + hueOf(ch.name) + '">' + letterOf(ch.name) + '</span>' +
        '<img referrerpolicy="no-referrer" alt="" loading="lazy" src="' + ch.stream_icon + '">' +
        '<span class="sr-ch-num">' + pad3(ch.num) + '</span></span>' +
      '<span class="sr-ch-name">' + ch.name + '</span></button>';
  }

  function cardHTML(it, kind) {
    return '<button class="sr-card" type="button" data-' + kind + '="' + it.id + '">' +
      '<span class="sr-card-p"><span class="sr-card-l" style="--h:' + hueOf(it.name) + '">' + letterOf(it.name) + '</span>' +
        '<img referrerpolicy="no-referrer" alt="" loading="lazy" src="' + it.cover + '"></span>' +
      '<span class="sr-card-n">' + it.name + '</span>' +
      '<span class="sr-card-m">' + (it.meta || '') + '</span></button>';
  }

  function group(title, count, body) {
    if (!count) return '';
    return '<section class="sr-group">' +
      '<div class="sr-group-head"><span class="sr-group-title">' + title + '</span>' +
      '<span class="sr-group-count">' + count + '</span></div>' + body + '</section>';
  }

  function render() {
    var q = norm(state.q);
    var box = $('#sr-results');
    if (q.length < 2) {
      box.innerHTML = '';
      $('#sr-hint').textContent = 'اكتب حرفين على الأقل.';
      $('#sr-hint').style.display = '';
      return;
    }
    var chs = match(state.ch, q);
    var vods = match(state.vod, q);
    var sers = match(state.ser, q);
    var total = chs.total + vods.total + sers.total;

    $('#sr-hint').textContent = total ? '' : 'لا توجد نتائج لـ «' + state.q + '».';
    $('#sr-hint').style.display = total ? 'none' : '';

    var h = '';
    if (chs.total) {
      h += group('قنوات', arNum(chs.total),
        '<div class="sr-chans">' +
        chs.list.map(chHTML).join('') + '</div>');
    }
    if (vods.total) {
      h += group('أفلام', arNum(vods.total),
        '<div class="sr-row">' + vods.list.map(function (it) { return cardHTML(it, 'vod'); }).join('') + '</div>');
    }
    if (sers.total) {
      h += group('مسلسلات', arNum(sers.total),
        '<div class="sr-row">' + sers.list.map(function (it) { return cardHTML(it, 'ser'); }).join('') + '</div>');
    }
    box.innerHTML = h;
    document.body.setAttribute('data-results', String(total));
  }

  var t = 0;
  on($('#sr-input'), 'input', function () {
    state.q = this.value;
    $('#sr-field') ;
    this.parentNode.classList.toggle('has-text', !!this.value);
    clearTimeout(t);
    t = setTimeout(render, 90);
  });

  /* المايك: ضغطة واحدة، النتيجة بتتكتب في الخانة، وأول نتيجة بتتفتح لو البحث لقى حاجة */
  var micOn = null;
  on($('#sr-mic'), 'click', function () {
    var btn = this;
    function stop() { btn.classList.remove('is-live'); micOn = null; }
    if (micOn) { try { micOn.stop && micOn.stop(); } catch (e) {} stop(); return; }
    if (!window.AYVoice) { if (window.AYShell) window.AYShell.toast('البحث بالصوت مش متاح على الجهاز ده'); return; }
    btn.classList.add('is-live');
    micOn = window.AYVoice.listen(function (text) {
      stop();
      var i = $('#sr-input');
      i.value = text;
      state.q = text;
      i.parentNode.classList.add('has-text');
      render();
      /* أول نتيجة بتشتغل على طول: اللي بيتكلم مابيتكلمش عشان يدوس */
      /* أول نتيجة بتشتغل على طول: اللي بيتكلم مايتكلمش عشان يدوس */
      setTimeout(function () {
        var first = document.querySelector('#sr-results [data-ch], #sr-results [data-vod], #sr-results [data-ser]');
        if (first) { try { first.click(); } catch (e) {} }
        else if (window.AYShell) window.AYShell.toast('مفيش نتيجة لـ «' + text + '»');
      }, 600);
    }, function (msg) {
      stop();
      if (window.AYShell) window.AYShell.toast(msg);
    });
  });

  /* البحث من الرئيسية بيوصل هنا بالنص: ?q=… */
  /* جاي من المايك في الرئيسية: ابدأ السمع لوحده */
  (function () {
    if (!/[?&]mic=1/.test(location.search)) return;
    var b = $('#sr-mic');
    if (b) setTimeout(function () { try { b.click(); } catch (e) {} }, 1200);
  })();

  (function () {
    var m = String(location.search).match(/[?&]q=([^&]*)/);
    if (!m) return;
    var qv = decodeURIComponent(m[1].replace(/\+/g, ' '));
    var i = $('#sr-input');
    if (i && qv) { i.value = qv; state.q = qv; i.parentNode.classList.add('has-text'); setTimeout(render, 200); }
  })();

  on($('#sr-clear'), 'click', function () {
    var i = $('#sr-input');
    i.value = ''; state.q = '';
    i.parentNode.classList.remove('has-text');
    render(); i.focus();
  });

  on($('#sr-results'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this) {
      if (t.getAttribute && t.getAttribute('data-ch')) {
        var id = t.getAttribute('data-ch'), ch = null, i;
        for (i = 0; i < state.ch.length; i++) if (String(state.ch[i].stream_id) === String(id)) ch = state.ch[i];
        if (ch) {
          var base = 'player.html?title=' + encodeURIComponent(ch.name) + '&poster=' + encodeURIComponent(ch.stream_icon);
          location.href = ch.status === 'off' ? base + '&off=1'
            : base + '&src=' + encodeURIComponent(window.AYData.liveUrl(pl, ch)) + '&live=1';
        }
        return;
      }
      if (t.getAttribute && t.getAttribute('data-vod')) {
        var v = null, k;
        for (k = 0; k < state.vod.length; k++) if (String(state.vod[k].id) === t.getAttribute('data-vod')) v = state.vod[k];
        /* the tap plays the work: the player builds the address from the id,
           since a film's direct_source is not an address */
        if (v) window.AYShell.openWork({ id: v.id, kind: 'film', name: v.name, poster: v.cover });
        return;
      }
      if (t.getAttribute && t.getAttribute('data-ser')) {
        var sid = t.getAttribute('data-ser'), sv = null, j;
        for (j = 0; j < state.ser.length; j++) if (String(state.ser[j].id) === String(sid)) sv = state.ser[j];
        window.AYShell.openWork({
          id: sid, kind: 'series',
          name: sv ? sv.name : '', poster: sv ? sv.cover : ''
        });
        return;
      }
      t = t.parentNode;
    }
  });

  on($('#btn-shuffle'), 'click', function () { window.AYShell.toast('الخلط شغال في الشبكات'); });

  window.__probe = function () {
    return {
      vw: window.innerWidth, vh: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      results: document.body.getAttribute('data-results'),
      groups: $$('.sr-group').length,
      ch: $$('.sr-ch').length,
      cards: $$('.sr-card').length
    };
  };

  window.AYShell.init('home');

  window.AYData.live(pl, function (e1, list) {
    state.ch = list || [];
    window.AYData.vod(pl, function (e2, vods) {
      state.vod = (vods || []).map(function (it) {
        return { id: it.stream_id, name: it.name, alt: it.name_original || it.o_name || '', cover: it.stream_icon, direct: it.direct_source || '', meta: it.genre || '' };
      });
      window.AYData.series(pl, function (e3, sers) {
        state.ser = (sers || []).map(function (it) {
          return { id: it.series_id, name: it.name, alt: it.name_original || it.o_name || '', cover: it.cover, meta: arNum(it.seasons) + ' مواسم' };
        });
        document.body.setAttribute('data-loaded', '1');
        $('#sr-input').focus();
      });
    });
  });
})();
