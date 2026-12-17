/* شريط التحديث: التطبيق بيقرا version.json اللي بيتولد مع كل نسخة، ولو فيه
   بناء أحدث من اللي شغال بيعرض شريط واضح فيه رقم النسخة وزرار تحميل وزرار تخطي.
   مفيش ادعاء: لو الملف مش موجود أو الرقم مش مفهوم، مفيش شريط. */
(function (g) {
  'use strict';
  var SKIP = 'aytv.upd.skip.v1';
  var BAR = 'aytv-upd-bar';
  var STYLE = 'aytv-upd-style';

  function $(id) { return document.getElementById(id); }
  function num(x) { var n = parseInt(String(x == null ? '' : x).replace(/[^0-9]/g, ''), 10); return isNaN(n) ? 0 : n; }
  function ar(x) { return String(x).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(Number(d)); }); }
  function skip() { try { return num(localStorage.getItem(SKIP)); } catch (e) { return 0; } }
  function setSkip(v) { try { localStorage.setItem(SKIP, String(v)); } catch (e) {} }

  function get(url, cb) {
    try {
      fetch(url, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { cb(j || null); }, function () { cb(null); });
    } catch (e) { cb(null); }
  }

  function css() {
    if ($(STYLE)) return;
    var st = document.createElement('style');
    st.id = STYLE;
    st.textContent =
      /* المساحة الآمنة: على آيفون النوتش/شريط الحالة فوق، فالشريط بيتزح تحتهم.
         constant() للأجهزة القديمة، env() للحديثة، و--s عشان نقدر نقيسها. */
      ':root{--aytv-upd-h:0px}' +
      'body{margin-top:var(--aytv-upd-h)}' +
      '.app{top:var(--aytv-upd-h)}' +
      '#' + BAR + '{--s:env(safe-area-inset-top,0px);position:fixed;top:0;left:0;right:0;z-index:2147483000;display:flex;align-items:center;gap:10px;' +
      'padding-top:calc(10px + constant(safe-area-inset-top));' +
      'padding-top:calc(10px + var(--s));' +
      'padding-right:12px;padding-bottom:10px;padding-left:12px;background:#12202b;color:#eaf3f8;' +
      'border-bottom:1px solid rgba(255,255,255,.14);font:600 14px/1.35 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;' +
      'box-shadow:0 6px 20px rgba(0,0,0,.35);direction:rtl}' +
      /* النص بيلف على سطرين بدل ما يتقص بـ... — الرقم لازم يبان كامل */
      '#' + BAR + ' .u-txt{flex:1;min-width:0;white-space:normal;overflow-wrap:anywhere;line-height:1.3}' +
      '#' + BAR + ' .u-l1,#' + BAR + ' .u-l2{display:block}' +
      '#' + BAR + ' .u-l2{opacity:.86;font-weight:600}' +
      '#' + BAR + ' .u-go{flex:0 0 auto;background:#37c2a6;color:#04221c;text-decoration:none;border:0;border-radius:10px;' +
      'padding:11px 14px;min-height:40px;font:800 14px/1.1 system-ui,sans-serif;cursor:pointer}' +
      '#' + BAR + ' .u-skip{flex:0 0 auto;background:transparent;color:#c6d6e0;border:1px solid rgba(255,255,255,.28);' +
      'border-radius:10px;padding:11px 12px;min-height:40px;font:700 13px/1.1 system-ui,sans-serif;cursor:pointer}' +
      '#' + BAR + ' .u-skip:active,#' + BAR + ' .u-go:active{transform:scale(.98)}';
    document.head.appendChild(st);
  }

  function render(web) {
    if ($(BAR)) return;
    css();
    var ver = String(web.version || '');
    var b = num(web.build);
    /* سطرين مقصودين: السطر الأول «فيه تحديث · نسخة …» والتاني «بناء …»،
       عشان الرقم مايتقسمش على سطرين */
    var l1 = 'فيه تحديث' + (ver ? ' · نسخة ' + ar(ver) : '');
    var l2 = b ? 'بناء ' + ar(b) : '';
    var href = String(web.download || web.url || '');
    var bar = document.createElement('div');
    bar.id = BAR;
    bar.setAttribute('role', 'status');
    bar.innerHTML = '<span class="u-txt"><span class="u-l1"></span><span class="u-l2"></span></span>' +
      /* نفس التاب: لينك التحميل بياخد المستخدم على النسخة الجديدة، ومفيش
         مانع بوب-أب على الموبايل */
      (href ? '<a class="u-go" rel="noopener">تحميل</a>' : '') +
      '<button class="u-skip" type="button">تخطي</button>';
    bar.querySelector('.u-l1').textContent = l1;
    bar.querySelector('.u-l2').textContent = l2;
    var a = bar.querySelector('.u-go');
    if (a) a.setAttribute('href', href);
    bar.querySelector('.u-skip').addEventListener('click', function () {
      setSkip(b);
      bar.parentNode && bar.parentNode.removeChild(bar);
    });
    document.body.appendChild(bar);
    shift();
    g.addEventListener('resize', shift);
  }

  /* ارتفاع الشريط الحقيقي (بعد المساحة الآمنة) بيتحوّل لمتغير الصفحة بتقراه:
     الإطار الثابت .app بيتزح لتحته، والصفحات العادية بتاخد margin-top */
  function shift() {
    var bar = $(BAR);
    if (!bar) return;
    /* نقيس بعد ما المتصفح يحسب الشكل، عشان المساحة الآمنة تتحسب قبل القياس */
    var run = function () {
      var b = $(BAR);
      if (!b) return;
      var h = Math.round(b.getBoundingClientRect().height);
      document.documentElement.style.setProperty('--aytv-upd-h', h + 'px');
    };
    if (g.requestAnimationFrame) g.requestAnimationFrame(function () { g.requestAnimationFrame(run); });
    else run();
  }

  function check() {
    /* المشغّل بياخد الشاشة كلها ومش بنحط شريط فوق الفيديو */
    if (/player\.html$/i.test(location.pathname)) return;
    if (!document.body) { document.addEventListener('DOMContentLoaded', check); return; }
    get('build.json?t=' + Date.now(), function (loc) {
      if (!loc || !num(loc.build)) return;
      var mine = num(loc.build);
      get('version.json?t=' + Date.now(), function (vj) {
        var web = vj && vj.platforms && vj.platforms.web;
        if (!web) return;
        var theirs = num(web.build);
        if (!theirs || theirs <= mine) return;
        if (skip() === theirs) return;
        render(web);
      });
    });
  }

  g.AYUpdBar = { check: check, shift: shift };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check);
  else check();
})(window);
