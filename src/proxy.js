/* وسيط البيانات (Cloudflare Worker) — للطلبات اللي المتصفح بيمنعها.
   القاعدة: الصفحة https والمزوّد http → المتصفح بيمنع الطلب (mixed content)
   أو السيرفر مش بيبعت CORS. في الحالتين الطلب بيخرج من الوسيط بدل الجهاز.
   الفيديو مابيمرّش من هنا — بيفضل مباشر.
   الإعداد بييجي من ملف proxycfg.js اللي بيتولد وقت البناء (worker + token)،
   ومفيش أي طباعة للتوكن في أي مكان. */
(function (g) {
  'use strict';
  var CFG = g.AY_PROXY_CFG || null;
  function off() {
    try {
      var s = JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}');
      return s.proxyOn === false;
    } catch (e) { return false; }
  }
  function on() {
    return !!(CFG && CFG.worker) && !off() && location.protocol === 'https:';
  }
  function need(u) {
    var s = String(u || '');
    return on() && /^http:\/\//i.test(s);
  }
  function build(kind, u) {
    return String(CFG.worker).replace(/\/+$/, '') + '/' + kind +
      '?k=' + encodeURIComponent(CFG.token || '') + '&u=' + encodeURIComponent(u);
  }
  /* وضع «مباشر»: طلب واحد بيخرج من غير وسيط. بيتفعّل لحظة واحدة من data.js
     لما الوسيط يفشل، عشان نجرّب نفس الطلب من جهاز المستخدم قبل ما نقول إن
     السيرفر رفض. مابيتفعّلش غير بالكود ده، مش من الشاشة. */
  var raw = false;
  g.AYProxy = {
    on: on,
    need: need,
    rawMode: function (v) { raw = !!v; },
    /* player_api وطلبات البيانات */
    data: function (u) { return (!raw && need(u)) ? build('pxy', u) : u; },
    /* البوسترات والصور */
    img: function (u) { return (!raw && need(u)) ? build('img', u) : u; },
    /* لو الطلب فشل ومعندناش وسيط مفعّل، بنقول للنداء إنه ممكن يجرّب عبره */
    can: function () { return !!(CFG && CFG.worker) && !off(); }
  };

  /* التقاط مركزي: أي طلب http من صفحة https بيخرج من الوسيط، مهما كان
     المسار اللي بناه (player_api، الفحص، الصور) — من غير ما نلمس الدوال
     المتجمّدة. لو الوسيط مطفي أو الصفحة http، كل حاجة زي ما هي. */
  function boot() {
    try {
      var of = window.fetch;
      if (of && !of.__ayPx) {
        var nf = function (u, o) {
          try {
            if (typeof u === 'string') u = g.AYProxy.data(u);
            else if (u && u.url) { var nu = g.AYProxy.data(u.url); if (nu !== u.url) u = new Request(nu, u); }
          } catch (e) {}
          return of.call(this, u, o);
        };
        nf.__ayPx = 1; window.fetch = nf;
      }
    } catch (e1) {}
    try {
      var X = window.XMLHttpRequest;
      if (X && X.prototype && !X.prototype.__ayPx) {
        var xo = X.prototype.open;
        X.prototype.open = function (m, u) {
          var a = Array.prototype.slice.call(arguments);
          try { a[1] = g.AYProxy.data(u); } catch (e) {}
          return xo.apply(this, a);
        };
        X.prototype.__ayPx = 1;
      }
    } catch (e2) {}
    /* الصور: src مباشر على عنصر <img> مش بيعدّي على fetch */
    try {
      var fixImg = function (im) {
        try {
          var s2 = im.getAttribute('src') || '';
          if (/^http:\/\//i.test(s2) && need(s2)) {
            im.setAttribute('src', build('img', s2));
            im.setAttribute('referrerpolicy', 'no-referrer');
          }
        } catch (e) {}
      };
      var mo = new MutationObserver(function (ms) {
        for (var i = 0; i < ms.length; i++) {
          var t = ms[i].target;
          if (t && t.tagName === 'IMG') fixImg(t);
          if (ms[i].addedNodes) {
            for (var j = 0; j < ms[i].addedNodes.length; j++) {
              var n = ms[i].addedNodes[j];
              if (n.tagName === 'IMG') fixImg(n);
              else if (n.querySelectorAll) {
                var ls = n.querySelectorAll('img[src^="http://"]');
                for (var k = 0; k < ls.length; k++) fixImg(ls[k]);
              }
            }
          }
        }
      });
      mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
    } catch (e3) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, false); else boot();
})(window);
