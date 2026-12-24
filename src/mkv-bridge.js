/* حلقة MKV: المتصفح مابيفكّش Matroska، فمفيش فايدة من محاولة تشغيلها هنا.
   - لو التطبيق الأندرويد حاطط جسر AndroidPlayer، بنسلّمها للمشغل الجوهري
     (libVLC) بموضع التوقف، وبنسمع منه لما يقفل عشان نحفظ المكان.
   - لو مفيش جسر (ويب عادي)، بنعرض كارت صادق بدل رسالة «المشغل رفض العنوان». */
(function (g) {
  'use strict';
  if (!/player\.html$/i.test(location.pathname)) return;

  var POS = 'aytv.pos.v1';

  function param(k) {
    var out = '';
    location.search.replace(/[?&]([^=&]+)=([^&]*)/g, function (m, key, v) {
      if (decodeURIComponent(key) === k) out = decodeURIComponent(v.replace(/\+/g, ' '));
      return m;
    });
    return out;
  }
  function ar(x) { return String(x).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(Number(d)); }); }
  function esc(t) {
    return String(t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function posRead() {
    try { return JSON.parse(localStorage.getItem(POS) || '{}') || {}; } catch (e) { return {}; }
  }
  function posWrite(id, sec, dur) {
    if (!id) return;
    try {
      var all = posRead();
      all[id] = { pos: Math.max(0, Math.round(sec)), dur: Math.max(0, Math.round(dur || 0)), ts: Date.now() };
      localStorage.setItem(POS, JSON.stringify(all));
    } catch (e) {}
  }

  var src = param('src') || param('url') || '';
  var ext = (param('ext') || '').toLowerCase();
  var isMkv = ext === 'mkv' || /\.mkv(\?|$)/i.test(src);
  if (!isMkv) return;

  var id = param('id') || '';
  var title = param('title') || 'الحلقة';
  var poster = param('poster') || '';
  var startSec = 0;
  try { var p0 = posRead()[id]; if (p0 && p0.pos) startSec = Number(p0.pos) || 0; } catch (e) {}

  /* MKV مابيوصلش لـhandToNative أصلاً: المشغل بيحاول يفك الملف ويفشل قبلها.
     فبنسلّمه للجسر هنا مرة واحدة، وبنعلّم إنه اتسلّم عشان player.js مايكررهاش. */
  /* نفس هيدرز البانل: البانل بيرفض الطلب من غير Range/UA (٤٠٦) — ومسار MKV
     كان بيسلّم العنوان لوحده، فالحلقة كانت بترجع ٤٠٦ */
  function mkvHeaders(u) {
    var h = { 'Accept': 'video/*,*/*;q=0.8', 'Accept-Encoding': 'identity', 'Range': 'bytes=0-',
      'User-Agent': 'VLC/3.0.18 LibVLC/3.0.18' };
    try { var m = /^(https?:\/\/[^\/]+)/i.exec(String(u || '')); if (m) h.Referer = m[1] + '/'; } catch (e) {}
    return h;
  }

  if (g.AndroidPlayer && typeof g.AndroidPlayer.open === 'function') {
    /* العلَم بيتحط قبل نداء open مش بعده: النداء بيفتح المشغل الجوهري، ولو
       player.js وصل لنفس نقطة التسليم في نفس اللحظة كان بيفتح المشغل مرتين
       لنفس الحلقة (سباق). ولو النداء رمى بنرجّعه صفر عشان المسار التاني يشتغل. */
    g.__mkvHanded = 1;
    try {
      var _ret = g.AndroidPlayer.open(JSON.stringify({
        url: src, title: title, startMs: Math.round(startSec * 1000), poster: poster,
        headers: mkvHeaders(src)
      }));
      /* النداء بيرجع رد: false أو 0 أو '0' أو 'false' معناها إن المشغل رفض
         الطلب — ولو حسبناها تسليم، الحلقة تفضل سودة من غير أي كارت.
         undefined/null معناها إن الجسر مابيرجعش قيمة (نجاح زي ما كان). */
      var _no = (_ret === false || _ret === 0 || _ret === '0' || _ret === 'false');
      if (_no) {
        g.__mkvHanded = 0;
        try { g.__mkvRefused = String(_ret); } catch (e3) {}
        /* VLC رفض الملف: قبل أي كارت أو رجوع للويب (والويب مش بيفك MKV أصلاً)
           بنجرّب ExoPlayer — هو اللي بيفك mkv فعلًا */
        try {
          var _r2 = null;
          if (g.AYNative && typeof g.AYNative.playLocalOptions === 'function') {
            _r2 = g.AYNative.playLocalOptions(String(src), String(title),
              JSON.stringify({ pos: Math.round(startSec * 1000), mime: 'video/x-matroska', headers: mkvHeaders(src) }));
          } else if (g.AYNative && typeof g.AYNative.playLocal === 'function') {
            _r2 = g.AYNative.playLocal(String(src), String(title), String(Math.round(startSec * 1000)));
          }
          if (_r2 !== null && String(_r2) === '1') { posWrite(id, startSec, 0); return; }
          try { g.__exoRefused = String(_r2); } catch (e6) {}
        } catch (e5) { try { g.__exoRefused = 'throw'; } catch (e7) {} }
        /* مفيش return: نكمل للكارت الصادق اللي بيقول للمستخدم إن المشغل رفض */
      } else {
        posWrite(id, startSec, 0);
        return;
      }
    } catch (e) {
      g.__mkvHanded = 0;   /* الجسر رمى: نكمل للكارت الصادق */
      try { g.__mkvRefused = 'throw'; } catch (e4) {}
    }
  }

  function css() {
    if (document.getElementById('mkv-css')) return;
    var st = document.createElement('style');
    st.id = 'mkv-css';
    st.textContent =
      'body.mkv-only .pl-err,body.mkv-only .pl-sheet,body.mkv-only .pl-final{display:none !important}' +
      '#mkv-card{position:fixed;inset:0;z-index:2147482000;display:grid;place-items:center;padding:20px;' +
      'background:radial-gradient(120% 90% at 50% 0%,#0B1B2B 0%,#050B14 70%);direction:rtl;' +
      'font:600 15px/1.6 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;color:#EAF3F8}' +
      '#mkv-card .mkv-in{width:min(420px,94vw);background:#0B1626;border:1px solid #24405B;border-radius:18px;' +
      'padding:20px 18px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.5)}' +
      '#mkv-card .mkv-poster{width:100%;max-height:180px;object-fit:cover;border-radius:12px;margin-bottom:14px;' +
      'background:#081426;display:block}' +
      '#mkv-card .mkv-t{font-size:17px;font-weight:800;margin:0 0 6px}' +
      '#mkv-card .mkv-s{font-size:13px;font-weight:600;color:#A8BDD4;margin:0 0 4px}' +
      '#mkv-card .mkv-n{font-size:12px;font-weight:600;color:#7C93AB;margin:10px 0 0}' +
      '#mkv-card .mkv-btn{display:block;width:100%;min-height:46px;margin-top:14px;border-radius:12px;' +
      'border:0;background:#16C7D9;color:#04221c;font:800 15px/1 inherit;text-decoration:none;' +
      'padding:15px 12px;box-sizing:border-box}' +
      '#mkv-card .mkv-back{display:block;width:100%;min-height:44px;margin-top:8px;border-radius:12px;' +
      'border:1px solid #34597B;background:transparent;color:#D2E3F6;font:700 14px/1 inherit}';
    document.head.appendChild(st);
  }

  function showCard() {
    css();
    document.body.classList.add('mkv-only');
    if (document.getElementById('mkv-card')) return;
    var el = document.createElement('div');
    el.id = 'mkv-card';
    el.innerHTML = '<div class="mkv-in">' +
      (poster ? '<img class="mkv-poster" alt="" src="' + esc(poster) + '">' : '') +
      '<p class="mkv-t">' + esc(title) + '</p>' +
      '<p class="mkv-s">الحلقة دي بصيغة MKV</p>' +
      '<p class="mkv-s">المتصفح مايشغّلش MKV — بتتفرج عليها في تطبيق Yasin player على أندرويد</p>' +
      (startSec > 1 ? '<p class="mkv-n">هتفتح من الدقيقة ' + ar(Math.floor(startSec / 60)) + ' و' + ar(Math.round(startSec % 60)) + ' ثانية</p>' : '') +
      '<a class="mkv-btn" href="' + esc(src) + '" download>نزّل الحلقة</a>' +
      '<button class="mkv-back" type="button">رجوع</button></div>';
    el.querySelector('.mkv-back').addEventListener('click', function () {
      if (history.length > 1) history.back(); else location.href = 'home.html';
    });
    document.body.appendChild(el);
    document.title = 'Yasin player — ' + title;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showCard);
  else showCard();
})(window);
