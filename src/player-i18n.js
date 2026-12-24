/* المشغّل صفحة لوحدها مش بتحمّل shell.js، فماكانتش بتاخد إعداد اللغة خالص:
   الصفحة تفضل عربي وواجهة إنجليزي. الملف ده بيقرا نفس الإعداد ويترجم نصوص
   المشغّل (الشريط العلوي، كارت الفشل، شيت الخيارات، حالة القناة المتوقفة).
   في الوضع العربي مفيش أي تغيير: الملف بيخرج من أول سطر. */
(function () {
  'use strict';
  var KEY = 'aytv.settings.v1';
  var lang = 'ar';
  try {
    var st = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
    lang = String(st.lang || 'ar') === 'en' ? 'en' : 'ar';
  } catch (e) { lang = 'ar'; }
  if (lang !== 'en') return;

  window.__ayLang = 'en';
  try { document.title = 'Yasin player — Player'; } catch (e) {}
  try {
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
    document.documentElement.classList.add('is-en');
  } catch (e) {}

  var EN = {
    'مشاهدة الصفحة': 'Watch page',
    'ترجمة': 'Subtitles',
    'صوت': 'Audio',
    'جودة': 'Quality',
    'التصغير مش مدعوم في المتصفح ده': 'Picture-in-picture is not supported in this browser',
    'التصغير غير مدعوم على هذا الجهاز': 'Picture-in-picture is not supported on this device',
    'المزيد': 'More',
    'خيارات': 'Options',
    'تدوير': 'Rotate',
    'السابق': 'Previous',
    'التالي': 'Next',
    'العودة': 'Back',
    'رجوع للقنوات': 'Back to channels',
    'متوقف': 'Off air',
    'القناة متوقفة دلوقتي — مفيش بث في الوقت ده.': 'This channel is off air right now.',
    'القناة دي مش راضية تشتغل': "This channel won't play",
    'إعادة المحاولة': 'Try again',
    'جرّب جودة أقل': 'Try a lower quality',
    'تفاصيل': 'Details',
    'إخفاء التفاصيل': 'Hide details',
    'تشغيل داخل التطبيق': 'Play in the app',
    'افتح في مشغل تاني': 'Open in another player',
    'نسخ كود الخطأ': 'Copy error code',
    'إغلاق': 'Close',
    'إيقاف': 'Stop',
    'فتح': 'Unlock',
    'اقفل الشاشة': 'Lock screen',
    'الشاشة مقفولة': 'Screen locked',
    'التشغيل': 'Playback',
    'الترجمة': 'Subtitles',
    'الترجمة تحت': 'Subtitles at the bottom',
    'الترجمة فوق': 'Subtitles at the top',
    'حجم كبير': 'Large size',
    'حجم عادي': 'Normal size',
    'حجم صغير': 'Small size',
    'ترجمة من ملف': 'Subtitles from a file',
    'أعلى جودة': 'Highest quality',
    'أقل جودة': 'Lowest quality',
    'إيقاف الصوت': 'Mute',
    'إيقاف الإرسال': 'Stop casting',
    'فصل': 'Disconnect',
    'دوّر تاني': 'Scan again',
    'الحلقة التالية': 'Next episode',
    'رجوع': 'Back',
    'بنشغّل…': 'Playing…',
    'بنستنى أول فريم من القناة.': 'Waiting for the first frame.',
    'التشغيل وقف': 'Playback stopped',
    'التشغيل وقف، بنحاول نوصل تاني…': 'Playback stopped, retrying…',
    'الترجمة اتحمّلت:': 'Subtitles loaded:',
    'مش قادر أحمّل الترجمة': "Couldn't load the subtitles",
    'مش قادر أجيب الحلقات': "Couldn't get the episodes",
    'بنجيب الحلقات…': 'Getting the episodes…',
    'الحلقات': 'Episodes',
    'موسم': 'Season',
    'مسلسل': 'Series',
    'مفيش أجهزة ظاهرة — اتأكد إنك على نفس الشبكة.': 'No devices showing — check you are on the same network.',
    'بندوّر على الأجهزة…': 'Looking for devices…',
    'بندوّر على شاشات…': 'Looking for screens…',
    'مفيش شاشة ردّت. اتأكد إن التلفزيون شغال وعلى نفس الواي فاي.': 'No screen answered. Check the TV is on and on the same Wi-Fi.',
    'الكاست محتاج نسخة التطبيق على نفس شبكة التلفزيون.': 'Casting needs the app on the same network as the TV.',
    'البث ده فيه مسار صوت واحد.': 'This stream has a single audio track.',
    'القفل بيمنع أي لمسة تفتح حاجة بالغلط. المس الشاشة مرتين أو اضغط «فتح».': 'The lock stops an accidental tap opening something. Double-tap the screen or press Unlock.',
    'مش قادر أنقل': "Couldn't send",
    'اتفصل عن التلفزيون': 'Disconnected from the TV',
    'اتنسخ': 'Copied',
    'اتضافت للمفضلة': 'Added to favourites',
    'اتشالت من المفضلة': 'Removed from favourites',
    'المفضلة': 'Favourites',
    'مؤقت النوم': 'Sleep timer',
    'الانتقال لوقت': 'Jump to time',
    'اكتب الوقت د:ث': 'Type the time m:s',
    'الوقت ده أكبر من مدة الفيديو': 'That time is longer than the video',
    'سرعة التشغيل': 'Playback speed',
    'رجّع ١٠ ثواني': 'Back 10 seconds',
    'قدّم ١٠ ثواني': 'Forward 10 seconds',
    'عادي': 'Normal',
    'مشاهدة': 'Watch',
    'ملف': 'File',
    'جهاز': 'Device',
    'كاست': 'Cast',
    'يتوقف بعد': 'Stops after',
    'هيتوقف بعد': 'Stops in',
    'إنجليزي': 'English'
  };

  function tr(s) {
    var k = String(s || '').replace(/\s+/g, ' ').trim();
    if (!k) return '';
    if (EN[k]) return EN[k];
    /* «يتوقف بعد ٣٠ دقيقة» وأمثالها: بنترجم الجزء الثابت */
    var m = /^(يتوقف بعد|هيتوقف بعد)\s*(.+)$/.exec(k);
    if (m) return 'Stops after ' + m[2].replace(/دقيقة/g, 'min').replace(/ثانية/g, 'sec');
    return '';
  }

  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, VIDEO: 1, AUDIO: 1, CANVAS: 1, SVG: 1, INPUT: 1 };
  function walk(node) {
    var i, c;
    for (i = 0; i < node.childNodes.length; i++) {
      c = node.childNodes[i];
      if (c.nodeType === 3) {
        var t = tr(c.nodeValue);
        if (t) c.nodeValue = t;
      } else if (c.nodeType === 1) {
        if (SKIP[c.tagName]) continue;
        if (c.getAttribute && c.getAttribute('data-no-i18n') !== null) continue;
        var al = c.getAttribute && (c.getAttribute('aria-label') || c.getAttribute('placeholder') || c.getAttribute('title'));
        if (al) {
          var at = tr(al);
          if (at) {
            if (c.hasAttribute('aria-label')) c.setAttribute('aria-label', at);
            if (c.hasAttribute('placeholder')) c.setAttribute('placeholder', at);
            if (c.hasAttribute('title')) c.setAttribute('title', at);
          }
        }
        walk(c);
      }
    }
  }

  var busy = 0;
  function run() {
    if (busy) return;
    busy = 1;
    try { if (document.body) walk(document.body); } catch (e) {}
    busy = 0;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  /* المشغّل بيبني الكروت والشيت بعد التحميل، فبنعيد الترجمة بعد أي تغيير */
  try {
    new MutationObserver(function () {
      if (busy) return;
      clearTimeout(window.__ayPIT);
      window.__ayPIT = setTimeout(run, 40);
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true });
  } catch (e) {}
  window.AYPlayerI18n = { run: run, tr: tr };
})();
