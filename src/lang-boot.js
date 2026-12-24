/* صفحات مالهاش الشِل (activate.html وremote.html) كانت بتفتح عربي دايمًا
   حتى لو المستخدم مختار إنجليزي: الصفحة نفسها lang="ar" dir="rtl" ومفيش
   حد بيقرا الإعداد. الملف ده بيقرا نفس الإعداد، ويقلب الاتجاه، ويترجم نصوص
   الصفحة. في العربي بيخرج من أول سطر — مفيش أي تغيير. */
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
  try {
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
    document.documentElement.classList.add('is-en');
  } catch (e) {}

  var TITLES = {
    'Yasin Player — تفعيل النسخة': 'Yasin Player — Activation',
    'Yasin Player — الريموت من الموبايل': 'Yasin Player — Phone remote',
    'Yasin Player — ريموت': 'Yasin Player — Remote'
  };

  var EN = {
    /* activate */
    'النسخة التجريبية خلصت': 'The trial has ended',
    'اكتب كود التفعيل اللي وصلك من أحمد، أو كلّمه على واتساب وهو يبعتهولك. التفعيل بيشتغل من غير نت.':
      'Type the activation code you got from Ahmed, or message him on WhatsApp and he will send it. Activation works without internet.',
    'كود الجهاز': 'Device code',
    'تفعيل': 'Activate',
    'اطلب الكود على واتساب': 'Ask for the code on WhatsApp',
    'تم التفعيل': 'Activated',
    'كود مالك — النسخة مفتوحة على الجهاز ده': 'Owner code — this device is unlocked',
    'النسخة مفعّلة': 'Activated',
    'النسخة مفعّلة على الجهاز ده.': 'Activated on this device.',
    'رجوع للرئيسية': 'Back to home',
    'ساعة الجهاز اتغيرت — رجّع التاريخ الصح وحاول تاني': 'The device clock changed — set the right date and try again',
    'المحتوى اللي عندك مفيش فيه أي تغيير — القفل على التشغيل بس. أي قناة أو فيلم حمّلته قبل كده باقي مكانه.':
      'Nothing you have is lost — only playback is locked. Any channel or film you loaded before stays where it is.',
    'عايز أفعّل Yasin Player — كود الجهاز:': 'I want to activate Yasin Player — device code:',
    'لحد': 'Until',
    /* remote */
    'الريموت من الموبايل': 'Phone remote',
    'الموبايل والتلفاز على نفس الواي فاي. افتح الرابط من الموبايل، اكتب الكود، والموبايل يبقى ريموت.':
      'The phone and the TV are on the same Wi-Fi. Open the link on the phone, type the code, and the phone becomes the remote.',
    'كود التلفاز': 'TV code',
    'حفظ العنوان': 'Save address',
    'تشغيل الريموت': 'Start the remote',
    'إيقاف': 'Stop',
    'رجوع': 'Back',
    'الريموت شغّال': 'Remote running',
    'الريموت واقف': 'Remote stopped',
    'التطبيق مش عارف عنوان التلفاز على الشبكة': "The app doesn't know the TV address on the network",
    'العنوان اللي ظاهر عنوان الجهاز نفسه — الموبايل مش هيوصله.':
      'The address shown is this device itself — the phone will not reach it.',
    'اكتب عنوان التلفاز على الشبكة (زي 192.168.1.20:8080) — العنوان اللي المتصفح بيفتحه على الموبايل مش عنوان التلفاز.':
      "Type the TV's address on the network (like 192.168.1.20:8080) — the address the phone browser opens is not the TV's.",
    'مستني أوامر من الموبايل — آخر زرار:': 'Waiting for commands from the phone — last button:',
    'مشكلة في الشبكة:': 'Network problem:',
    'لسه': 'not yet',
    'التلفاز رفض': 'The TV refused',
    'الشبكة': 'Network',
    'خطأ': 'Error',
    'رد مرفوض': 'Rejected reply',
    /* remote-ctl (ريموت الموبايل الكامل) */
    'Yasin Player — ريموت': 'Yasin Player — Remote',
    'ريموت Yasin Player': 'Yasin Player remote',
    'اكتب كود التلفاز': 'Type the TV code',
    'الكود ٩ حروف': 'The code is 9 letters',
    'توصيل': 'Connect',
    'التلفاز والموبايل لازم يبقوا على نفس الواي فاي. أول ما الكود يتوصل، كل زرار هنا بيتنفّذ على شاشة التلفاز.':
      'The TV and the phone must be on the same Wi-Fi. Once the code connects, every button here runs on the TV screen.',
    'اكتب الكود الأول': 'Type the code first',
    'بيجرّب…': 'Trying…',
    'متوصل ·': 'Connected ·',
    'مش متوصل:': 'Not connected:',
    'الزرار مابوصلش (': "The button didn't arrive (",
    'فوق': 'Up',
    'تحت': 'Down',
    'شمال': 'Left',
    'يمين': 'Right',
    'اختيار': 'Select',
    'رجوع': 'Back',
    'الرئيسية': 'Home',
    'قائمة': 'Menu',
    'صوت +': 'Volume +',
    'صوت −': 'Volume −',
    'صامت': 'Mute',
    'تشغيل/إيقاف': 'Play/Pause',
    'اتبعت ·': 'Sent ·'
  };

  function tr(s) {
    var k = String(s || '').replace(/\s+/g, ' ').trim();
    if (!k) return '';
    if (EN[k]) return EN[k];
    var m = /^عايز أفعّل Yasin Player — كود الجهاز:/.exec(k);
    if (m) return 'I want to activate Yasin Player — device code:';
    /* نصوص مركّبة: الجزء الثابت بيتترجم والكود/الرسالة بتفضل زي ما هي */
    m = /^متوصل ·\s*(.*)$/.exec(k);
    if (m) return 'Connected · ' + m[1];
    m = /^مش متوصل:\s*(.*)$/.exec(k);
    if (m) return 'Not connected: ' + m[1];
    m = /^الزرار مابوصلش \((.*)$/.exec(k);
    if (m) return "The button didn't arrive (" + m[1];
    m = /^اتبعت ·\s*(.*)$/.exec(k);
    if (m) return 'Sent · ' + m[1];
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
    try { if (TITLES[document.title]) document.title = TITLES[document.title]; } catch (e) {}
    busy = 0;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  try {
    new MutationObserver(function () {
      if (busy) return;
      clearTimeout(window.__ayLBT);
      window.__ayLBT = setTimeout(run, 40);
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true });
  } catch (e) {}
  window.AYLangBoot = { run: run, tr: tr };
})();
