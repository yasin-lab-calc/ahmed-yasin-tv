/* شعارات القنوات من مكتبة iptv-org (Unlicense — ملك عام).
   البانل كتير بيبعت قناة من غير شعار، والمكتبة عندها شعارات لأكتر من ٣٠ ألف
   قناة. الفهرس (data/logos.json) بيتحمل مرة واحدة على الجهاز، والمطابقة
   بتتخزن في localStorage فالشغلة بتشتغل من غير نت بعد أول مرة.
   مفيش أي طلب شبكة لكل قناة: الفهرس كله ملف واحد. */
(function () {
  'use strict';
  var KEY = 'aytv.logo.v1';       /* مطابقات اتخزنت: اسم القناة → رابط */
  var IDX = null, loading = false, ready = [];
  var cache = {};

  try { cache = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { cache = {}; }

  function norm(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/\b(قناة|شبكه|شبكة|channel|tv|hd|fhd|uhd|4k|sd|plus)\b/gi, ' ')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function saveCache() {
    try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) {}
  }

  function load(done) {
    if (IDX) { if (done) done(); return; }
    if (done) ready.push(done);
    if (loading) return;
    loading = true;
    var finish = function () {
      loading = false;
      var fns = ready; ready = [];
      for (var i = 0; i < fns.length; i++) { try { fns[i](); } catch (e) {} }
    };
    try {
      fetch('data/logos.json', { cache: 'force-cache' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { IDX = j || {}; finish(); })
        .catch(function () { IDX = {}; finish(); });
    } catch (e) { IDX = {}; finish(); }
  }

  /* الشعار لقناة: من الكاش، وبعده من الفهرس، وبعده مطابقة ناعمة (أول كلمتين) */
  function lookup(name) {
    var raw = String(name || '').trim();
    if (!raw) return '';
    if (cache[raw]) return cache[raw];
    if (!IDX) { load(); return ''; }
    var k = norm(raw);
    var hit = IDX[k] || '';
    if (!hit) {
      var parts = k.split(' ');
      if (parts.length > 2) hit = IDX[parts.slice(0, 2).join(' ')] || '';
      if (!hit && parts.length > 1) hit = IDX[parts[0]] || '';
    }
    if (hit) { cache[raw] = hit; saveCache(); }
    return hit;
  }

  /* بيدّي شعار لأي قناة من غير شعار — بيتنادى من طبقة البيانات */
  function fill(list) {
    if (!Array.isArray(list)) return list;
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (!it || it.stream_icon || it.cover) continue;
      var u = lookup(it.name);
      if (u) it.stream_icon = u;
    }
    return list;
  }

  window.AYLogos = {
    load: load, lookup: lookup, fill: fill, norm: norm,
    get loaded() { return !!IDX; },
    count: function () { return IDX ? Object.keys(IDX).length : 0; }
  };
  /* تحميل مبكر بعد ما الصفحة تبقى جاهزة: مفيش نت = مفيش شعار، والشاشة عادية */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { load(); }, 1200); });
  else setTimeout(function () { load(); }, 1200);
})();
