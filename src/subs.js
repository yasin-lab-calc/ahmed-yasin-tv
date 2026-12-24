/* Subtitles in the player.
   The player draws the picture and the controls; this file draws the subtitle
   line over it and makes the three subtitle settings (on/off, size, place)
   change what is on screen. It never touches the player's own state: it reads
   the same <video> element and the same settings key.

   Where the words come from:
     ?sub=<url>          a subtitle file for this title (srt or vtt)
     media/sample.mp4    the clip that ships with the app has its own two
                         tracks, media/sample.ar.srt and media/sample.en.srt
   No file, no line: an empty screen is honest, invented words are not. */
(function (g) {
  'use strict';

  var SET = 'aytv.settings.v1';
  var stage = document.getElementById('stage');
  if (!stage) return;

  var q = {};
  try {
    location.search.replace(/[?&]([^=&]+)=([^&]*)/g, function (m, k, v) {
      q[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
      return m;
    });
  } catch (e) {}

  function settings() {
    try { return JSON.parse(localStorage.getItem(SET)) || {}; } catch (e) { return {}; }
  }
  function subsOn(s) { return s.subs === true || s.subs === 'on'; }

  /* ---------- the line ---------- */
  var layer = document.createElement('div');
  layer.id = 'sub-layer';
  layer.className = 'sub-layer';
  layer.setAttribute('aria-live', 'polite');
  stage.appendChild(layer);

  var style = document.createElement('style');
  style.textContent = [
    '.sub-layer{position:absolute;left:0;right:0;z-index:2;pointer-events:none;',
    'display:flex;justify-content:center;padding:0 14px;direction:rtl;',
    'transition:opacity .12s linear}',
    '.sub-layer.is-off,.sub-layer.is-empty{opacity:0}',
    /* القائمة (المزيد) بتطلع من تحت والشريط كان بيترسم فوقها: السطر بيغطى
       صفوف القائمة، فيتقفل طول ما القائمة مفتوحة */
    '.sub-layer.is-behind{opacity:0}',
    '.sub-layer .sub-line{max-width:min(94%,900px);text-align:center;color:#fff;',
    'background:rgba(0,0,0,.62);border-radius:8px;padding:.22em .55em;',
    'font-weight:700;line-height:1.35;text-shadow:0 1px 2px rgba(0,0,0,.9);',
    'unicode-bidi:plaintext;white-space:pre-line}',
    /* the three sizes follow the screen, so a 32 inch TV and a phone both read */
    '.sub-layer.is-sm .sub-line{font-size:clamp(11px,2.05vw,22px)}',
    '.sub-layer.is-md .sub-line{font-size:clamp(14px,2.7vw,30px)}',
    '.sub-layer.is-lg .sub-line{font-size:clamp(18px,3.6vw,42px)}',
    /* above the bar's progress line when it is at the bottom, under the top
       chips when it is at the top */
    '.sub-layer.is-bottom{bottom:calc(11% + var(--sub-lift,0px))}',
    '.sub-layer.is-top{top:calc(9% + var(--sub-lift,0px))}',
    /* the sheet's own line: what this stream actually has */
    '.sub-note{font-size:11.5px;color:var(--fg-dim,#9FB0C6);padding:0 2px 8px;direction:rtl}'
  ].join('');
  document.head.appendChild(style);

  var line = document.createElement('span');
  line.className = 'sub-line';
  layer.appendChild(line);

  /* ---------- cues ---------- */
  var cues = [];
  var loadedUrl = '';
  var lang = '';
  /* القائمة مفتوحة: السطر بيتقفل، لأن paint() بتعيد كتابة className كل ٢٥٠ms */
  var sheetOpen = false;

  function toSec(t) {
    var m = String(t).replace(',', '.').match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?$/);
    if (!m) return NaN;
    return (Number(m[1] || 0) * 3600) + (Number(m[2]) * 60) + Number(m[3]) +
      Number(((m[4] || '') + '000').slice(0, 3)) / 1000;
  }

  /* srt and vtt share the body; the header line of a vtt file is skipped */
  function parse(text) {
    var out = [], blocks = String(text || '').replace(/\r/g, '').split(/\n{2,}/), i;
    for (i = 0; i < blocks.length; i++) {
      var b = blocks[i].split('\n');
      var at = -1, j;
      for (j = 0; j < b.length; j++) {
        if (b[j].indexOf('-->') > -1) { at = j; break; }
      }
      if (at < 0) continue;
      var bits = b[at].split('-->');
      var a = toSec(bits[0].trim()), z = toSec(String(bits[1] || '').trim().split(/\s+/)[0]);
      if (!isFinite(a) || !isFinite(z)) continue;
      var body = b.slice(at + 1).join('\n').replace(/<[^>]+>/g, '').replace(/\{[^}]*\}/g, '').trim();
      if (!body) continue;
      out.push({ a: a, z: z, t: body });
    }
    out.sort(function (x, y) { return x.a - y.a; });
    return out;
  }

  function load(url, done) {
    if (!url) { done([]); return; }
    if (url === loadedUrl && cues.length) { done(cues); return; }
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', url, true);
      xhr.timeout = 8000;
      xhr.onload = function () {
        if (xhr.status < 200 || xhr.status >= 300) { done([]); return; }
        loadedUrl = url;
        cues = parse(xhr.responseText);
        done(cues);
      };
      xhr.onerror = xhr.ontimeout = function () { done([]); };
      xhr.send();
    } catch (e) { done([]); }
  }

  function isSample() {
    return /(^|\/)media\/sample\.mp4(\?|$)/.test(String(q.src || ''));
  }

  function nativeSubs() {
    return !!(window.AYNative && typeof window.AYNative.playLocalOptions === 'function');
  }

  function trackUrl(l) {
    /* المشغّل الأصلي هو اللي بيعرض الترجمة، فمفيش ملف نحمّله في المتصفح */
    if (nativeSubs()) return '';
    if (q.sub) return q.sub;
    if (isSample()) return 'media/sample.' + (l === 'en' ? 'en' : 'ar') + '.srt';
    return '';
  }

  function choose(l) {
    lang = l || 'ar';
    var url = trackUrl(lang);
    cues = [];
    if (!url) { paint(true); note(); return; }
    load(url, function (list) {
      cues = list || [];
      paint(true);
      note();
    });
  }

  /* ---------- what is on screen ---------- */
  var video = null;
  var shownIdx = -2;

  function findVideo() {
    if (video && video.parentNode) return video;
    video = document.querySelector('#video video');
    return video;
  }

  var lastClass = '';
  function paint(force) {
    var s = settings();
    var on = subsOn(s);
    var cls = 'sub-layer is-' + (s.subSize || 'md') + ' is-' + (s.subPos || 'bottom') +
      (on ? '' : ' is-off') + (cues.length ? '' : ' is-empty') + (sheetOpen ? ' is-behind' : '');
    if (cls !== lastClass) { layer.className = cls; lastClass = cls; }
    if (!on) { if (line.textContent) line.textContent = ''; shownIdx = -2; return; }
    if (!cues.length) { if (line.textContent) line.textContent = ''; return; }
    var v = findVideo();
    /* تأخير الترجمة: بالموجب السطر بيتأخر (بيظهر بعد الصوت)، بالسالب بيسبق.
       الخطوة ٠.٢٥ ث من شيت الترجمة في المشغّل. */
    var off = Number(s.subDelay || 0) || 0;
    var t = (v ? v.currentTime : 0) - off;
    var idx = -1, i;
    for (i = 0; i < cues.length; i++) {
      if (t >= cues[i].a && t < cues[i].z) { idx = i; break; }
    }
    if (idx === shownIdx && !force) return;
    shownIdx = idx;
    if (idx < 0) { if (line.textContent) line.textContent = ''; if (lastClass.indexOf('is-empty') < 0) { lastClass += ' is-empty'; layer.className = lastClass; } }
    else {
      if (lastClass.indexOf('is-empty') > -1) { lastClass = lastClass.replace(' is-empty', ''); layer.className = lastClass; }
      if (line.textContent !== cues[idx].t) line.textContent = cues[idx].t;
    }
  }

  /* ---------- the sheet says what this stream has ---------- */
  var noteEl = null;
  function note() {
    var panel = document.querySelector('.sheet-panel');
    if (!panel) return;
    if (!noteEl || !noteEl.parentNode) {
      noteEl = document.createElement('div');
      noteEl.className = 'sub-note';
      var opts = document.getElementById('sheet-opts');
      if (opts && opts.parentNode === panel) panel.insertBefore(noteEl, opts);
      else panel.appendChild(noteEl);
    }
    var s = settings();
    /* the note belongs inside the subtitles list, not over the whole menu: on
       the «المزيد» list it read as a warning about a row he had not opened */
    var tab = document.body.getAttribute('data-sheet') || '';
    if (tab !== 'subs') { noteEl.textContent = ''; noteEl.style.display = 'none'; return; }
    noteEl.style.display = '';
    if (!subsOn(s)) noteEl.textContent = 'الترجمة مقفولة من الإعدادات — افتحها من الإعدادات ← الترجمة.';
    else if (!trackUrl(lang || 'ar')) noteEl.textContent = 'لا توجد ترجمة لهذا البث.';
    else if (!cues.length) noteEl.textContent = 'بنحمّل الترجمة…';
    else noteEl.textContent = 'الترجمة: ' + (lang === 'en' ? 'English' : 'العربية') + ' · ' + String(cues.length).replace(/[0-9]/g, function (d) { return String(d); }) + ' سطور';
  }

  function watchSheet() {
    var sheet = document.getElementById('sheet');
    if (!sheet || !window.MutationObserver) return;
    var sync = function () {
      sheetOpen = sheet.classList.contains('is-on');
      layer.classList.toggle('is-behind', sheetOpen);
      paint(true);
      if (sheetOpen) setTimeout(note, 0);
    };
    new MutationObserver(sync).observe(sheet, { attributes: true, attributeFilter: ['class'] });
    sync();
  }

  /* the player paints its own option list; a click on a track is read here too,
     after the player has stored the choice */
  /* capture, not bubble: the player repaints its option list on the same
     click, which detaches the button before a bubbling listener sees it */
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('#sheet-opts .opt') : null;
    if (!b) return;
    /* بس صفوف اللغات في تبويب الترجمة: أي دوسة تانية (الحجم، المكان، رجوع،
       مسار صوت) كانت بتعمل choose('ar') من جديد وتفضّي السطور وتحمّلها تاني */
    if ((document.body.getAttribute('data-sheet') || '') !== 'subs') return;
    var v = b.getAttribute('data-v');
    if (v == null) return;
    if (v === 'off') { cues = []; line.textContent = ''; paint(true); note(); return; }
    if (v === 'English') { choose('en'); return; }
    if (v === 'Arabic') { choose('ar'); return; }
    choose('ar');
  }, true);

  /* ---------- boot ---------- */
  var bootLang = '';
  function boot() {
    var s = settings();
    /* the same three keys the settings page writes, read here on every change */
    paint(true);
    if (!subsOn(s)) { note(); return; }
    var want = q.sub ? (/(\.|_)(en|eng)\.(srt|vtt)$/i.test(q.sub) ? 'en' : 'ar') : 'ar';
    if (want !== bootLang) { bootLang = want; choose(want); }
  }

  boot();
  watchSheet();
  setInterval(function () { findVideo(); paint(false); }, 250);

  /* the settings page is another page, but a device can keep this one open in
     another tab: a change there lands here without a reload */
  g.addEventListener('storage', function (e) {
    if (e && e.key === SET) { bootLang = ''; boot(); }
  }, false);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { bootLang = ''; boot(); }
  }, false);

  g.AYSubs = {
    state: function () {
      var s = settings();
      return { on: subsOn(s), size: s.subSize || 'md', pos: s.subPos || 'bottom',
        lang: lang, cues: cues.length, text: line.textContent,
        /* اللغات اللي فيه ملف ليها فعلًا للبث الحالي: المشغّل بيعرض
           اللي موجود بس، ومش بيعرض اختيار لملف مش موجود */
        tracks: { ar: !!trackUrl('ar'), en: !!trackUrl('en') },
        fontSize: g.getComputedStyle(line).fontSize,
        top: Math.round(layer.getBoundingClientRect().top),
        bottom: Math.round(g.innerHeight - layer.getBoundingClientRect().bottom) };
    },
    /* ملف من الجهاز: بنعمله object URL وبنستخدمه كأنه ?sub= — نفس المحلل
       ونفس الإعدادات، من غير ما نلمس مسار البانل */
    useUrl: function (u) {
      if (!u) return;
      q.sub = String(u);
      loadedUrl = '';
      cues = [];
      bootLang = '';
      boot();
    },
    reload: function () { bootLang = ''; boot(); }
  };
})(window);
