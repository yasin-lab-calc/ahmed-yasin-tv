/* البحث بالصوت: ضغطة، كلام، ونتيجة.
   الجهاز بيستخدم مُحرّك النظام لو المتصفح بيدعمه (Chrome/WebView بيدعم
   webkitSpeechRecognition على أندرويد)، ولو الشل النيتيف فيه ميكروفون
   (`AYNative.listen`) بنستخدمه، ولو مفيش ولا واحد بنقول للمستخدم بصراحة
   بدل ما الزرار يبان وخلاص. */
(function (g) {
  'use strict';
  var SR = g.SpeechRecognition || g.webkitSpeechRecognition || null;

  function available() {
    if (g.AYNative && typeof g.AYNative.listen === 'function') return 'native';
    if (SR) return 'browser';
    return '';
  }

  function listen(cb, fail) {
    var how = available();
    if (!how) { fail('\u0627\u0644\u062c\u0647\u0627\u0632 \u062f\u0647 \u0645\u0627\u0628\u064a\u062f\u0639\u0645\u0634 \u0627\u0644\u0628\u062d\u062b \u0628\u0627\u0644\u0635\u0648\u062a\u060c \u0627\u0643\u062a\u0628 \u0641\u064a \u0627\u0644\u062e\u0627\u0646\u0629'); return null; }
    if (how === 'native') {
      try {
        g.AYNative.listen(function (text) { if (text) cb(String(text)); else fail('\u0645\u0627\u0633\u0645\u0639\u062a\u0634 \u062d\u0627\u062c\u0629\u060c \u062c\u0631\u0651\u0628 \u062a\u0627\u0646\u064a'); });
        return { stop: function () {} };
      } catch (e) { fail('\u0627\u0644\u0645\u0627\u064a\u0643 \u0645\u0634 \u0645\u062a\u0627\u062d'); return null; }
    }
    var r = new SR();
    r.lang = 'ar-EG';
    r.interimResults = false;
    r.maxAlternatives = 3;
    r.onresult = function (ev) {
      var txt = '';
      try { txt = String(ev.results[0][0].transcript || '').trim(); } catch (e) { txt = ''; }
      if (txt) cb(txt); else fail('\u0645\u0627\u0633\u0645\u0639\u062a\u0634 \u062d\u0627\u062c\u0629\u060c \u062c\u0631\u0651\u0628 \u062a\u0627\u0646\u064a');
    };
    r.onerror = function (ev) {
      var e = String((ev && ev.error) || '');
      if (e === 'not-allowed' || e === 'service-not-allowed') fail('\u0645\u062d\u062a\u0627\u062c \u0625\u0630\u0646 \u0627\u0644\u0645\u0627\u064a\u0643 \u0645\u0646 \u0625\u0639\u062f\u0627\u062f\u0627\u062a \u0627\u0644\u062c\u0647\u0627\u0632');
      else if (e === 'no-speech') fail('\u0645\u0627\u0633\u0645\u0639\u062a\u0634 \u062d\u0627\u062c\u0629\u060c \u062c\u0631\u0651\u0628 \u062a\u0627\u0646\u064a');
      else fail('\u0627\u0644\u0628\u062d\u062b \u0628\u0627\u0644\u0635\u0648\u062a \u0645\u0634 \u0645\u062a\u0627\u062d \u062f\u0644\u0648\u0642\u062a\u060c \u0627\u0643\u062a\u0628 \u0641\u064a \u0627\u0644\u062e\u0627\u0646\u0629');
    };
    try { r.start(); } catch (e) { fail('\u0627\u0644\u0628\u062d\u062b \u0628\u0627\u0644\u0635\u0648\u062a \u0645\u0634 \u0645\u062a\u0627\u062d \u062f\u0644\u0648\u0642\u062a'); return null; }
    return r;
  }

  g.AYVoice = { available: available, listen: listen };
})(window);
