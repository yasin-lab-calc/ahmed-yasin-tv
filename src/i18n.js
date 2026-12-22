/* مساعد الترجمة المشترك — ملف مستقل عشان الـAPK ياخده من غير ما نفتح
   تجميد live.js. بيعرض:
     AYI18n.lang()            'ar' أو 'en' من الإعداد المحفوظ
     AYI18n.isEn()            true لو إنجليزي
     AYI18n.pick(ar, en)      النص حسب اللغة، وبيرجع العربي لو الإنجليزي فاضي
     AYI18n.t(map, key)       من قاموس، وبيرجع العربي (أو '') لو المفتاح ناقص
     AYI18n.setTxt(el, v)     بيكتب نص على عنصر بس لو فيه قيمة — مفيش نص فاضي
     AYI18n.tr(map, text)     يترجم نص جاهز من قاموس (بيرجّع '' لو مش موجود)
   القاعدة: العربي هو الأساس، وأي مفتاح ناقص بيسيب نص العنصر زي ما هو. */
(function (g) {
  'use strict';
  var KEY = 'aytv.settings.v1';

  function lang() {
    try {
      var st = JSON.parse(g.localStorage.getItem(KEY) || '{}') || {};
      return String(st.lang || 'ar') === 'en' ? 'en' : 'ar';
    } catch (e) { return 'ar'; }
  }
  function isEn() { return lang() === 'en'; }

  function pick(ar, en) {
    if (isEn()) return (en === undefined || en === null || en === '') ? ar : en;
    return ar;
  }

  function t(map, key) {
    if (!map) return '';
    var v = map[key];
    if (v === undefined || v === null || v === '') return '';
    return v;
  }

  function setTxt(el, v) {
    if (!el || v === undefined || v === null || v === '') return;
    try { el.textContent = v; } catch (e) {}
  }

  function tr(map, text) {
    if (!map) return '';
    var k = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    if (!k) return '';
    var v = map[k];
    return (v === undefined || v === null) ? '' : v;
  }

  g.AYI18n = { lang: lang, isEn: isEn, pick: pick, t: t, setTxt: setTxt, tr: tr };
})(window);
