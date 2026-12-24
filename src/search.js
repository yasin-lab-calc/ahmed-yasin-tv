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
  var state = { ch: [], vod: [], ser: [], q: '', cats: { live: [], vod: [], ser: [] }, cat: null };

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

  /* فرانكو: الأرقام اللي بتتكتب بدل الحروف العربية (3=ع، 7=ح، 5=خ، 4=ش، 6=ط، 8=ق، 9=ص، 2=ء/أ).
     بتتحوّل لحروف قبل المقارنة اللاتينية، فـ«a7med» تلاقي «أحمد» و«fylm» تلاقي «فيلم». */
  var FRANCO = { '2': 'a', '3': 'a', '4': 'sh', '5': 'kh', '6': 't', '7': 'h', '8': 'q', '9': 's' };
  function franco(t) {
    return String(t).replace(/[23456789]/g, function (d) { return FRANCO[d] || d; });
  }
  function latF(s) { return franco(lat(s)); }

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
    var ln = latF(name), lq = latF(q);
    if (lq.length >= 3 && ln.length >= 3) {
      if (ln.indexOf(lq) !== -1) return 2;
      /* كلمة بكلمة بعد التحويل: «ahmed» تلاقي «أحمد» */
      var lw = ln.match(/[a-z]+/g) || [], ql = lat(q).match(/[a-z]+/g) || [], qq2 = q.replace(/[^A-Za-z\s]+/g, ' ').toLowerCase().split(/\s+/), bi = 0;
      var lwN = nm.split(' '), qwN = qq.split(' ');
      for (i = 0; i < qwN.length; i++) {
        best = 9;
        for (j = 0; j < lwN.length; j++) {
          var lj = latF(lwN[j]);
          if (!lj || !qwN[i]) continue;
          if (lj.indexOf(latF(qwN[i])) !== -1) { best = 0; break; }
          best = Math.min(best, lev(lj, latF(qwN[i])));
        }
        if (best <= 1 && latF(qwN[i]).length >= 3) bi++;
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

  /* الاقتراحات: المفضلة الأول لو فيه، وبعدها أول القوائم زي ما هي */
  function sugHTML() {
    var favs = {};
    try { favs = JSON.parse(localStorage.getItem('aytv.fav.ch.v1') || '{}') || {}; } catch (e) { favs = {}; }
    var chs = state.ch.slice(0, 24).sort(function (a, b) {
      var fa = favs[String(a.stream_id)] ? 1 : 0, fb = favs[String(b.stream_id)] ? 1 : 0;
      return fb - fa;
    }).slice(0, 12);
    var works = state.vod.slice(0, 6).map(function (it) { return cardHTML(it, 'vod'); })
      .concat(state.ser.slice(0, 6).map(function (it) { return cardHTML(it, 'ser'); }));
    var h = '';
    if (chs.length) {
      h += group('قنوات تقدر تبدأ بيها', arNum(chs.length),
        '<div class="sr-chans">' + chs.map(chHTML).join('') + '</div>');
    }
    if (works.length) {
      h += group('أفلام ومسلسلات', arNum(works.length), '<div class="sr-row">' + works.join('') + '</div>');
    }
    return h;
  }

  /* أقرب اسم لما مفيش نتايج: أقل مسافة تعديل على كلمة من اسم العنصر.
     بيانات حقيقية من القوائم المحمّلة — مفيش اسم مخترع. */
  function suggestFor(q) {
    var qq = norm(q);
    if (qq.length < 3) return '';
    var best = '', bd = 3, sets = [state.ch, state.vod, state.ser], i, j, k;
    for (i = 0; i < sets.length; i++) {
      var list = sets[i] || [];
      for (j = 0; j < list.length; j++) {
        var nm = String(list[j] && list[j].name || '');
        if (!nm) continue;
        var words = norm(nm).split(' ');
        for (k = 0; k < words.length; k++) {
          if (!words[k] || words[k].length < 3) continue;
          var d = lev(words[k], qq);
          if (d < bd) { bd = d; best = nm; }
        }
        if (bd === 1) return best;
      }
    }
    return bd <= 2 ? best : '';
  }

  function render() {
    var q = norm(state.q);
    var box = $('#sr-results');
    if (q.length < 2) {
      /* نص الشاشة كان فاضي أسود تحت الكيبورد. بدل الفراغ: اقتراحات من نفس
         القوائم المحمّلة — بيانات حقيقية بس، مفيش حاجة مخترعة */
      box.innerHTML = sugHTML();
      document.body.classList.remove('has-results');
      $('#sr-hint').textContent = (window.__ayT ? window.__ayT('اكتب حرفين على الأقل.') : 'اكتب حرفين على الأقل.');
      $('#sr-hint').style.display = '';
      paintRecent();
      return;
    }
    /* أقسام: مطابقة اسم التصنيف — النتايج في قسم مستقل فوق المحتوى */
    var catHits = [];
    (function () {
      var sets = [['live', state.cats.live, 'قنوات'], ['vod', state.cats.vod, 'أفلام'], ['ser', state.cats.ser, 'مسلسلات']], i, j;
      var seen = {};
      for (i = 0; i < sets.length; i++) {
        var list = sets[i][1] || [];
        for (j = 0; j < list.length; j++) {
          var nm = String(list[j].category_name == null ? '' : list[j].category_name);
          if (!nm) continue;
          if (norm(nm).indexOf(q) === -1) continue;
          var key = sets[i][0] + ':' + String(list[j].category_id);
          if (seen[key]) continue;
          seen[key] = 1;
          catHits.push({ type: sets[i][0], id: String(list[j].category_id), name: nm, kind: sets[i][2] });
        }
      }
    })();
    var catHTML = '';
    if (catHits.length) {
      catHTML = group('أقسام', arNum(catHits.length),
        '<div class="sr-cats">' + catHits.map(function (c) {
          return '<button class="sr-cat" type="button" data-cat="' + c.type + ':' + c.id + '" data-catn="' + c.name.replace(/"/g, '&quot;') + '">' +
            '<span class="sr-cat-n">' + c.name + '</span><span class="sr-cat-k">' + c.kind + '</span></button>';
        }).join('') + '</div>');
    }
    var chs = match(state.ch, q);
    var vods = match(state.vod, q);
    var sers = match(state.ser, q);
    var total = chs.total + vods.total + sers.total;

    /* لو فيه أقسام مطابقة، مفيش «لا توجد نتائج» — القسم نفسه نتيجة */
    var anyCat = !!(catHits && catHits.length);
    var sug = (total || anyCat) ? '' : suggestFor(q);
    $('#sr-hint').textContent = (total || anyCat) ? '' : 'لا توجد نتائج لـ «' + state.q + '».';
    $('#sr-hint').style.display = total ? 'none' : '';

    var h = '';
    if (sug) {
      h += '<button class="sr-sug" type="button" data-sug="' + sug.replace(/"/g, '&quot;') + '">' +
        (window.__ayT ? window.__ayT('قصدك') : 'قصدك') + ': ' + sug + '؟</button>';
    }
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
    if (state.cat) {
      var cl = state.cat, only = [];
      if (cl.type === 'live') only = (state.ch || []).filter(function (it) { return String(it.category_id) === cl.id; });
      else if (cl.type === 'vod') only = (state.vod || []).filter(function (it) { return it.cat === cl.id; });
      else only = (state.ser || []).filter(function (it) { return it.cat === cl.id; });
      var fh = '<button class="sr-cat sr-cat-on" type="button" data-cat-clear="1">' +
        (window.__ayT ? window.__ayT('القسم') : 'القسم') + ': ' + cl.name + ' ✕</button>';
      var body = '';
      if (cl.type === 'live') body = '<div class="sr-chans">' + only.map(chHTML).join('') + '</div>';
      else body = '<div class="sr-row">' + only.map(function (it) { return cardHTML(it, cl.type === 'vod' ? 'vod' : 'ser'); }).join('') + '</div>';
      h = '<section class="sr-group"><div class="sr-group-head"><span class="sr-group-title">' + cl.name +
        '</span><span class="sr-group-count">' + arNum(only.length) + '</span></div>' +
        '<div class="sr-cats">' + fh + '</div>' + body + '</section>';
      total = only.length;
    } else if (catHTML) {
      h = catHTML + h;
    }
    box.innerHTML = h;
    document.body.setAttribute('data-results', String(total));
    /* النتائج ظهرت: الكيبورد على الشاشة بيتشال على الشاشات الكبيرة عشان
       النتائج تاخد الشاشة كلها بدل نصها */
    document.body.classList.toggle('has-results', total > 0);
    /* النتائج نزلت من كيبورد حقيقي: الكيبورد على الشاشة يتشال. لو المستخدم
       بيكتب على الكيبورد اللي على الشاشة نفسه ما يتشالش تحت صباعه. */
    if (total > 0 && !fromKeys) kbOpen(false);
    fromKeys = false;
  }

  var t = 0;
  /* الكيبورد على الشاشة بيتخفي لما النتائج تظهر، لكن لو المستخدم رجع للخانة
     عشان يعدّل الكلمة لازم يرجع تاني: التركيز بيفتحه، والخروج بيقفله */
  function kbOpen(on) { document.body.classList.toggle('kb-open', !!on); }
  on($('#sr-input'), 'focus', function () { kbOpen(true); });
  on($('#sr-input'), 'blur', function () { kbOpen(false); });
  /* الخانة بتاخد الفوكس لوحدها أول ما الصفحة تفتح، فحدث focus مش بيوصل:
     أي دوسة على الخانة أو على الكيبورد نفسه بترجّعه ظاهر */
  var fromKeys = false;
  on(document, 'pointerdown', function (e) {
    var t = e.target;
    while (t && t !== document) {
      if (t.className && String(t.className).indexOf('sr-keys') === 0) { fromKeys = true; kbOpen(true); return; }
      if (t.id === 'sr-input' || t.id === 'sr-field') { fromKeys = false; kbOpen(true); return; }
      t = t.parentNode;
    }
  });
  if (document.activeElement && document.activeElement.id === 'sr-input') kbOpen(true);

  on($('#sr-input'), 'input', function () {
    state.q = this.value;
    $('#sr-field') ;
    this.parentNode.classList.toggle('has-text', !!this.value);
    clearTimeout(t);
    t = setTimeout(render, 90);
  });

  on($('#sr-clear'), 'click', function () {
    var i = $('#sr-input');
    i.value = ''; state.q = '';
    i.parentNode.classList.remove('has-text');
    this.hidden = true;
    render(); paintRecent(); i.focus();
  });
  /* الزرار مخفي لحد ما يبقى فيه كلام: زرار ظاهر ومابيعملش حاجة بيتلخبط */
  (function () {
    var i = $('#sr-input'), b = $('#sr-clear');
    if (!i || !b) return;
    b.hidden = !String(i.value || '').trim();
    on(i, 'input', function () { b.hidden = !String(i.value || '').trim(); });
  })();


  /* آخر عمليات البحث: تظهر شرائح تحت الخانة لما تكون فاضية، وبتتسجل لما
     المستخدم يوقف كتابة على كلمة ليها نتائج. بتوفر عليه يعيد كتابة نفس الاسم. */
  var RECENT = 'aytv.srch.v1';
  function recentGet() {
    try { return JSON.parse(localStorage.getItem(RECENT) || '[]') || []; } catch (e) { return []; }
  }
  function recentPut(list) {
    try { localStorage.setItem(RECENT, JSON.stringify(list.slice(0, 6))); } catch (e) {}
  }
  function paintRecent() {
    var box = $('#sr-recent');
    if (!box) return;
    var list = recentGet(), h = '', i;
    if (!list.length || String(state.q || '').trim()) { box.innerHTML = ''; box.hidden = true; return; }
    for (i = 0; i < list.length; i++) {
      h += '<button class="sr-rec" type="button" data-rec="' + encodeURIComponent(list[i]) + '">' + list[i] + '</button>';
    }
    h += '<button class="sr-rec sr-rec-x" type="button" data-rec-clear="1">مسح</button>';
    box.innerHTML = h;
    box.hidden = false;
  }
  function remember(q) {
    q = String(q || '').trim();
    if (q.length < 2) return;
    var list = recentGet().filter(function (x) { return x !== q; });
    list.unshift(q);
    recentPut(list);
  }
  var rt = 0;
  on($('#sr-input'), 'input', function () {
    /* كتابة جديدة = فلتر القسم يتمسح، النتايج ترجع لكل حاجة */
    state.cat = null;
    /* الشرائح بتتخفي على طول أول ما يكتب، والتسجيل بيحصل بعد ما يهدى */
    clearTimeout(rt);
    paintRecent();
    rt = setTimeout(function () {
      var v = $('#sr-input').value;
      var total = document.body.getAttribute('data-results');
      if (String(total) && Number(total) > 0) remember(v);
    }, 1200);
  });
  var recBox = document.createElement('div');
  recBox.className = 'sr-recent';
  recBox.id = 'sr-recent';
  recBox.hidden = true;
  var hintEl = $('#sr-hint');
  if (hintEl && hintEl.parentNode) hintEl.parentNode.insertBefore(recBox, hintEl);
  on(recBox, 'click', function (e) {
    var t = e.target;
    if (t.getAttribute && t.getAttribute('data-rec-clear')) { recentPut([]); paintRecent(); return; }
    var v = t.getAttribute && t.getAttribute('data-rec');
    if (!v) return;
    var i = $('#sr-input');
    i.value = decodeURIComponent(v);
    state.q = i.value;
    i.parentNode.classList.add('has-text');
    render();
    paintRecent();
  });
  paintRecent();

  on($('#sr-results'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this) {
      /* قسم: دوسة بتفلتر النتايج على القسم ده، والزرار التاني بيمسح الفلتر */
      if (t.getAttribute && t.getAttribute('data-cat-clear')) { state.cat = null; render(); return; }
      if (t.getAttribute && t.getAttribute('data-cat')) {
        var cv = String(t.getAttribute('data-cat')).split(':');
        state.cat = { type: cv[0], id: cv[1], name: t.getAttribute('data-catn') || '' };
        render(); return;
      }
      /* «قصدك؟»: دوسة بتحط الاسم في الخانة وتبحث بيه */
      if (t.getAttribute && t.getAttribute('data-sug')) {
        var sg = t.getAttribute('data-sug');
        var inp = $('#sr-input') || document.querySelector('#sr-input, input[type="search"], input.search');
        if (inp) { inp.value = sg; inp.parentNode && inp.parentNode.classList.add('has-text'); }
        state.q = sg; state.cat = null;
        render();
        return;
      }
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

  /* قبل ما القوائم توصل: هيكل تحميل بشكل النتايج بدل نص فاضي تحت الكيبورد */
  (function () {
    var box = $('#sr-results');
    if (!box) return;
    var h = '<div class="sr-sk">', i;
    for (i = 0; i < 6; i++) h += '<i class="sk"></i>';
    box.innerHTML = h + '</div>';
    var hint = $('#sr-hint');
    if (hint) { hint.textContent = 'بنجيب القنوات والأفلام والمسلسلات…'; hint.style.display = ''; }
  })();

  window.AYData.live(pl, function (e1, list) {
    state.ch = list || [];
    window.AYData.vod(pl, function (e2, vods) {
      state.vod = (vods || []).map(function (it) {
        return { id: it.stream_id, name: it.name, alt: it.name_original || it.o_name || '', cover: it.stream_icon, direct: it.direct_source || '', meta: it.genre || '', cat: String(it.category_id == null ? '' : it.category_id) };
      });
      window.AYData.series(pl, function (e3, sers) {
        state.ser = (sers || []).map(function (it) {
          return { id: it.series_id, name: it.name, alt: it.name_original || it.o_name || '', cover: it.cover, meta: arNum(it.seasons) + ' مواسم', cat: String(it.category_id == null ? '' : it.category_id) };
        });
        document.body.setAttribute('data-loaded', '1');
        /* بند «أقسام»: أسماء التصنيفات من البانل، عشان «عربي» تلاقي قسمها */
        try {
          if (window.AYData.liveCats) window.AYData.liveCats(pl, function (e, l) { state.cats.live = l || []; render(); });
          if (window.AYData.vodCats) window.AYData.vodCats(pl, function (e, l) { state.cats.vod = l || []; render(); });
          if (window.AYData.seriesCats) window.AYData.seriesCats(pl, function (e, l) { state.cats.ser = l || []; render(); });
        } catch (eC) {}
        render();          /* الاقتراحات محتاجة القوائم، فتترسم أول ما توصل */
        $('#sr-input').focus();
      });
    });
  });
})();
