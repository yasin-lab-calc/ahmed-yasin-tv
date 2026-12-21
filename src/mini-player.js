/* المشغّل العائم: كارت صغير في أي شاشة، وفيه **فيديو حقيقي** بيكمل تشغيل من
   الموضع اللي وقف عنده — مش صورة بوستر واسم بس.
   - الفيديو نفسه هو اللي بيرسم الفريم اللي واقف عليه (مش صورة ملقطة: البانل
     مش بيسمح بقراءة بكسل من أصل تاني، فالكانفس مش ممكن).
   - الموضع بيتكتب كل ثانية، فأي انتقال لصفحة تانية المini بيكمل من نفس اللحظة.
   - زرار تشغيل/إيقاف جوه الكارت، وزرار «كمّل» يفتح المشغّل الكبير.
   - لايف: من غير سحب ولا موضع، وبيكتب «مباشر».
   الحالة بتتكتب من src/player-ui.js في ay tv.now.v1. */
(function () {
  'use strict';
  var KEY = 'aytv.now.v1';
  var page = (location.pathname.split('/').pop() || 'index.html');
  if (page === 'player.html') return;
  /* الشل بقى عنده نافذة عائمة أصلية (playMini). لما تكون موجودة، كارت الصفحة
     مابيتبنيش خالص: نافذتين بيشغّلوا فيديو في نفس الوقت = صوت مزدوج */
  if (window.AYNative && typeof window.AYNative.playMini === 'function') return;

  var box = null, video = null, clockEl = null, playBtn = null, it0 = null, hls = null, lastSave = 0, loaded = false, userPaused = false;

  function read() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function clear() { try { localStorage.removeItem(KEY); } catch (e) { } }
  function ar(t) { return String(t == null ? '' : t).replace(/[0-9]/g, function (d) { return String(d); }); }
  function clock(s) {
    s = Math.max(0, Math.floor(Number(s) || 0));
    var m = Math.floor(s / 60), ss = s % 60;
    return ar(m) + ':' + ar((ss < 10 ? '0' : '') + ss);
  }
  function el(tag, css, txt) {
    var d = document.createElement(tag);
    if (css) d.style.cssText = css;
    if (txt != null) d.textContent = txt;
    return d;
  }
  function savePos() {
    if (!video || !it0 || it0.live) return;
    var now = Date.now();
    if (now - lastSave < 900) return;
    lastSave = now;
    it0.pos = Math.floor(video.currentTime || 0);
    it0.ts = now;
    paintClock();
    try { localStorage.setItem(KEY, JSON.stringify(it0)); } catch (e) { }
  }

  function paintMute() {
    if (!box || !video) return;
    var b = box.querySelector('.ay-mini-mute');
    if (b) b.textContent = video.muted ? '🔇' : '';
  }

  function paintBtn() {
    paintMute();
    if (!playBtn || !video) return;
    playBtn.textContent = video.paused ? '▶' : '❚❚';
    playBtn.setAttribute('aria-label', video.paused ? 'تشغيل' : 'إيقاف');
  }

  /* الساعة في الكارت لازم تقول الحقيقة: «شغّال · ١٢:٣٠» ولا «واقف عند ١٢:٣٠».
     قبل كده كانت بتكتب «واقف عند» وهي شغالة، فأحمد افتكرها واقفة. */
  function paintClock() {
    if (!clockEl) return;
    if (it0 && it0.live) { clockEl.textContent = 'مباشر'; return; }
    if (it0 && it0.mkv) { clockEl.textContent = 'بيفتح في المشغّل'; return; }
    var t = video ? Number(video.currentTime) || 0 : 0;
    if (video && video.error) { clockEl.textContent = 'مش قادر يشغّل هنا'; return; }
    if (video && !video.paused && video.readyState >= 2) clockEl.textContent = 'شغّال · ' + clock(t);
    else clockEl.textContent = 'واقف عند ' + clock(t || (it0 && it0.pos) || 0);
  }

  function startPlay() {
    if (!video) return;
    var p = video.play();
    if (p && p.catch) p.catch(function () {
      /* المتصفح رفض الصوت: نشغّل صامت عشان الصورة تكمل، وزرار التشغيل يفضل شغال */
      try { video.muted = true; } catch (e) { }
      var p2 = video.play(); if (p2 && p2.catch) p2.catch(function () { });
      paintBtn(); paintMute(); paintClock();
    });
    setTimeout(paintBtn, 150);
  }

  function attach(it) {
    /* MKV المتصفح مابيفكّهوش خالص (mkv-bridge بيسلّمه للمشغل الجوهري في
       player.html). الكارت العائم مايحاولش يشغّله ويعرض اسم ميت: بيوري
       البوستر ويقول «بيفتح في المشغّل» و«كمّل» تكمّل من المكان. */
    /* blob: عنوان ميت في صفحة تانية، وmkv المتصفح مابيفكّهوش */
    if (it.mkv || /^\s*blob:/i.test(String(it.src || ''))) return;
    var url = String(it.src || '');
    if (!url) { video.removeAttribute('src'); return; }
    var isHls = /\.m3u8(\?|$)/i.test(url);
    if (isHls && !/\.m3u8/i.test('') && window.MediaSource && !window.Hls) {
      var s = document.createElement('script');
      s.src = 'src/vendor/hls.min.js';
      s.onload = function () { attach(it); };
      document.head.appendChild(s);
      return;
    }
    if (isHls && window.Hls && window.Hls.isSupported()) {
      hls = new window.Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(url);
      hls.attachMedia(video);
    } else {
      video.src = url;
    }
    if (!it.live && Number(it.pos) > 0) {
      var seek = function () {
        try { video.currentTime = Number(it.pos) || 0; } catch (e) { }
        video.removeEventListener('loadedmetadata', seek);
      };
      video.addEventListener('loadedmetadata', seek);
    }
    startPlay();
  }

  function build(it) {
    it0 = it;
    /* على الموبايل الكارت بيصغر ويقف فوق الدوك، وعلى الشاشة الكبيرة في الركن
       بمقاس 268px — عشان ما يغطّيش المحتوى ولا أزرار التنقل.
       390: كان 196px بيغطي نص الصف، فبقى 158px وارتفع عن الدوك 12px زيادة */
    var narrow = window.innerWidth <= 560;
    box = el('div', 'position:fixed;inset-inline-start:10px;bottom:' + (narrow ? 92 : 14) + 'px;z-index:95;' +
      'display:flex;flex-direction:column;gap:5px;padding:' + (narrow ? 5 : 8) + 'px;border-radius:14px;' +
      'background:rgba(12,12,15,.96);border:1px solid rgba(231,180,76,.30);' +
      'box-shadow:0 14px 34px -12px rgba(0,0,0,.85);width:' + (narrow ? 'min(150px,42vw)' : 'min(268px,86vw)'));
    box.className = 'ay-mini';

    var frame = el('div', 'position:relative;width:100%;aspect-ratio:16/9;border-radius:10px;overflow:hidden;background:#000');
    if (it.mkv) {
      /* صورة العمل بدل مربع أسود فاضي */
      if (it.poster) {
        var pimg = el('img', 'width:100%;height:100%;object-fit:cover;display:block');
        pimg.setAttribute('alt', ''); pimg.src = it.poster;
        frame.appendChild(pimg);
      }
    } else {
      video = document.createElement('video');
      /* بيشتغل تلقائيًا لما يرجع من المشغّل (زي ما main طلب). بيبدأ صامت:
         الويب فيو على الأندرويد بيرفض التشغيل بالصوت من غير لمسة، وكان
         بيسيب الكارت واقف على الاسم. اللمسة على الصورة بتفتح الصوت.
         ولو طلب قوايم فشل وهو شغال، onFail بيوقفه ويعيد الطلب. */
      video.playsInline = true; video.preload = 'auto'; video.muted = false;
      video.style.cssText = 'width:100%;height:100%;object-fit:contain;display:block;background:#000';
      if (it.poster) video.poster = it.poster;
      video.addEventListener('timeupdate', savePos);
      video.addEventListener('timeupdate', paintClock);
      video.addEventListener('play', function () { paintBtn(); paintClock(); });
      video.addEventListener('pause', function () { paintBtn(); paintClock(); });
      /* محاولة تانية لما البيانات تجهز: أول play() قبل التحميل بيترفض ساعات
         في الويب فيو، والكارت كان يفضل واقف للأبد */
      video.addEventListener('canplay', function () { if (video && video.paused && !userPaused) startPlay(); });
      frame.appendChild(video);
      /* لمسة على الصورة = صوت/صامت */
      frame.addEventListener('click', function () {
        if (!video) return;
        video.muted = !video.muted;
        paintMute();
        if (video.paused && !userPaused) startPlay();
      }, false);
      var mb = el('span', 'position:absolute;top:4px;inset-inline-start:5px;font-size:11px;line-height:1;pointer-events:none', '');
      mb.className = 'ay-mini-mute';
      frame.appendChild(mb);
    }

    var row = el('div', 'display:flex;align-items:center;gap:8px;min-width:0');
    var mid = el('div', 'display:flex;flex-direction:column;gap:1px;min-width:0;flex:1 1 auto');
    /* على الموبايل الاسم واخد سطر لوحده بعرض الكارت (سطرين كتير): «ليالي الحلمية
       — الحلقة ٢» كان بيتقصّر لـ«ليا…» لأن الأزرار كانت واخدة العرض كله */
    var t = el('b', narrow
      ? 'font-size:11px;line-height:1.3;white-space:normal;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word'
      : 'font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', it.title || 'متابعة المشاهدة');
    clockEl = el('span', 'font-size:11px;color:#CFC6B6', it.live ? 'مباشر' : (it.mkv ? 'بيفتح في المشغّل' : ('واقف عند ' + clock(it.pos))));
    if (!narrow) { mid.appendChild(t); mid.appendChild(clockEl); }

    if (!it.mkv) {
      playBtn = el('button', 'flex:0 0 auto;width:32px;height:32px;border-radius:50%;border:0;cursor:pointer;' +
        'background:linear-gradient(180deg,#F3D488,#E7B44C);color:#0A0A0D;font-size:13px;font-weight:700', '❚❚');
      playBtn.type = 'button';
      playBtn.addEventListener('click', function () {
      if (!video) return;
      if (video.paused) {
        userPaused = false;
        if (!loaded) { loaded = true; attach(it0); }
        else startPlay();
        } else { userPaused = true; video.pause(); savePos(); }
        paintBtn();
        paintClock();
      }, false);
    }

    var goBtn = el('button', 'flex:0 0 auto;border:1px solid rgba(231,180,76,.45);background:rgba(231,180,76,.10);' +
      'color:#F3D488;border-radius:9px;padding:6px 9px;font-size:11.5px;cursor:pointer', 'كمّل');
    goBtn.type = 'button';
    goBtn.addEventListener('click', function () { go(it0); }, false);

    var x = el('button', 'flex:0 0 auto;border:0;background:none;color:#9C948A;font-size:16px;line-height:1;padding:2px;cursor:pointer', '×');
    x.type = 'button';
    x.setAttribute('aria-label', 'إغلاق');
    x.addEventListener('click', function () {
      if (video) { try { video.pause(); } catch (e) { } }
      clear();
      if (box && box.parentNode) box.parentNode.removeChild(box);
      box = null; video = null;
    }, false);

    if (narrow) {
      box.appendChild(frame);
      box.appendChild(t);
      var r2 = el('div', 'display:flex;align-items:center;gap:6px;min-width:0');
      clockEl.style.flex = '1 1 auto'; clockEl.style.fontSize = '10.5px';
      r2.appendChild(clockEl);
      if (playBtn) r2.appendChild(playBtn);
      r2.appendChild(goBtn); r2.appendChild(x);
      box.appendChild(r2);
    } else {
      row.appendChild(mid); if (playBtn) row.appendChild(playBtn); row.appendChild(goBtn); row.appendChild(x);
      box.appendChild(frame); box.appendChild(row);
    }
    document.body.appendChild(box);
    attach(it);
    paintBtn();
  }

  function go(it) {
    if (!it) return;
    if (video) { it.pos = Math.floor(video.currentTime || it.pos || 0); }
    var url = 'player.html?' + (it.live ? 'live=1&' : '') +
      (it.id ? 'id=' + encodeURIComponent(it.id) + '&' : '') +
      (it.ep ? 'ep=1&' : '') + (it.ser ? 'ser=' + encodeURIComponent(it.ser) + '&' : '') +
      'title=' + encodeURIComponent(it.title || '') +
      (it.poster ? '&poster=' + encodeURIComponent(it.poster) : '') +
      (it.src ? '&src=' + encodeURIComponent(it.src) : '') +
      (it.ext ? '&ext=' + encodeURIComponent(it.ext) : '') +
      (it.pos ? '&pos=' + Math.floor(it.pos) : '');
    location.href = url;
  }

  function refresh() {
    var it = read();
    var fresh = it && it.ts && (Date.now() - it.ts) < 6 * 3600 * 1000;
    if (!fresh) {
      if (box && box.parentNode) { if (video) { try { video.pause(); } catch (e) { } } box.parentNode.removeChild(box); box = null; video = null; }
      return;
    }
    if (!box) build(it);
    else paintClock();
  }

  /* ---------- لو طلب بانل فشل والكارت شغال: وقّف، أعِد، وارجّع ----------
     مرة واحدة لكل صفحة. البانل باتصال واحد بيرفض القوايم طول ما البث مفتوح،
     فبنحرّر الاتصال ونعيد الطلب بنفس زرار «إعادة المحاولة» بتاع الصفحة. */
  var LOG = 'aytv.minipause.v1', rescued = false, resumeAt = 0;

  function panelUrl(u) { return /player_api\.php|\/get\.php|action=/i.test(String(u || '')); }
  function logPause(why) {
    try {
      var a = JSON.parse(localStorage.getItem(LOG) || '[]');
      a.unshift({ ts: Date.now(), why: String(why).slice(0, 70), page: page });
      localStorage.setItem(LOG, JSON.stringify(a.slice(0, 30)));
    } catch (e) { }
  }
  function findRetry() {
    var bs = document.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) if (/إعادة المحاولة|حاول تاني/.test(bs[i].textContent || '')) return bs[i];
    return null;
  }
  function onFail(why) {
    if (rescued || !video || video.paused) return;
    rescued = true;
    resumeAt = video.currentTime || 0;
    try { video.pause(); } catch (e) { }
    paintBtn();
    logPause(why);
    setTimeout(function () { var b = findRetry(); if (b) b.click(); }, 600);
  }
  function onOk() {
    if (!rescued || !video || !video.paused) return;
    rescued = false;
    try { video.currentTime = resumeAt; } catch (e) { }
    startPlay();
    paintBtn();
  }
  try {
    var X = window.XMLHttpRequest;
    if (X && X.prototype) {
      var _open = X.prototype.open, _send = X.prototype.send;
      X.prototype.open = function (m, u) { this.__ayUrl = u; return _open.apply(this, arguments); };
      X.prototype.send = function () {
        var self = this;
        try {
          self.addEventListener('loadend', function () {
            if (!panelUrl(self.__ayUrl)) return;
            var bad = !self.status || self.status >= 500 || /too many connections/i.test(self.responseText || '');
            if (bad) onFail('http ' + self.status); else onOk();
          });
        } catch (e) { }
        return _send.apply(this, arguments);
      };
    }
  } catch (e) { }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh, false);
  else refresh();
  setInterval(refresh, 3000);
})();
