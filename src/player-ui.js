/* طبقة واجهة المشغّل: أزرار وبيانات فوق التشغيل، من غير أي لمس لدوال التشغيل.
   (١) ±١٠ بتختفي على اللايف. (٢) سرعة التشغيل زرار في الشريط. (٣) «الحلقات»
   بتفتح قايمة حلقات المسلسل من جوه المشغّل. (٤) سطر بيانات: مسلسل/حلقة/موسم.
   (٥) المشغّل يتبع ميل الشاشة. (٦) أزرار مش متأكد إنها شغالة في WebView
   (كاست/PiP) بتتشال من الشاشة. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var q = {};
  location.search.replace(/[?&]([^=&]+)=([^&]*)/g, function (m, k, v) {
    q[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
    return m;
  });
  /* نفس تنضيف الاسم اللي في player.js: الاسم على الشاشة ما يطلعش «اسم?x=y» لو
     الرابط وصل بباراميترز جوّه العنوان */
  function cleanTitle(v) {
    var t = String(v || '');
    var qm = t.indexOf('?');
    if (qm > -1) t = t.slice(0, qm);
    if (t.indexOf('=') > -1) t = t.split(/\s+/).filter(function (w) { return w.indexOf('=') === -1; }).join(' ');
    return t.replace(/[\s\-_|·]+$/, '').trim();
  }
  if (q.title) q.title = cleanTitle(q.title);
  if (q.seriesName) q.seriesName = cleanTitle(q.seriesName);
  var LIVE = !!q.live;
  var EP = !!q.ep;
  var SER = q.ser || '';

  function ar(text) {
    return String(text == null ? '' : text).replace(/[0-9]/g, function (d) { return String(d); });
  }
  function vid() { return document.querySelector('#video video') || document.querySelector('video'); }

  /* ---------- ١) اللايف مالوش تقديم: الأزرار تتشال بدل ما تظهر ميتة ---------- */
  if (LIVE) {
    try { document.body.setAttribute('data-live', '1'); } catch (e) {}
    var b10 = $('#btn-back10'), f10 = $('#btn-fwd10');
    if (b10 && b10.parentNode) b10.parentNode.removeChild(b10);
    if (f10 && f10.parentNode) f10.parentNode.removeChild(f10);
    /* القناة مباشرة: مفيش شريط وقت ولا شريط تقدّم. «١٢:٤٠ / —» كان بيخلي
       القناة تبان زي فيلم واقف (شكوى أحمد على Bein Sport) */
    ['#time', '#pbar'].forEach(function (sel) {
      var el2 = $(sel);
      if (el2) { el2.style.display = 'none'; el2.setAttribute('aria-hidden', '1'); }
    });
  }

  /* ---------- ٦) PiP: زرار ظاهر دايمًا ----------
     كان بيتشال بالكامل لأننا مش متأكدين إنه شغال في WebView. قرار main
     (٢٢ ديسمبر): أي زرار يفضل ظاهر؛ لو المتصفح مش داعمه يبقى معطّل بشكل
     واضح ومكتوب جنبه السبب لما يدوس، مش يختفي من غير تفسير. */
  /* المشغّل مابيحمّلش shell.js، فـ window.AYShell.toast مش موجود هنا وكل
     رسالة كانت بتضيع. الدالة دي بتعرض الرسالة بنفسها لو الشل مش موجود. */
  function toast(m) {
    if (!m) return;
    if (window.AYShell && window.AYShell.toast) { window.AYShell.toast(m); return; }
    try {
      var old = document.getElementById('ay-toast');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      var d = document.createElement('div');
      d.id = 'ay-toast';
      d.className = 'ay-toast';
      d.textContent = m;
      document.body.appendChild(d);
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 2600);
    } catch (e) {}
  }
  window.AYToast = toast;

  var pipBtn = $('#btn-pip');
  function pipOk() {
    try {
      return !!(document.pictureInPictureEnabled &&
        window.HTMLVideoElement && HTMLVideoElement.prototype.requestPictureInPicture);
    } catch (e) { return false; }
  }
  function syncPip() {
    if (!pipBtn) return;
    var ok = pipOk();
    pipBtn.classList.toggle('is-off', !ok);
    pipBtn.setAttribute('aria-disabled', ok ? 'false' : 'true');
    pipBtn.setAttribute('title', ok ? 'تصغير المشغّل' : 'التصغير مش مدعوم في المتصفح ده');
  }
  syncPip();
  setTimeout(syncPip, 1500);

  /* ---------- ٥) ميل الشاشة: التخطيط يتبع الاتجاه ---------- */
  function orient() {
    var p = window.innerHeight > window.innerWidth;
    try { document.body.setAttribute('data-orient', p ? 'portrait' : 'landscape'); } catch (e) {}
    centerPortrait();
  }

  /* الوضع الطولي: البلوك (الفيديو + الاسم + الزراير) بيتوسّط رأسيًا.
     بنقيس الارتفاع الحقيقي للبلوك ونحط الإزاحة في --pl-top. */
  var centering = false;
  function centerPortrait() {
    if (centering) return;
    centering = true;
    var b0 = document.body;
    if (!b0) { centering = false; return; }
    if (b0.getAttribute('data-orient') !== 'portrait') {
      b0.style.removeProperty('--pl-top');
      b0.style.removeProperty('--pl-ctrl');
      b0.style.removeProperty('--pl-stage');
      centering = false;
      return;
    }
    /* القياس بعد ما المتصفح يرسم: الأزرار بتتنقل لبلوك المعلومات بعد layout()،
       والقياس قبل النقلة بيسيب الشريط فوق الأزرار */
    requestAnimationFrame(function () { measurePortrait(); });
  }
  function measurePortrait() {
    try {
      var b = document.body;
      if (!b) return;
      b.style.setProperty('--pl-top', '0px');
      var st = document.getElementById('stage');
      var pi = document.getElementById('pinfo');
      var sh = st ? st.getBoundingClientRect().height : 0;
      /* scrollHeight = ارتفاع المحتوى الحقيقي، مش الارتفاع المقصوص بـ max-height،
         عشان الحساب ما يلفّش على نفسه كل ما الإزاحة تتغيّر */
      var ph = pi ? Math.max(pi.scrollHeight, 0) : 0;
      var top = Math.max(0, Math.round((window.innerHeight - (sh + ph)) / 2));
      b.style.setProperty('--pl-top', top + 'px');
      /* شريط التحكم بيلزق تحت بلوك المعلومات مباشرة: الفيديو والاسم والأزرار
         والتحكم بيبقوا كتلة واحدة، والفراغ كله تحتيهم مش في النص */
      var pr2 = pi ? pi.getBoundingClientRect() : null;
      var ctrl = (pr2 && pr2.height) ? Math.round(pr2.bottom + 8) : Math.round(sh + ph + 8);
      b.style.setProperty('--pl-ctrl', ctrl + 'px');
      b.style.setProperty('--pl-stage', Math.round(sh) + 'px');
      /* ارتفاع شريط التحكم: بلوك المعلومات بيلزق فوقه من تحت */
      /* سطر الانتظار بيتحسب من زرار التشغيل نفسه: تحته بـ24px بالظبط */
      var pb = document.getElementById('btn-play');
      if (pb) b.style.setProperty('--pl-wait-top', Math.round(pb.getBoundingClientRect().bottom + 24) + 'px');
      var bo = document.querySelector('.bottom');
      if (bo) b.style.setProperty('--pl-ctrl-h', Math.round(bo.getBoundingClientRect().height) + 'px');
    } catch (e) {} finally { centering = false; }
  }
  on(window, 'orientationchange', function () { setTimeout(orient, 120); });
  on(window, 'resize', orient);
  orient();

  /* ---------- ٢) سرعة التشغيل: زرار في الشريط، مش جوه شيت ---------- */
  var SPEEDS = [1, 1.25, 1.5, 0.75, 2];
  var si = 0;
  try { var sp0 = Number(localStorage.getItem('aytv.speed.v1') || 1); if (SPEEDS.indexOf(sp0) >= 0) si = SPEEDS.indexOf(sp0); } catch (e) { si = 0; }
  var sbtn = document.createElement('button');
  sbtn.className = 'rbtn ui-speed';
  sbtn.type = 'button';
  sbtn.setAttribute('aria-label', 'سرعة التشغيل');
  sbtn.innerHTML = '<b>' + arDigits(SPEEDS[si]) + '×</b>';
  /* الأرقام عربية في الواجهة العربية: «×١٫٢٥» مش «×1.25» */
  function arDigits(v) {
    return String(v).replace(/[0-9]/g, function (d) { return String(d); })
      .replace(/\./g, '٫');
  }

  function paintSpeed() {
    var v = SPEEDS[si];
    sbtn.querySelector('b').textContent = arDigits(v) + '×';
    var el = vid();
    if (el) { try { el.playbackRate = v; } catch (e) {} }
  }
  on(sbtn, 'click', function (e) {
    e.stopPropagation();
    si = (si + 1) % SPEEDS.length;
    paintSpeed();
    try { localStorage.setItem('aytv.speed.v1', String(SPEEDS[si])); } catch (e) {}
    if (window.AYShell && window.AYShell.toast) window.AYShell.toast('السرعة ' + (SPEEDS[si] === 1 ? 'عادي' : String(SPEEDS[si]) + '×'));
  });
  var more = $('#btn-more');
  if (more && more.parentNode) more.parentNode.insertBefore(sbtn, more);

  /* ---------- ٣) الحلقات: قايمة المسلسل من جوه المشغّل ---------- */
  function episodesOf(d) {
    var out = [], map = d && d.episodes, k, i, list = (d && d.seasons) || [];
    if (map && !Array.isArray(map)) {
      for (k in map) { if (!map.hasOwnProperty(k)) continue; for (i = 0; i < map[k].length; i++) out.push(map[k][i]); }
      if (out.length) return out;
    }
    if (Array.isArray(map)) return map;
    for (i = 0; i < list.length; i++) {
      var eps = list[i].episodes || [], j;
      for (j = 0; j < eps.length; j++) out.push(eps[j]);
    }
    return out;
  }

  function buildEps(data) {
    var wrap = document.createElement('div');
    wrap.className = 'ui-eps';
    var head = document.createElement('div');
    head.className = 'ui-eps-h';
    head.innerHTML = '<b>الحلقات</b>';
    var x = document.createElement('button');
    x.type = 'button'; x.className = 'ui-eps-x'; x.textContent = 'إغلاق';
    on(x, 'click', function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); });
    head.appendChild(x);
    wrap.appendChild(head);
    var list = document.createElement('div');
    list.className = 'ui-eps-list';
    var eps = episodesOf(data);
    for (var i = 0; i < eps.length; i++) {
      (function (ep) {
        var row = document.createElement('button');
        row.type = 'button';
        row.className = 'ui-eps-row' + (String(ep.id) === String(q.id) ? ' on' : '');
        var nm = 'الحلقة ' + ar(ep.episode_num || (i + 1));
        if (ep.season) nm += ' · موسم ' + ar(ep.season);
        row.textContent = nm;
        on(row, 'click', function () {
          var t = ((data.info && data.info.name) || q.title || '') + ' — الحلقة ' + ar(ep.episode_num || (i + 1));
          location.href = 'player.html?id=' + encodeURIComponent(ep.id || '') + '&ep=1' +
            '&ser=' + encodeURIComponent(SER) +
            '&title=' + encodeURIComponent(t) +
            (q.poster ? '&poster=' + encodeURIComponent(q.poster) : '');
        });
        list.appendChild(row);
      })(eps[i]);
    }
    wrap.appendChild(list);
    return wrap;
  }

  if (SER) {
    var ebtn = document.createElement('button');
    ebtn.className = 'rbtn ui-epsbtn';
    ebtn.type = 'button';
    ebtn.setAttribute('aria-label', 'الحلقات');
    ebtn.innerHTML = '<b>الحلقات</b>';
    on(ebtn, 'click', function (e) {
      e.stopPropagation();
      var old = $('.ui-eps');
      if (old && old.parentNode) { old.parentNode.removeChild(old); return; }
      var pl = window.AYStore ? window.AYStore.active() : null;
      if (!pl || !window.AYData || !window.AYData.seriesInfo) return;
      if (window.AYShell && window.AYShell.toast) window.AYShell.toast('بنجيب الحلقات…');
      window.AYData.seriesInfo(pl, SER, function (err, data) {
        if (err || !data) { if (window.AYShell && window.AYShell.toast) window.AYShell.toast('مش قادر أجيب الحلقات'); return; }
        document.body.appendChild(buildEps(data));
      });
    });
    if (more && more.parentNode) more.parentNode.insertBefore(ebtn, more);
  }

  /* ---------- ٤) سطر بيانات تحت العنوان ---------- */
  function dataLine() {
    var host = $('#p-title') || $('.top');
    if (!host || !EP) return;
    var bits = [];
    if (SER) bits.push('مسلسل');
    if (q.title) {
      var parts = String(q.title).split('—');
      if (parts.length > 1 && parts[0]) bits.push(parts[0].trim());
    }
    var m = /الحلقة\s*(\d+)/.exec(String(q.title || ''));
    if (m) bits.push('الحلقة ' + ar(m[1]));
    if (!bits.length) return;
    var line = document.createElement('div');
    line.className = 'ui-data';
    line.textContent = bits.join(' · ');
    if (host.parentNode) host.parentNode.insertBefore(line, host.nextSibling);
  }
  dataLine();


  /* ---------- ٧) دبل تاتش ±١٠ على الصورة ---------- */
  if (!LIVE) {
    var stage = document.getElementById('video') || document.body;
    var lastTap = 0, lastX = 0;
    on(stage, 'pointerup', function (e) {
      var now = Date.now();
      var w = stage.clientWidth || window.innerWidth;
      if (now - lastTap < 320 && Math.abs(e.clientX - lastX) < 60) {
        lastTap = 0;
        var el = vid();
        if (!el || !isFinite(el.duration)) return;
        var dir = (e.clientX > w / 2) ? 1 : -1;
        var to = Math.max(0, Math.min(el.duration - 0.5, el.currentTime + dir * 10));
        try { el.currentTime = to; } catch (err) {}
        if (window.AYShell && window.AYShell.toast) window.AYShell.toast(dir > 0 ? 'قدّم ١٠ ثواني' : 'رجّع ١٠ ثواني');
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      lastTap = now; lastX = e.clientX;
    }, true);
  }

  /* ---------- ٨) الانتقال لوقت معين ---------- */
  if (!LIVE) {
    var gtbtn = document.createElement('button');
    gtbtn.className = 'rbtn ui-goto';
    gtbtn.type = 'button';
    gtbtn.setAttribute('aria-label', 'الانتقال لوقت');
    /* نفس الحكاية: الرمز ⏱ إيموجي وبيختلف شكله/بيغيب حسب خط الجهاز */
    gtbtn.innerHTML = '<b><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="8.2"/><path d="M12 7.6V12l3 1.9"/></svg></b>';
    on(gtbtn, 'click', function (e) {
      e.stopPropagation();
      var old = $('.ui-goto-box');
      if (old && old.parentNode) { old.parentNode.removeChild(old); return; }
      var box = document.createElement('div');
      box.className = 'ui-goto-box';
      box.innerHTML = '<b>الانتقال لوقت</b>' +
        '<div class="ui-goto-row"><input class="ui-goto-in" type="text" inputmode="numeric" placeholder="د:ث مثال 12:30" dir="ltr"><button type="button" class="ui-goto-go">انتقال</button></div>' +
        '<div class="ui-goto-msg"></div>';
      document.body.appendChild(box);
      var inp = box.querySelector('.ui-goto-in');
      var msg = box.querySelector('.ui-goto-msg');
      try { inp.focus(); } catch (err) {}
      function go() {
        var el = vid();
        var t = String(inp.value || '').trim();
        var m = /^(\d{1,2}):(\d{1,2})$/.exec(t);
        var secs = -1;
        if (m) secs = Number(m[1]) * 60 + Number(m[2]);
        else if (/^\d{1,5}$/.test(t)) secs = Number(t);
        if (secs < 0) { msg.textContent = 'اكتب الوقت د:ث'; return; }
        if (!el || !isFinite(el.duration) || secs > el.duration) { msg.textContent = 'الوقت ده أكبر من مدة الفيديو'; return; }
        try { el.currentTime = secs; } catch (err) { msg.textContent = 'مش قادر أنقل'; return; }
        if (box.parentNode) box.parentNode.removeChild(box);
      }
      on(box.querySelector('.ui-goto-go'), 'click', function (ev) { ev.stopPropagation(); go(); });
      on(inp, 'keydown', function (ev) { if (ev.key === 'Enter') { ev.stopPropagation(); go(); } });
    });
    if (more && more.parentNode) more.parentNode.insertBefore(gtbtn, more);
  }



  /* ---------- ١٠) كاست وDLNA: أزرار حقيقية لما الجسر فيه الدوال ---------- */
  var N = window.AYNative || null;
  var hasCast = !!(N && (N.castDevices || N.castScan || N.cast));
  var hasDlna = !!(N && (N.dlnaDevices || N.dlnaScan || N.dlna));

  function parseDevices(raw) {
    var out = [];
    if (!raw) return out;
    var v = raw;
    if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { return []; } }
    if (Array.isArray(v)) out = v;
    else if (v && Array.isArray(v.devices)) out = v.devices;
    else if (v && Array.isArray(v.list)) out = v.list;
    return out.map(function (d) {
      if (typeof d === 'string') return { name: d, id: d };
      return { name: d.name || d.friendlyName || d.title || d.id || 'جهاز', id: d.id || d.uuid || d.name || '' };
    });
  }

  function stateText(kind) {
    try {
      var f = kind === 'cast' ? N.castState : N.dlnaState;
      if (typeof f !== 'function') return '';
      var st = f();
      if (!st) return '';
      if (typeof st === 'string') { try { st = JSON.parse(st); } catch (e) { return String(st); } }
      var on = st.connected || st.state || st.status || '';
      var dev = st.device || st.name || '';
      return String(on) + (dev ? ' · ' + String(dev) : '');
    } catch (e) { return ''; }
  }

  function sendTo(kind, dev, url, title) {
    try {
      if (kind === 'cast') {
        if (typeof N.castSelect === 'function') N.castSelect(dev.id || dev.name);
        if (typeof N.castSend === 'function') { N.castSend(url, title || ''); return true; }
        if (typeof N.castCmd === 'function') { N.castCmd('play', url); return true; }
        if (typeof N.cast === 'function') { N.cast('play', url); return true; }
      } else {
        if (typeof N.dlnaSend === 'function') { N.dlnaSend(dev.id || dev.name, url); return true; }
        if (typeof N.dlnaCmd === 'function') { N.dlnaCmd('play', url); return true; }
        if (typeof N.dlna === 'function') { N.dlna('play', url); return true; }
      }
    } catch (e) { return false; }
    return false;
  }

  function stopCast(kind) {
    try {
      if (kind === 'cast') {
        if (typeof N.castCmd === 'function') { N.castCmd('stop'); return; }
        if (typeof N.cast === 'function') { N.cast('stop'); return; }
      } else {
        if (typeof N.dlnaCmd === 'function') { N.dlnaCmd('stop'); return; }
        if (typeof N.dlna === 'function') { N.dlna('stop'); return; }
      }
    } catch (e) {}
  }

  function openDevices(kind) {
    var old = $('.ui-dev');
    if (old && old.parentNode) { old.parentNode.removeChild(old); return; }
    var box = document.createElement('div');
    box.className = 'ui-dev';
    box.innerHTML = '<div class="ui-dev-h"><b>' + (kind === 'cast' ? 'الكاست' : 'DLNA') + '</b>' +
      '<button type="button" class="ui-dev-x">إغلاق</button></div>' +
      '<div class="ui-dev-st"></div><div class="ui-dev-list"><span class="ui-dev-wait">بندوّر على الأجهزة…</span></div>';
    document.body.appendChild(box);
    on(box.querySelector('.ui-dev-x'), 'click', function () { if (box.parentNode) box.parentNode.removeChild(box); });

    var list = box.querySelector('.ui-dev-list');
    var stEl = box.querySelector('.ui-dev-st');
    var st = stateText(kind);
    if (st) {
      stEl.innerHTML = '<span>متصل: ' + st + '</span>';
      var stop = document.createElement('button');
      stop.type = 'button'; stop.className = 'ui-dev-stop'; stop.textContent = 'إيقاف';
      on(stop, 'click', function () { stopCast(kind); stEl.textContent = 'اتوقف'; });
      stEl.appendChild(stop);
    }

    function render() {
      var raw = null;
      try {
        if (kind === 'cast' && typeof N.castDevices === 'function') raw = N.castDevices();
        else if (kind === 'dlna' && typeof N.dlnaDevices === 'function') raw = N.dlnaDevices();
      } catch (e) { raw = null; }
      var devs = parseDevices(raw);
      if (!devs.length) { list.innerHTML = '<span class="ui-dev-wait">مفيش أجهزة ظاهرة — اتأكد إنك على نفس الشبكة.</span>'; return; }
      list.innerHTML = '';
      devs.forEach(function (d) {
        var row = document.createElement('button');
        row.type = 'button'; row.className = 'ui-dev-row'; row.textContent = d.name;
        on(row, 'click', function () {
          /* نبعث عنوان الملف اللي بيتشغّل فعلًا، مش عنوان صفحة المشغّل */
          var el = vid();
          var mediaUrl = (el && (el.currentSrc || el.src)) || q.src || (location.origin + location.pathname + location.search);
          var ok = sendTo(kind, d, mediaUrl, q.title || '');
          row.textContent = ok ? (d.name + ' · اتبعت') : (d.name + ' · مش قادر أبعت');
        });
        list.appendChild(row);
      });
    }
    try {
      if (kind === 'cast' && typeof N.castScan === 'function') N.castScan();
      if (kind === 'dlna' && typeof N.dlnaScan === 'function') N.dlnaScan();
    } catch (e) {}
    render();
    setTimeout(render, 1500);
    setTimeout(render, 4000);
  }

  function addDevBtn(kind, label) {
    var b = document.createElement('button');
    b.className = 'rbtn ui-devbtn ui-devbtn-' + kind;
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.innerHTML = '<b>' + label + '</b>';
    on(b, 'click', function (e) { e.stopPropagation(); openDevices(kind); });
    if (more && more.parentNode) more.parentNode.insertBefore(b, more);
  }
  if (hasCast) addDevBtn('cast', 'كاست');
  if (hasDlna) addDevBtn('dlna', 'DLNA');


  /* ---------- ١٢) ترجمة من ملف: srt أو vtt من الجهاز ---------- */
  function srtToVtt(txt) {
    var t = String(txt || '').replace(/\r+/g, '');
    if (/^WEBVTT/i.test(t)) return t;
    t = t.replace(/^(\d+)\s*$/gm, '');
    t = t.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    return 'WEBVTT\n\n' + t;
  }
  function attachSub(text, name) {
    var el = vid();
    if (!el) return false;
    var old = document.getElementById('ui-sub-track');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var blob = new Blob([srtToVtt(text)], { type: 'text/vtt' });
    var url = URL.createObjectURL(blob);
    var track = document.createElement('track');
    track.id = 'ui-sub-track';
    track.kind = 'subtitles';
    track.label = name || 'ملف';
    track.srclang = 'ar';
    track.src = url;
    track.default = true;
    el.appendChild(track);
    try { for (var i = 0; i < el.textTracks.length; i++) el.textTracks[i].mode = 'showing'; } catch (e) {}
    return true;
  }
  if (!LIVE) {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = '.srt,.vtt,text/vtt,application/x-subrip';
    input.style.display = 'none';
    document.body.appendChild(input);
    on(input, 'change', function () {
      var f = input.files && input.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        var ok = attachSub(String(r.result || ''), f.name);
        if (window.AYShell && window.AYShell.toast) window.AYShell.toast(ok ? 'الترجمة اتحمّلت: ' + f.name : 'مش قادر أحمّل الترجمة');
      };
      r.readAsText(f);
      input.value = '';
    });
    var sbtn2 = document.createElement('button');
    sbtn2.className = 'rbtn ui-subfile';
    sbtn2.type = 'button';
    sbtn2.setAttribute('aria-label', 'ترجمة من ملف');
    sbtn2.innerHTML = '<b>CC</b>';
    on(sbtn2, 'click', function (e) { e.stopPropagation(); input.click(); });
    if (more && more.parentNode) more.parentNode.insertBefore(sbtn2, more);
  }


  /* ---------- ١٣) مؤقت النوم + تذكّر آخر قناة ---------- */
  var sleepLeft = 0, sleepTimer = 0;
  function paintSleep() {
    var b = document.querySelector('.ui-sleep b');
    if (!b) return;
    if (sleepLeft > 0) b.textContent = String(Math.ceil(sleepLeft / 60)) + 'د';
    else b.innerHTML = MOON;
  }
  function stopSleep() {
    if (sleepTimer) { clearInterval(sleepTimer); sleepTimer = 0; }
    sleepLeft = 0; paintSleep();
  }
  var slp = document.createElement('button');
  slp.className = 'rbtn ui-sleep';
  slp.type = 'button';
  slp.setAttribute('aria-label', 'مؤقت النوم');
  /* الرمز ⏾ مش موجود في خطوط أندرويد، فالزرار كان بيطلع دايرة فاضية.
     أيقونة SVG مش محتاجة أي خط. */
  var MOON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8.2 8.2 0 1 0 10.5 10.5z"/></svg>';
  slp.innerHTML = '<b>' + MOON + '</b>';
  on(slp, 'click', function (e) {
    e.stopPropagation();
    if (sleepLeft > 0) {
      stopSleep();
      if (window.AYShell && window.AYShell.toast) window.AYShell.toast('اتلغى مؤقت النوم');
      return;
    }
    var mins = 30;
    var old = document.querySelector('.ui-sleep-box');
    if (old && old.parentNode) { old.parentNode.removeChild(old); return; }
    var box = document.createElement('div');
    box.className = 'ui-sleep-box';
    box.innerHTML = '<b>يتوقف بعد</b>';
    [15, 30, 45, 60].forEach(function (m) {
      var b2 = document.createElement('button');
      b2.type = 'button'; b2.textContent = String(m) + ' دقيقة';
      on(b2, 'click', function () {
        sleepLeft = m * 60;
        paintSleep();
        if (box.parentNode) box.parentNode.removeChild(box);
        if (sleepTimer) clearInterval(sleepTimer);
        sleepTimer = setInterval(function () {
          sleepLeft--;
          paintSleep();
          if (sleepLeft <= 0) {
            stopSleep();
            var el = vid();
            if (el) { try { el.pause(); } catch (err) {} }
            if (window.AYShell && window.AYShell.toast) window.AYShell.toast('اتوقف التشغيل — مؤقت النوم');
          }
        }, 1000);
        if (window.AYShell && window.AYShell.toast) window.AYShell.toast('هيتوقف بعد ' + String(m) + ' دقيقة');
      });
      box.appendChild(b2);
    });
    document.body.appendChild(box);
  });
  if (more && more.parentNode) more.parentNode.insertBefore(slp, more);

  /* آخر قناة اتفرجت عليها: بتتحفظ هنا وبتظهر كشريحة في شاشة اللايف */
  if (LIVE && q.id) {
    try { localStorage.setItem('aytv.lastch.v1', JSON.stringify({ id: String(q.id), title: q.title || '', ts: Date.now() })); } catch (e) {}
  }


  /* ---------- ١٤) قلب المفضلة جوه المشغّل ---------- */
  var HEART = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9z"/></svg>';
  var HEART_ON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9z"/></svg>';
  function chFavGet() { try { return JSON.parse(localStorage.getItem('aytv.fav.ch.v1') || '{}') || {}; } catch (e) { return {}; } }
  function isFav() {
    if (!q.id) return false;
    if (LIVE) return !!chFavGet()[String(q.id)];
    try { return !!((JSON.parse(localStorage.getItem('aytv.fav.work.v1') || '{}') || {})[String(q.id)]); } catch (e) { return false; }
  }
  function toggleFav() {
    if (!q.id) return false;
    if (LIVE) {
      var o = chFavGet(), id = String(q.id);
      if (o[id]) delete o[id]; else o[id] = true;
      try { localStorage.setItem('aytv.fav.ch.v1', JSON.stringify(o)); } catch (e) {}
      return !!o[id];
    }
    /* صفحة المشغّل مابتحمّلش shell.js، فبنكتب في نفس المخزن اللي شاشة المفضلة
       بتقراه (aytv.fav.work.v1) بنفس الشكل */
    var W = 'aytv.fav.work.v1', o2 = {}, id2 = String(q.id);
    try { o2 = JSON.parse(localStorage.getItem(W) || '{}') || {}; } catch (e) { o2 = {}; }
    if (o2[id2]) delete o2[id2];
    else o2[id2] = { id: id2, name: (q.title || '').split('—')[0].trim(), kind: SER ? 'series' : 'film', poster: q.poster || '', ts: Date.now() };
    try { localStorage.setItem(W, JSON.stringify(o2)); } catch (e) {}
    return !!o2[id2];
  }
  var fbtn = document.createElement('button');
  fbtn.className = 'rbtn ui-fav';
  fbtn.type = 'button';
  fbtn.setAttribute('aria-label', 'المفضلة');
  function paintFav() { fbtn.innerHTML = isFav() ? HEART_ON : HEART; fbtn.classList.toggle('is-on', isFav()); }
  on(fbtn, 'click', function (e) {
    e.stopPropagation();
    var on_ = toggleFav();
    paintFav();
    if (window.AYShell && window.AYShell.toast) window.AYShell.toast(on_ ? 'اتضافت للمفضلة' : 'اتشالت من المفضلة');
  });
  paintFav();
  if (more && more.parentNode) more.parentNode.insertBefore(fbtn, more);

  /* ---------- ٩) حالة «كمّل من هنا» للكارت الصغير بعد الخروج ---------- */
  var NOW_KEY = 'aytv.now.v1';
  function saveNow() {
    var el = vid();
    if (!el) return;
    var pos = Number(el.currentTime) || 0;
    if (pos < 2) return;
    var title = q.title || '';
    /* العنوان نفسه بيسافر مع الحالة: المشغل العائم بيعمل فيديو حقيقي منه،
       فبيوري فريم من الفيلم عند الموضع بدل بوستر واسم */
    /* HLS/MSE بيخلي currentSrc = blob: — عنوان ميت في صفحة تانية، والكارت
       العائم كان بيمسكه ويقف على «اسم الفيلم» من غير صورة (error 4). بنسجّل
       عنوان البانل الحقيقي، وblob مابيتسجّلش خالص. */
    var _src = '';
    try {
      var _cs = String(el.currentSrc || el.src || '');
      _src = /^\s*blob:/i.test(_cs) ? '' : _cs;
    } catch (e) { _src = ''; }
    if (!_src) _src = String(q.src || '');
    var rec = { id: q.id || '', ep: q.ep || '', ser: q.ser || '', live: q.live ? 1 : 0,
      title: title, poster: q.poster || '', pos: Math.floor(pos), ts: Date.now(),
      src: _src, ext: q.ext || '' };
    try { localStorage.setItem(NOW_KEY, JSON.stringify(rec)); } catch (e) {}
  }
  setInterval(saveNow, 3000);
  setTimeout(saveNow, 2500);

  /* MKV مش بيتشغّل في <video> خالص — mkv-bridge بيسلّمه للمشغل الجوهري ومفيش
     عنصر فيديو نقرا منه، فماكانش فيه كارت عائم للفيلم بعد الخروج. بنكتب الحالة
     من موضع الجسر نفسه (aytv.pos.v1) عشان الكارت يفضل موجود و«كمّل» ترجّعه. */
  function isMkvHere() {
    return /mkv/i.test(String(q.ext || '')) || /\.mkv(\?|$)/i.test(String(q.src || ''));
  }
  function saveNowMkv() {
    if (LIVE || !isMkvHere()) return;
    var pos = 0;
    try {
      var all = JSON.parse(localStorage.getItem('aytv.pos.v1') || '{}') || {};
      var r0 = all[String(q.id || '')];
      if (r0 && r0.pos) pos = Number(r0.pos) || 0;
    } catch (e) { }
    var rec = { id: q.id || '', ep: q.ep || '', ser: q.ser || '', live: 0,
      title: q.title || '', poster: q.poster || '', pos: Math.floor(pos), ts: Date.now(),
      src: String(q.src || ''), ext: 'mkv', mkv: 1 };
    try { localStorage.setItem(NOW_KEY, JSON.stringify(rec)); } catch (e) { }
  }
  if (isMkvHere() && !LIVE) {
    saveNowMkv();
    setInterval(saveNowMkv, 3000);
    on(window, 'pagehide', saveNowMkv);
  }
  on(window, 'pagehide', saveNow);
  on(window, 'beforeunload', saveNow);
  on(document, 'timeupdate', function () {}, true);
  var lastSave = 0;
  on(document, 'timeupdate', function (e) {
    var now2 = Date.now();
    if (now2 - lastSave < 3000) return;
    lastSave = now2;
    saveNow();
  }, true);
  on(document, 'visibilitychange', function () { if (document.visibilityState === 'hidden') saveNow(); });


  /* ---------- ١١) الوضع الطولي: فيديو فوق ١٦:٩ وتحته معلومات وأزرار ---------- */
  var pinfo = document.createElement('div');
  pinfo.id = 'pinfo';
  pinfo.className = 'pinfo';
  pinfo.innerHTML = '<div class="pinfo-title"></div><div class="pinfo-sub"></div><div class="pinfo-acts"></div>';
  document.body.appendChild(pinfo);
  var pTitle = pinfo.querySelector('.pinfo-title');
  var pSub = pinfo.querySelector('.pinfo-sub');
  var pActs = pinfo.querySelector('.pinfo-acts');

  /* اسم العمل: سطر واحد فوق شريط التقدم مع بيانات التشغيل، مش معلق لوحده
     تحت — والنسخة القديمة في pinfo بتختفي عشان مايتكررش */
  var cap = document.createElement('div');
  cap.className = 'stage-cap';
  cap.id = 'stage-cap';
  (document.getElementById('stage') || document.body).appendChild(cap);

  function fillInfo() {
    cap.textContent = q.title || 'مشاهدة';
    pTitle.textContent = q.title || 'مشاهدة';
    var bits = [];
    if (SER) bits.push('مسلسل');
    var m = /الحلقة\s*(\d+)/.exec(String(q.title || ''));
    if (m) bits.push('الحلقة ' + ar(m[1]));
    var sm = /موسم\s*(\d+)/.exec(String(q.title || ''));
    if (sm) bits.push('موسم ' + ar(sm[1]));
    pSub.textContent = bits.join(' · ');
    pSub.style.display = bits.length ? '' : 'none';
  }
  fillInfo();

  /* الحلقات بتحمّل بعد كده فبتطوّل البلوك: كل ما ارتفاعه يتغيّر بنعيد التوسيط */
  if (window.ResizeObserver) {
    try { new ResizeObserver(function () { centerPortrait(); }).observe(pinfo); } catch (e) {}
  }

  function layout() {
    var portrait = document.body.getAttribute('data-orient') === 'portrait';
    var acts = ['.ui-speed', '.ui-epsbtn', '.ui-devbtn-cast', '.ui-devbtn-dlna', '.ui-goto', '.ui-subfile', '.ui-sleep', '.ui-fav'];
    var target = portrait ? pActs : (more && more.parentNode ? more.parentNode : null);
    if (!target) return;
    for (var i = 0; i < acts.length; i++) {
      var b = document.querySelector(acts[i]);
      if (b && b.parentNode !== target) {
        if (portrait) target.appendChild(b);
        else target.insertBefore(b, more);
      }
    }
    /* بعد ما الأزرار استقرت في مكانها: أعيد قياس بلوك المعلومات */
    centerPortrait();
  }

  /* في الوضع الطولي، حلقات المسلسل بتتملا تحت الفيديو على طول بدل السواد */
  var pEps = null;
  function fillEps() {
    if (!SER) return;
    if (pEps) return;
    var pl = window.AYStore ? window.AYStore.active() : null;
    if (!pl || !window.AYData || !window.AYData.seriesInfo) return;
    pEps = document.createElement('div');
    pEps.className = 'pinfo-eps';
    pEps.innerHTML = '<div class="pinfo-eps-h">الحلقات</div><div class="pinfo-eps-list">بنجيب الحلقات…</div>';
    pinfo.appendChild(pEps);
    centerPortrait();
    window.AYData.seriesInfo(pl, SER, function (err, data) {
      var list = pEps.querySelector('.pinfo-eps-list');
      if (err || !data) { list.textContent = 'مش قادر أجيب الحلقات'; return; }
      var eps = episodesOf(data);
      list.innerHTML = '';
      eps.forEach(function (ep, i) {
        var row = document.createElement('button');
        row.type = 'button';
        row.className = 'ui-eps-row' + (String(ep.id) === String(q.id) ? ' on' : '');
        row.textContent = 'الحلقة ' + ar(ep.episode_num || (i + 1)) + (ep.season ? ' · موسم ' + ar(ep.season) : '');
        on(row, 'click', function () {
          var t = ((data.info && data.info.name) || q.title || '') + ' — الحلقة ' + ar(ep.episode_num || (i + 1));
          location.href = 'player.html?id=' + encodeURIComponent(ep.id || '') + '&ep=1' +
            '&ser=' + encodeURIComponent(SER) + '&title=' + encodeURIComponent(t) +
            (q.poster ? '&poster=' + encodeURIComponent(q.poster) : '');
        });
        list.appendChild(row);
      });
    });
  }

  layout();
  centerPortrait();
  setTimeout(centerPortrait, 300);
  on(window, 'orientationchange', function () { setTimeout(function () { layout(); centerPortrait(); }, 160); });
  setTimeout(function () { if (document.body.getAttribute('data-orient') === 'portrait') fillEps(); }, 400);
  on(window, 'resize', function () { setTimeout(function () { layout(); centerPortrait(); }, 160); });

  /* السرعة تتطبق على أي عنصر فيديو جديد */
  var obs = window.MutationObserver ? new MutationObserver(function () { var el = vid(); if (el && el.playbackRate !== SPEEDS[si]) { try { el.playbackRate = SPEEDS[si]; } catch (e) {} } }) : null;
  if (obs) obs.observe(document.getElementById('video') || document.body, { childList: true, subtree: true });
})();
