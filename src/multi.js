/* متعدد الشاشات: ٤ قنوات في شبكة ٢×٢، كل واحدة بتشتغل لوحدها.
   الصوت على شاشة واحدة بس — اللي المستخدم داس عليها — والباقي مكتوم،
   عشان أربع أصوات مع بعض مش مشاهدة. القنوات من نفس قائمة المستخدم،
   والاختيار بيتحفظ في aytv.multi.v1. */
(function (g) {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var KEY4 = 'aytv.multi.v4';
  var KEY2 = 'aytv.multi.v2';
  var KEYMODE = 'aytv.multi.mode';
  var MAX = 4;          /* وضع ٤ شاشات */
  var mode = 4;         /* ٤ أو ٢ — كل وضع بيفتكر قنواته */
  function maxNow() { return mode === 2 ? 2 : 4; }
  function keyNow() { return mode === 2 ? KEY2 : KEY4; }

  var pl = g.AYStore ? g.AYStore.active() : null;
  var all = [];          /* كل القنوات من اللوحة */
  var picked = [];       /* اللي المستخدم اختارها */
  var tiles = [];        /* { ch, el, video, hls } */
  var active = 0;
  var big = -1;

  function num(n) { return String(n).replace(/[0-9]/g, function (d) { return String(d); }); }
  function esc(t) {
    return String(t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function loadIds() {
    var ids = [];
    try { ids = JSON.parse(localStorage.getItem(keyNow()) || '[]') || []; } catch (e) { ids = []; }
    var q = '';
    location.search.replace(/[?&]ids=([^&]*)/, function (m, v) { q = decodeURIComponent(v); return m; });
    if (q) ids = q.split(',').map(function (x) { return String(x).trim(); }).filter(Boolean);
    return ids.slice(0, maxNow());
  }
  function saveIds() {
    try { localStorage.setItem(KEY, JSON.stringify(picked.map(function (c) { return String(c.stream_id); }))); } catch (e) {}
  }

  function loadMode() {
    var m = 0;
    try { m = Number(localStorage.getItem(KEYMODE) || 0); } catch (e) { m = 0; }
    mode = (m === 2) ? 2 : 4;
  }
  function setMode(m) {
    if (m === mode) return;
    mode = (m === 2) ? 2 : 4;
    try { localStorage.setItem(KEYMODE, String(mode)); } catch (e) {}
    loadMode();
  paintModeBtn();
  var ids = loadIds();
    picked = ids.length ? ids.map(byId).filter(Boolean) : all.slice(0, maxNow());
    if (!picked.length) picked = all.slice(0, maxNow());
    picked = picked.slice(0, maxNow());
    active = 0; big = -1;
    paintModeBtn();
    build();
  }
  function paintModeBtn() {
    var b = $('#mv-mode');
    if (b) b.textContent = mode === 2 ? 'شاشتين' : '٤ شاشات';
  }

  function byId(id) {
    for (var i = 0; i < all.length; i++) if (String(all[i].stream_id) === String(id)) return all[i];
    return null;
  }

  /* ---------- الشاشات ---------- */
  function stopTile(t) {
    try { if (t.hls) { t.hls.destroy(); t.hls = null; } } catch (e) {}
    try { t.video.pause(); t.video.removeAttribute('src'); t.video.load(); } catch (e) {}
  }

  function playTile(t) {
    var url = '';
    try { url = g.AYData.liveUrl(pl, t.ch); } catch (e) { url = ''; }
    if (!url) { failTile(t, 'مفيش عنوان للقناة دي'); return; }
    var isHls = /\.m3u8(\?|$)/i.test(url);
    if (isHls && g.Hls && g.Hls.isSupported()) {
      try {
        /* أربع نسخ من hls.js مع بعض: مخزن صغير وبدون worker عشان
           أربع شاشات ماتاكلش المعالج */
        t.hls = new g.Hls({ maxBufferLength: 10, enableWorker: false, lowLatencyMode: false, backBufferLength: 10 });
        t.hls.loadSource(url);
        t.hls.attachMedia(t.video);
        t.hls.on(g.Hls.Events.ERROR, function (evt, data) {
          try { t.lastErr = data && (data.type + '/' + data.details); } catch (e) {}
          if (!data || !data.fatal) return;
          /* لو القناة كانت بتشتغل خلاص، ده انقطاع في البث مش قناة واقفة:
             بنحاول نرجّعها بدل ما نقفل الشاشة */
          if (t.played) {
            try { t.hls.startLoad(); return; } catch (e) {}
          }
          failTile(t, 'القناة مش شغالة دلوقتي');
        });
      } catch (e) { failTile(t, 'القناة مش شغالة دلوقتي'); return; }
    } else {
      t.video.src = url;
    }
    t.video.muted = true;
    on(t.video, 'timeupdate', function () { if (t.video.currentTime > 0.4) t.played = true; });
    on(t.video, 'ended', function () {
      /* بث قصير خلص: نرجّعه من الأول بدل ما الشاشة تفضل سودة */
      if (t.hls) { try { t.hls.startLoad(); return; } catch (e) {} }
      try { t.video.currentTime = 0; t.video.play(); } catch (e) {}
    });
    var p = t.video.play();
    if (p && p.catch) p.catch(function () {});
    on(t.video, 'error', function () { if (!t.hls) failTile(t, 'القناة مش شغالة دلوقتي'); });
  }

  function failTile(t, msg) {
    if (!t.el || t.el.querySelector('.mv-err')) return;
    if (t.played) return;
    var d = document.createElement('div');
    d.className = 'mv-err';
    var sp = document.createElement('span');
    sp.textContent = msg;
    /* القناة بترجع لوحدها في البث العادي؛ هنا لازم زرار بدل ما يخرج ويرجع */
    var rb = document.createElement('button');
    rb.type = 'button';
    rb.className = 'mv-retry';
    rb.textContent = 'جرّب تاني';
    on(rb, 'click', function () {
      try { d.remove(); } catch (e) {}
      stopTile(t);
      t.played = false;
      t.lastErr = '';
      playTile(t);
    });
    d.appendChild(sp);
    d.appendChild(rb);
    t.el.appendChild(d);
  }

  /* مقاس الشاشات: من المساحة المتاحة بعد الهيدر. العرض = الارتفاع × ١٦÷٩،
     ولو العرض طلع أكبر من نص المتاح بنعكس. النتيجة دايمًا ١٦:٩ ومن غير تمرير. */
  function fit() {
    var grid = $('#mv-grid');
    var host = $('#scroll');
    if (!grid || !host) return;
    var n = Math.max(1, tiles.length);
    var cs = getComputedStyle(grid);
    var gap = parseFloat(cs.rowGap || cs.gap) || 8;
    var box = host.getBoundingClientRect();
    var availW = host.clientWidth - (parseFloat(getComputedStyle(host).paddingLeft) || 0) - (parseFloat(getComputedStyle(host).paddingRight) || 0);
    var availH = host.clientHeight - (parseFloat(getComputedStyle(host).paddingTop) || 0) - (parseFloat(getComputedStyle(host).paddingBottom) || 0) - 6;
    var portrait = box.height >= box.width;
    var cols = portrait ? 1 : 2;
    var rows = Math.ceil(n / cols);
    var w = (availW - gap * (cols - 1)) / cols;
    var h = w * 9 / 16;
    if (h * rows + gap * (rows - 1) > availH) {
      h = (availH - gap * (rows - 1)) / rows;
      w = h * 16 / 9;
    }
    w = Math.max(80, Math.floor(w));
    h = Math.max(45, Math.floor(h));
    grid.style.gridTemplateColumns = 'repeat(' + cols + ', ' + w + 'px)';
    grid.style.setProperty('--mv-tw', w + 'px');
    grid.style.setProperty('--mv-th', h + 'px');
  }

  function build() {
    var grid = $('#mv-grid');
    tiles.forEach(stopTile);
    tiles = [];
    grid.innerHTML = '';
    grid.className = 'mv-grid' + (big >= 0 ? ' is-one' : '') + (mode === 2 ? ' is-two' : '');

    if (!picked.length) {
      grid.innerHTML = '<p class="mv-hint">مفيش قنوات مختارة. دوس «اختار القنوات» واختار لحد ٤ قنوات.</p>';
      return;
    }
    picked.forEach(function (ch, i) {
      var el = document.createElement('div');
      el.className = 'mv-tile' + (i === active ? ' is-active' : '') + (i === big ? ' is-big' : '');
      el.setAttribute('data-i', String(i));
      el.innerHTML = '<video class="mv-video" playsinline webkit-playsinline muted preload="auto"></video>' +
        '<span class="mv-name">' + esc(ch.name || 'قناة') + '</span>' +
        '<span class="mv-snd" aria-hidden="true">' + (i === active ? '🔊' : '🔇') + '</span>' +
        '<button class="mv-big" type="button" aria-label="تكبير">⛶</button>';
      grid.appendChild(el);
      var t = { ch: ch, el: el, video: el.querySelector('video'), hls: null };
      tiles.push(t);
      playTile(t);
    });
    setActive(active);
    fit();
  }

  function setActive(i) {
    active = Math.max(0, Math.min(tiles.length - 1, i));
    tiles.forEach(function (t, k) {
      var on2 = k === active;
      t.video.muted = !on2;
      t.el.classList.toggle('is-active', on2);
      var s = t.el.querySelector('.mv-snd');
      if (s) s.textContent = on2 ? '🔊' : '🔇';
      if (on2) { var p = t.video.play(); if (p && p.catch) p.catch(function () {}); }
    });
  }

  on($('#mv-grid'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !t.getAttribute('data-i')) t = t.parentNode;
    if (!t || t === this) return;
    var i = Number(t.getAttribute('data-i')) || 0;
    if (e.target.classList.contains('mv-big')) {
      big = (big === i) ? -1 : i;
      var grid = $('#mv-grid');
      grid.className = 'mv-grid' + (big >= 0 ? ' is-one' : '') + (mode === 2 ? ' is-two' : '');
      tiles.forEach(function (x, k) { x.el.classList.toggle('is-big', k === big); });
      return;
    }
    setActive(i);
  });

  on(g, 'resize', function () { fit(); });
  on(g, 'orientationchange', function () { setTimeout(fit, 120); });

  on($('#mv-back'), 'click', function () {
    if (history.length > 1) history.back(); else location.href = 'live.html';
  });

  /* ---------- ورقة الاختيار ---------- */
  var draft = [];
  function renderList() {
    var box = $('#mv-list');
    if (!box) return;
    var term = ($('#mv-search') && $('#mv-search').value || '').trim();
    var h = '', shown = 0;
    for (var i = 0; i < all.length && shown < 120; i++) {
      var c = all[i];
      if (term && String(c.name || '').indexOf(term) < 0) continue;
      shown++;
      var on2 = draft.indexOf(String(c.stream_id)) > -1;
      h += '<button class="mv-row' + (on2 ? ' is-on' : '') + '" type="button" data-id="' + esc(String(c.stream_id)) + '">' +
        '<span class="mv-row-n">' + num(shown) + '</span>' +
        '<span class="mv-row-t">' + esc(c.name || 'قناة') + '</span>' +
        '<span class="mv-row-c">' + (on2 ? '✓' : '') + '</span></button>';
    }
    if (!shown) h = '<p class="mv-hint">مفيش قناة بالاسم ده.</p>';
    box.innerHTML = h;
    var tt = $('#mv-sheet-t');
    if (tt) tt.textContent = 'اختار ' + num(maxNow()) + ' قنوات · ' + num(draft.length) + ' من ' + num(maxNow());
  }

  function openPicker() {
    draft = picked.map(function (c) { return String(c.stream_id); });
    $('#mv-picker').hidden = false;
    if ($('#mv-search')) $('#mv-search').value = '';
    renderList();
  }
  function closePicker() { $('#mv-picker').hidden = true; }

  on($('#mv-mode'), 'click', function () { setMode(mode === 2 ? 4 : 2); });
  on($('#mv-pick'), 'click', openPicker);
  on($('#mv-sheet-x'), 'click', closePicker);
  on($('#mv-picker'), 'click', function (e) { if (e.target === this) closePicker(); });
  on($('#mv-search'), 'input', renderList);
  on($('#mv-list'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !t.getAttribute('data-id')) t = t.parentNode;
    if (!t || t === this) return;
    var id = t.getAttribute('data-id');
    var k = draft.indexOf(id);
    if (k > -1) draft.splice(k, 1);
    else {
      if (draft.length >= maxNow()) { if (g.AYShell && g.AYShell.toast) g.AYShell.toast(num(maxNow()) + ' قنوات كفاية'); return; }
      draft.push(id);
    }
    renderList();
  });
  on($('#mv-apply'), 'click', function () {
    picked = draft.map(byId).filter(Boolean);
    saveIds();
    closePicker();
    active = 0; big = -1;
    build();
  });

  /* ---------- التحميل ---------- */
  if (!pl) {
    location.replace('index.html');
    return;
  }
  loadMode();
  paintModeBtn();
  var ids = loadIds();
  /* الرسالة الساكنة كانت بتقول «جرّب من شاشة تانية» ومفيش فعل جوه الشاشة:
     بقى فيه إعادة محاولة حقيقية + سبب + رجوع للبث المباشر */
  function L(ar, en) {
    try { if (window.AYL) return window.AYL(ar, en); } catch (e) {}
    return (window.__ayLang === 'en' && en) ? en : ar;
  }

  function mvFail(err) {
    var why = (err && /net|fetch|network/i.test(String(err.message || err))) ? L('النت مش واصل للسيرفر.', 'The network cannot reach the server.')
      : (pl && pl.type === 'm3u') ? L('القائمة دي مش راجعة قنوات.', 'This playlist returned no channels.') : L('السيرفر مش بيرد دلوقتي.', 'The server is not answering right now.');
    $('#mv-grid').innerHTML = '<div class="mv-hint" style="text-align:center">' +
      '<p style="margin:0 0 10px">' + L('مش قادرين نجيب قنوات من البوابة دلوقتي.', 'We cannot get channels from the portal right now.') + ' ' + why + '</p>' +
      '<button type="button" class="load-retry" id="mv-retry">' + L('جرّب تاني', 'Try again') + '</button>' +
      '<button type="button" class="load-retry" id="mv-back" style="margin-inline-start:8px">' + L('رجوع للبث المباشر', 'Back to live TV') + '</button></div>';
    var r = $('#mv-retry'), b = $('#mv-back');
    if (r) r.onclick = function () { r.textContent = 'بنجرّب…'; r.disabled = true; mvLoad(); };
    if (b) b.onclick = function () { location.href = 'live.html'; };
    if (window.AYApplyText) { try { window.AYApplyText(); } catch (e) {} }
  }
  function mvLoad() {
  g.AYData.live(pl, function (err, list) {
    if (err || !list || !list.length) { mvFail(err); return; }
    all = list;
    if (ids.length) picked = ids.map(byId).filter(Boolean);
    if (!picked.length) picked = all.slice(0, maxNow());
    active = 0;
    build();
  });
  }
  mvLoad();
})(window);
