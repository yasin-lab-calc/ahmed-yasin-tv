/* Shared chrome: the menu button, the dock, the drawer on wide screens,
   the menu sheet on phones, the subscription card, and route navigation.
   Every screen calls AYShell.init('home' | 'live' | ...) and gets the same
   shell as the others, so a change lands everywhere at once. */
(function (g) {
  'use strict';

  var ROUTES = {
    home: 'home.html', live: 'live.html', films: 'films.html', series: 'series.html',
    guide: 'guide.html', fav: 'favs.html', search: 'search.html', radio: 'radio.html', settings: 'settings.html',
    account: 'account.html',
    multi: 'multi.html',
    people: 'people.html', pair: 'pair/index.html', install: 'about.html',
    'st-catalog': 'st-catalog.html',
    player: 'player.html'
  };

  /* one list: the drawer, the sheet and the dock all read from it */
  var ITEMS = [
    { key: 'home',     label: 'الرئيسية', en: 'Home',        dock: 'show', icon: '<path d="M4 10.5 12 4l8 6.5V20H4z"/>' },
    { key: 'live',     label: 'مباشر', en: 'Live', enDock: 'Live TV',           dockLabel: 'البث المباشر', dock: 'more', icon: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="m8 3 4 3 4-3"/>' },
    { key: 'films',    label: 'أفلام', en: 'Movies', enDock: 'Movies',           dockLabel: 'الأفلام', dock: 'more', icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 12h18"/>' },
    { key: 'series',   label: 'مسلسلات', en: 'Series', enDock: 'Series',         dockLabel: 'المسلسلات', dock: null,   icon: '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="M18 8v8M21 10v4"/>' },
    { key: 'guide',    label: 'الجدول', en: 'Guide',          dock: 'show', icon: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M9 10v9"/>' },
    { key: 'fav',      label: 'المفضلة', en: 'Favourites',         dock: 'show', icon: '<path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9z"/>' },
    { key: 'account',  label: 'الملف الشخصي', en: 'Account', enDock: 'Account', dockLabel: 'حسابي', dock: 'show', icon: '<circle cx="12" cy="8" r="3.4"/><path d="M5 20a7 7 0 0 1 14 0"/>' },
    { key: 'radio',    label: 'الراديو', en: 'Radio',         dock: 'more', icon: '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="m7 9 9-4"/><circle cx="8" cy="14.5" r="2.2"/>' },
    { key: 'quran',    label: 'القرآن', en: 'Quran',          dock: null,   icon: '<path d="M5 5h6a2 2 0 0 1 2 2v12H5zM19 5h-4a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h4z"/>' },
    { key: 'worship',  label: 'العبادات', en: 'Worship', enDock: 'Quran & Worship',        dockLabel: 'القرآن والعبادات', dock: 'more', icon: '<path d="M12 3v18M8 21h8M9 10a3 3 0 0 1 6 0v11"/>' },
    { key: 'search',   label: 'البحث',           dock: null,   icon: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>' },
    { key: 'settings', label: 'الإعدادات',       dock: 'more', icon: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.4-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.4l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4z"/>' }
  ];

  var DOCK_ICON = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"';
  var MENU_ICON = 'viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"';

  /* One rule for every image in the app: if it fails to load it disappears and
     whatever sits behind it (a letter, a gradient) is what he sees. A broken
     image icon is never the answer. */
  function imgFailed(t) {
    if (!t || t.tagName !== 'IMG') return;
    t.style.display = 'none';
    t.setAttribute('data-img-off', '1');
    if (t.parentNode && t.parentNode.classList) t.parentNode.classList.add('img-off');
  }
  document.addEventListener('error', function (e) { imgFailed(e.target); }, true);
  /* a poster address that answers 200 with something that is not an image
     decodes to nothing: no width, so it is treated as a failure too */
  document.addEventListener('load', function (e) {
    var t = e.target;
    if (t && t.tagName === 'IMG' && !t.naturalWidth) imgFailed(t);
  }, true);

  /* the settings the shell itself has to honour */
  var STKEY = 'aytv.settings.v1';

  /* ---------- الإعدادات اللي بتشكّل كل الشاشات ----------
     اللغة والأعمدة وتحديث القوايم بتتطبق على كل صفحة عند الفتح، مش على صفحة
     الإعدادات بس: الإعداد اللي بيتحفظ ومايتطبقش على الشاشة التانية زرار بيكدب. */
  function stGet(k, d) {
    try { var o = JSON.parse(localStorage.getItem(STKEY) || '{}') || {}; return (k in o) ? o[k] : d; } catch (e) { return d; }
  }
  /* عناوين التابات: الصفحة بتحمل عنوانها العربي في <title>، ففي وضع EN
     بيتبدّل لعنوان إنجليزي. العنوان العربي بيتحفظ في data-title-ar عشان
     الرجوع للعربي يرجّعه زي ما كان. */
  var TITLES = {
    'الرئيسية': 'Home', 'مباشر': 'Live', 'الأفلام': 'Films', 'أفلام ومسلسلات': 'Films and series',
    'المسلسلات': 'Series', 'الجدول': 'Guide', 'الدليل': 'Guide', 'المفضلة': 'Favourites',
    'بحث': 'Search', 'عرض الكل': 'Show all', 'متعدد الشاشات': 'Multi-screen',
    'قوائم التشغيل': 'Playlists', 'حسابي': 'My account', 'الإعدادات': 'Settings',
    'إعدادات': 'Settings', 'عام': 'General', 'التشغيل': 'Playback', 'العرض': 'Display',
    'المظهر': 'Appearance', 'الصوت': 'Sound', 'الترجمة': 'Subtitles', 'الريموت': 'Remote',
    'ريميت': 'Remote', 'ريموت': 'Remote', 'الريموت من الموبايل': 'Phone remote',
    'جهاز التحكم': 'Remote control', 'الشبكة': 'Network', 'النسخ الاحتياطي': 'Backup',
    'متقدم': 'Advanced', 'الرقابة الأبوية': 'Parental control', 'الأشخاص المسموح لهم': 'Allowed people',
    'إدارة القنوات': 'Channel management', 'قفل القنوات': 'Channel lock', 'قفل': 'Lock',
    'تفاصيل العمل': 'Title details', 'تفاصيل المسلسل': 'Series details',
    'عن التطبيق': 'About', 'حول التطبيق': 'About', 'تفعيل النسخة': 'Activation',
    'المشغّل': 'Player', 'الراديو': 'Radio', 'راديو القرآن': 'Quran radio',
    'القرآن الكريم': 'Quran', 'المصحف': 'Mushaf', 'خط المصحف': 'Mushaf font',
    'العبادات': 'Worship', 'مواقيت الصلاة': 'Prayer times', 'الأذان والتلاوة': 'Adhan and recitation',
    'تحميل التلاوات': 'Download recitations', 'إخفاء الأقسام': 'Hide sections'
  };
  function applyTitle() {
    try {
      var el = document.documentElement;
      if (!el.getAttribute('data-title-ar')) el.setAttribute('data-title-ar', document.title);
      var ar = el.getAttribute('data-title-ar') || document.title;
      if (window.__ayLang !== 'en') { document.title = ar; return; }
      var m = /^(.*?)—\s*(.+)$/.exec(ar);
      if (m) {
        var tail = TITLES[String(m[2]).trim()];
        document.title = tail ? (String(m[1]).trim() + ' — ' + tail) : ar;
        return;
      }
      /* «شرح التطبيق والتركيب · Yasin Player» */
      if (ar.indexOf('شرح التطبيق') === 0) { document.title = 'Yasin Player — The app and how to install it'; return; }
      document.title = ar;
    } catch (e) {}
  }

  function applyLang() {
    var l = String(stGet('lang', 'ar')) === 'en' ? 'en' : 'ar';
    try { document.documentElement.lang = l; document.documentElement.dir = l === 'en' ? 'ltr' : 'rtl'; } catch (e) {}
    try {
      if (l === 'en') document.body.classList.add('is-en');
      else document.body.classList.remove('is-en');
    } catch (e) {}
    window.__ayLang = l;
    try { applyTitle(); } catch (e) {}
    try { applyText(); } catch (e) {}
    try { watchText(); } catch (e) {}
  }
  /* الترجمة: مصدر واحد للنصوص اللي بتتبني في الشل (الدوك والدراور وعناوين
     الشاشات). النص العربي هو المفتاح — أي نص مش موجود في الجدول بيفضل زي ما هو. */
  var EN_OF = {
    "أحمد ياسين": "Ahmed Yasin",
    "ياسين بلاير": "Yasin Player",
    "الوسيط مردّش. الطلبات بقت تخرج من الوسيط لأن القائمة http والموقع https. جرّب تقفله من «متقدم ← وسيط البيانات»، أو عدّل عنوان القائمة لـhttps، أو كلّم مزوّدك.": "The proxy did not answer. Requests now go through the proxy because the list is http and the site is https. Turn it off in Advanced, fix the list address, or contact your provider.",
    "وسيط البيانات": "Data proxy",
    "لما القائمة http والموقع https — الطلبات تخرج من الوسيط": "When the list is http and the site is https, requests go through the proxy",
    "نزّل VLC": "Get VLC",
    "انسخ اللينك": "Copy link",
    "اتنسخ": "Copied",
    "الملف مش مدعوم على الآيفون": "This file isn't supported on iPhone",
    "المتصفح على الآيفون مش قادر يشغّله — غالبًا الصوت بصيغة مش مدعومة": "Safari on iPhone can't play this — the audio codec is probably unsupported",
    "الملف مش مدعوم على الآيفون — افتحه في VLC أو انسخ اللينك.": "This file isn't supported on iPhone — open it in VLC or copy the link.",
    "الرئيسية": "Home",
    "البث المباشر": "Live TV",
    "الأفلام": "Movies",
    "المسلسلات": "Series",
    "الملف الشخصي": "Account",
    "أحمد": "Ahmed",
    "إضافة": "Add",
    "مباشر": "Live",
    "أفلام": "Movies",
    "مسلسلات": "Series",
    /* بند ١٣٥: صيغ العدد (١ · ٢ · ١١+) اللي بقت تظهر جنب الرقم في كارت الحساب
       وكروت «عن التطبيق» — من غير المفاتيح دي البوابة بتلقطها عربي في الوضع الإنجليزي */
    "قناة": "Channel",
    "قناتان": "2 channels",
    "قنوات": "Channels",
    "فيلم": "Film",
    "فيلمان": "2 films",
    "مسلسل": "Series",
    "مسلسلان": "2 series",
    "الجدول": "Guide",
    "المفضلة": "Favourites",
    "الراديو": "Radio",
    "متعدد الشاشات": "Multi-screen",
    "قائمتي والبحث": "My list and search",
    "الإعدادات": "Settings",
    "مساعدة": "Help",
    "المالك والمطوّر": "Owner and developer",
    "البحث": "Search",
    "إدارة التصنيفات": "Manage categories",
    "قائمة واحدة": "One playlist",
    "قائمتان": "Two playlists",
    "إعادة المحاولة": "Try again",
    "المتصفح منع التشغيل لوحده — دوس تشغيل": "The browser blocked autoplay — tap play",
    "قوائم التشغيل": "Playlists",
    "المستخدم": "User",
    "متصل": "Connected",
    "عند تبديل القائمة يعيد التطبيق التحميل من السيرفر الجديد.": "Switching playlists reloads from the new server.",
    "تعمل الآن": "Playing now",
    "إضافة قائمة": "Add playlist",
    "الآن": "Now",
    "الوقت": "Time",
    "رجوع": "Back",
    "اختار القنوات": "Choose channels",
    "تمام": "Done",
    "→ رجوع للتطبيق": "→ Back to the app",
    "بلاي": "Play",
    "شرح التطبيق وخطوات التركيب على كل جهاز": "The app and how to install it on every device",
    "النسخ المتاحة": "Available builds",
    "بأنهي ملف؟": "Which file?",
    "نظام شاشتي": "My screen's system",
    "سامسونج": "Samsung",
    "أندرويد (تلفزيون)": "Android (TV)",
    "موبايل وتابلت": "Phone and tablet",
    "آيفون": "iPhone",
    "ويندوز": "Windows",
    "شاشات تانية": "Other screens",
    "مشاكل التثبيت": "Install problems",
    "الويب — أي متصفح: كمبيوتر، أندرويد، آيفون": "Web — any browser: desktop, Android, iPhone",
    "أندرويد TV وموبايل أندرويد — APK": "Android TV and Android phone — APK",
    "سامسونج (Tizen) — WGT": "Samsung (Tizen) — WGT",
    "ملاحظة:": "Note:",
    "بص على النوع بتاع جهازك، وخد الملف اللي قصاده.": "Check your device type and take the file next to it.",
    "سامسونج (Tizen)": "Samsung (Tizen)",
    "أندرويد TV / جوجل TV / Fire TV / رسيفر أندرويد": "Android TV / Google TV / Fire TV / Android box",
    "آيفون وآيباد": "iPhone and iPad",
    "من Safari: إضافة إلى الشاشة الرئيسية": "From Safari: Add to Home Screen",
    "موبايل وتابلت أندرويد": "Android phone and tablet",
    "أي حاجة تانية (Roku، أو نظام زي شاشات توشيبا القديمة)": "Anything else (Roku, or older TV systems)",
    "النسخة الويب": "The web version",
    "مش عارف؟": "Not sure?",
    "ملف WGT": "WGT file",
    "الصق رابط المصدر (الزرار اللي تحت بينسخه).": "Paste the source link (the button below copies it).",
    "الطريقة التانية: ملف WGT": "Second way: the WGT file",
    "نزّل ملف WGT من الزرار اللي تحت على الموبايل أو الكمبيوتر.": "Download the WGT file from the button below to your phone or computer.",
    "التطبيق هيظهر في قائمة تطبيقات الشاشة.": "The app appears in the screen's app list.",
    "لو لغة التلفزيون عربي:": "If the TV language is Arabic:",
    "افتح التطبيق واكتب بيانات الاشتراك بتاعتك.": "Open the app and enter your subscription details.",
    "مهم:": "Important:",
    "دوس تثبيت.": "Press Install.",
    "لو عندك التطبيق قبل كده، هيتحدّث فوق القديم من غير ما تمسحه.": "If you already have the app it updates over the old one without uninstalling.",
    "متصفح": "Browser",
    "مفيش حاجة تتنزّل. بتفتح رابط التطبيق في المتصفح وبس.": "Nothing to download. You just open the app link in the browser.",
    "افتح الرابط ده في متصفح سفاري.": "Open this link in Safari.",
    "افتح Yasin Player من قائمة ابدأ، واكتب بيانات الاشتراك بتاعتك.": "Open Yasin Player from the Start menu and enter your subscription details.",
    "تجريبي": "Trial",
    "الطريقة الأولى: من الموبايل (الأسهل)": "First way: from the phone (easiest)",
    "التطبيق مش تبع LG. مجاني ومفتوح المصدر من مجتمع webOSbrew.": "The app is not by LG. It is free and open source from the webOSbrew community.",
    "الطريقة التانية: من الكمبيوتر (لو مش عندك موبايل أندرويد)": "Second way: from the computer (if you have no Android phone)",
    "شاشتك مش سامسونج ولا LG؟ دي الحالتين اللي بتقابلنا:": "Your screen is not Samsung or LG? These are the two cases we see:",
    "أندرويد TV أو جوجل TV أو Fire TV:": "<b>Android TV, Google TV or Fire TV:</b>",
    "Roku أو أي نظام مش أندرويد ومش webOS": "<b>Roku or any system that is not Android and not webOS</b>",
    "مش متأكد من شاشتك؟": "Not sure about your screen?",
    "اتنسخ ✓": "Copied ✓",
    "لا توجد قنوات محفوظة": "No saved channels",
    "لا توجد قنوات في المفضلة بعد": "No favourites yet",
    "دوس على القلب في أي قناة وهيظهر هنا.": "Tap the heart on any channel and it appears here.",
    "افتح القنوات": "Open channels",
    "مش قادر أجيب القائمة من السيرفر.": "Could not get the list from the server.",
    "إعادة المحاولة": "Retry",
    "السيرفر": "Server",
    "باقي": "Rest",
    "ينتهي في": "Ends on",
    "عام": "General",
    "اللغة والحساب والرقابة": "Language, account and parental control",
    "التشغيل": "Playback",
    "الصورة والترجمة والريموت": "Picture, subtitles and remote",
    "الصورة والصوت": "Picture and sound",
    "الأقسام الظاهرة والشكل": "Visible sections and layout",
    "القوايم": "Playlists",
    "القنوات والدليل والكتالوج": "Channels, guide and catalogue",
    "الشبكة والبيانات": "Network and data",
    "الاتصال والنسخ والفحص": "Connection, copy and check",
    "عن التطبيق": "About",
    "الإصدار والمساعدة": "Version and help",
    "أقسام إضافية": "Extra sections",
    "الجدول والمفضلة والراديو والعبادات": "Guide, favourites, radio and worship",
    "حسابي": "My account",
    "الاشتراك والمزوّد والأرقام": "Subscription, provider and numbers",
    "حفظ": "Save",
    "قنوات": "Channels",
    "إعدادات الحساب": "Account settings",
    "إعدادات متقدمة": "Advanced settings",
    "نوع الخط": "Font",
    "أميري": "Amiri",
    "الافتراضي أو أميري": "Default or Amiri",
    "الافتراضي": "Default",
    "الاتصالات النشطة": "Active connections",
    "الحد الأقصى للاتصالات": "Maximum connections",
    "الاتصالات المتاحة": "Available connections",
    "تخصيص الصفحة الرئيسية": "Customise the home screen",
    "ترتيب الصفوف وإخفاء الأقسام": "Reorder rows and hide sections",
    "محتوى Xtream": "Xtream content",
    "اختار اللي يظهر واخفِ الباقي": "Choose what shows and hide the rest",
    "مش قادر أقرا حالة الاشتراك": "Could not read the subscription status",
    "آخر تحديث": "Last update",
    "حساب المزوّد": "Provider account",
    "اسم المستخدم": "Username",
    "حالة الحساب": "Account status",
    "تاريخ الانتهاء": "Expiry date",
    "تاريخ الإنشاء": "Created on",
    "حساب تجريبي": "Trial account",
    "لأ": "No",
    "آخر قناة": "Last channel",
    "افتح": "Open",
    "كل القنوات": "All channels",
    "شبكة": "Grid",
    "صغير": "Small",
    "وسط": "Medium",
    "كبير": "Large",
    "بعد كده": "Later",
    "الكل": "All",
    "مساء الخير": "Good evening",
    "صباح الخير": "Good morning",
    "طاب يومك": "Good afternoon",
    "لا توجد قنوات في المفضلة بعد": "No channels in your favourites yet",
    "لا توجد أعمال في المفضلة بعد": "Nothing in your favourites yet",
    "دوس على القلب في أي قناة وهيظهر هنا.": "Tap the heart on any channel and it will show up here.",
    "دوس على القلب في أي فيلم أو مسلسل وهيظهر هنا.": "Tap the heart on any movie or series and it will show up here.",
    "افتح الأفلام": "Open movies",
    "256 م.ب": "256 MB",
    "512 م.ب": "512 MB",
    "بنجيب المفضلة…": "Loading favourites…",
    "العبادات": "Worship",
    "القرآن والمواقيت والأذكار": "Quran, prayer times and remembrances",
    "الصلاة الجاية": "Next prayer",
    "القرآن الكريم": "The Holy Quran",
    "قراءة وتلاوة": "Read and listen",
    "راديو القرآن": "Quran radio",
    "بث مباشر": "Live stream",
    "بث مباشر لإذاعات قرآنية": "Live Quran radio stations",
    "مواقيت الصلاة": "Prayer times",
    "بموقعك": "At your location",
    "الأذكار": "Remembrances",
    "صباح ومساء وبعد الصلاة": "Morning, evening and after prayer",
    "الأدعية": "Supplications",
    "أدعية مأثورة": "Traditional supplications",
    "القبلة": "Qibla",
    "اتجاه الكعبة": "Direction of the Kaaba",
    "العرض": "Display",
    "خط المصحف": "Quran font",
    "خط المصحف وحجم القراءة": "Quran font and reading size",
    "الصوت": "Sound",
    "الشبكة": "Network",
    "التحميل": "Downloads",
    "التحميل والمساحة": "Downloads and space",
    "الأذان": "Adhan",
    "ش": "N",
    "وجّه الموبايل بالشمال — السهم بيشاور على القبلة": "Point the phone north — the arrow shows the qibla",
    "مفيش إحداثيات — اختار مدينة الأول": "No coordinates — pick a city first",
    "المحطة مش بترد — بننقلك للتالية": "Station is down — moving to the next one",
    "كل المحطات مش بترد دلوقتي — جرّب تاني بعد شوية": "All stations are down right now — try again shortly",
    "دوس مرة كمان عشان الصوت يشتغل": "Tap once more to start the sound",
    "حان الآن موعد أذان": "It is now time for the adhan of",
    "تجربة الأذان": "Adhan preview",
    "الجمعة": "Friday",
    "يشتغل لوحده مع دخول الوقت": "Plays on its own when the time comes",
    "المؤذن": "Muezzin",
    "مستوى صوت الأذان": "Adhan volume",
    "منخفض": "Low",
    "اسمع الأذان": "Listen to the adhan",
    "يشغّل المؤذن المختار للتجربة": "Plays the chosen muezzin as a test",
    "تلاوة بعد الأذان": "Recitation after the adhan",
    "دقيقتين تلاوة": "Two minutes of recitation",
    "بث المحطات لسه مش جاهز: الأسماء معروضة، والتشغيل قيد الإعداد.": "Station streaming is not ready yet: the names are shown and playback is being prepared.",
    "بث مباشر من القاهرة": "Live from Cairo",
    "راديو القرآن — تلاوات": "Quran radio — recitations",
    "تلاوات متتابعة": "Continuous recitations",
    "إذاعة التفسير": "Tafsir radio",
    "تفسير متجدد": "Ongoing tafsir",
    "إذاعة الأدعية": "Supplications radio",
    "أدعية وأذكار": "Supplications and remembrances",
    "التحميل على الواي فاي فقط": "Download on Wi-Fi only",
    "لا يستهلك باقة الهاتف": "Does not use your mobile data",
    "جودة التحميل": "Download quality",
    "منخفضة": "Low",
    "متوسطة": "Medium",
    "عالية": "High",
    "المحمّل من التلاوات": "Downloaded recitations",
    "لا توجد تلاوات محمّلة بعد": "No recitations downloaded yet",
    "الصلاة الجاية والوقت الفاضل": "The next prayer and the preferred time",
    "الجاية": "Next",
    "علّم الآية اللي بتقراها": "Mark the verse you are reading",
    "علاماتي": "My marks",
    "السورة التالية:": "Next surah:",
    "النص من": "Text from",
    "مشروع تنزيل": "Tanzil project",
    "· رخصة CC BY 3.0": "· CC BY 3.0 licence",
    "لا توجد سورة بهذا الاسم أو الرقم.": "No surah with this name or number.",
    "سطوع شاشة المصحف": "Quran screen brightness",
    "خفيف": "Dim",
    "مُحدد": "Selected",
    "الكل": "All",
    "حجم خط المصحف": "Quran font size",
    "نوع الخط": "Font type",
    "عثماني": "Uthmani",
    "نسخ": "Naskh",
    "خلفية المصحف": "Quran background",
    "غامق": "Dark",
    "بني فاتح": "Light brown",
    "أرقام الآيات": "Verse numbers",
    "الرقم في دايرة جوه النص": "The number in a circle inside the text",
    "وضع ليلي للمصحف": "Night mode for the Quran",
    "تحميل التلاوات": "Download recitations",
    "الجودة والواي فاي والمساحة": "Quality, Wi-Fi and space",
    "تحميل التلاوات على الجهاز": "Download recitations to the device",
    "تعمل دون إنترنت بعد التحميل": "Works offline after downloading",
    "جودة الصوت": "Audio quality",
    "موفّر": "Data saver",
    "متوسط": "Medium",
    "التحميل على Wi-Fi بس": "Download on Wi-Fi only",
    "مسح الملفات المحملة": "Clear downloaded files",
    "بيمسح التلاوات المحمّلة بس": "Clears downloaded recitations only",
    "الأذان والتلاوة": "Adhan and recitation",
    "قريب — صوت الأذان محتاج تسجيل مرخّص، ولحد ما يبقى عندنا واحد الإعدادات دي مش شغالة": "Coming soon — the adhan audio needs a licensed recording, and until we have one these settings do not work",
    "صوت الأذان": "Adhan sound",
    "الأذان يشتغل في وقته": "The adhan plays at its time",
    "تنبيه قبل الأذان": "Reminder before the adhan",
    "مقفول": "Locked",
    "الأجهزة والأمان": "Devices & security",
    "حول التشغيل النشطة": "Active playback",
    "أقسام": "Sections",
    "إعدادات الأذان": "Adhan settings",
    "الأذان شغّال": "Adhan is playing",
    "إيقاف": "Stop",
    "أضف للمفضلة": "Add to favorites",
    "شيل من المفضلة": "Remove from favorites",
    "القسم": "Section",
    "بيانات الواجهة": "Interface details",
    "البروتوكول": "Protocol",
    "المنطقة الزمنية": "Timezone",
    "العنوان": "Address",
    "لسه مفيش أرقام مقاسة — افتح الرئيسية مرة وهتتقاس.": "No measured numbers yet — open Home once and they will be counted.",
    "الاتصالات": "Connections",
    "من": "of",
    "القفل مفعّل": "Lock is on",
    "القفل مفتوح": "Lock is off",
    "مفتوح": "Off",
    "صوت التلاوة": "Recitation sound",
    "يعمل داخل التطبيق حتى لو كان الجهاز صامتًا": "Plays inside the app even when the device is muted",
    "اهتزاز مع التنبيه": "Vibrate with the reminder",
    "إخفاء الأقسام": "Hide sections",
    "ما يظهر وما يُخفى من الشريط": "What shows in the bar and what is hidden",
    "شبكة القنوات": "Channel grid",
    "كتالوج الأفلام": "Movie catalogue",
    "كتالوج المسلسلات": "Series catalogue",
    "القنوات المحفوظة": "Saved channels",
    "محطات الراديو": "Radio stations",
    "القرآن والمواقيت": "Quran and prayer times",
    "المفتاح المفتوح: القسم ظاهر في الشريط، والمقفول: القسم مخفي. يمكنك إعادته في أي وقت من هنا.": "Switch on: the section shows in the bar. Switch off: it is hidden. You can bring it back here any time.",
    "السيرفرات المسجّلة والتبديل بينها": "Saved servers and switching between them",
    "قائمتي الأساسية": "My main playlist",
    "شغالة": "Active",
    "قائمة المنزل": "Home playlist",
    "أضف قائمة": "Add a playlist",
    "رابط السيرفر والمستخدم": "Server link and user",
    "تبديل القائمة يعيد تحميل القنوات والأفلام، وتبقى المفضلة كما هي.": "Switching the playlist reloads channels and movies, and favourites stay as they are.",
    "مفيش كود مضبوط. اضبط «قفل بكلمة سر» الأول من الرقابة الأبوية، وبعدها اختار القنوات.": "No code set. Set the passcode lock first from Parental controls, then pick the channels.",
    "مفيش قنوات.": "No channels.",
    "مفيش حاجة مُحددة لسه — اختار من «الكل».": "Nothing selected yet — pick from All.",
    "الثيم والخط والأقسام الظاهرة": "Theme, font and visible sections",
    "حجم الخط": "Font size",
    "صغير أو عادي أو كبير": "Small, normal or large",
    "عدد الأعمدة": "Number of columns",
    "عدد الكروت في الصف — تلقائي يعني حسب عرض الشاشة": "Cards per row — Auto means it follows the screen width",
    "ترتيب الأقسام": "Section order",
    "طلّع ونزّل صفوف الرئيسية": "Move the home rows up and down",
    "افتح الرئيسية مرة واحدة، وبعدها الصفوف هتظهر هنا للترتيب.": "Open Home once and the rows will appear here to reorder.",
    "الأقسام في الشريط": "Sections in the bar",
    "إخفاء قسم من غير ما يتمسح": "Hide a section without deleting it",
    "إخفاء القنوات المتوقفة": "Hide stopped channels",
    "القنوات التي لا تبث تختفي من الشبكة": "Channels that are not broadcasting disappear from the grid",
    "إخفاء البالغين": "Hide adult content",
    "أقسام +18 تختفي من القنوات والأفلام والمسلسلات": "+18 sections disappear from channels, movies and series",
    "إظهار أرقام القنوات": "Show channel numbers",
    "الرقم جنب اسم القناة وفي الجدول": "The number beside the channel name and in the guide",
    "شكل الرقم": "Number style",
    "الأقسام": "Sections",
    "إخفاء وإظهار وترتيب أقسام القنوات": "Hide, show and reorder channel categories",
    "ترتيب القنوات": "Channel order",
    "بالرقم": "By number",
    "بالاسم": "By name",
    "الترجمة وحجمها ومكانها": "Subtitles, size and position",
    "تظهر لما العمل يكون فيه ملف ترجمة من السيرفر": "Shown when the title has a subtitle file from the server",
    "حجم الترجمة": "Subtitle size",
    "مكان الترجمة": "Subtitle position",
    "تحت": "Bottom",
    "فوق": "Top",
    "لغة الترجمة": "Subtitle language",
    "الحسابات والإعدادات والمفضلة بيتنقلوا في ملف واحد": "Accounts, settings and favourites move in one file",
    "تصدير النسخة": "Export the backup",
    "الحسابات والإعدادات والمفضلة ومكان التوقف في ملف": "Accounts, settings, favourites and the resume point in one file",
    "استعادة من ملف": "Restore from a file",
    "بتدمج الأحدث وماترجّعش المشاهدة لورا": "Merges the newest and never moves watching backwards",
    "المزامنة بين الأجهزة": "Sync between devices",
    "محلي": "Local",
    "السيرفر مابيدّيش مكان التوقف، فالنقل بالملف": "The server does not provide the resume point, so it moves by file",
    "ترتيب الأفلام": "Movie order",
    "الاسم": "Name",
    "إظهار التقييم": "Show the rating",
    "نجوم التقييم على الكارت": "Rating stars on the card",
    "متابعة المشاهدة": "Continue watching",
    "أكمل من الموضع الذي توقفت عنده": "Resume from where you stopped",
    "الأفلام المخفية": "Hidden movies",
    "الأفلام التي أزلتها من الشبكة": "Movies you removed from the grid",
    "تحديث الجدول": "Guide refresh",
    "عدد الساعات": "Number of hours",
    "علّم البرنامج الشغال": "Mark the running programme",
    "البرنامج الحالي يظهر بلون مميز في الجدول": "The current programme shows in a distinct colour in the guide",
    "نسخ معلومات النسخة": "Copy version info",
    "الإصدار والبناء — جاهزة للّصق في رسالة": "Version and build — ready to paste into a message",
    "يفتح محادثة على نفس الرقم": "Opens a chat on the same number",
    "يفتح دايلر التليفون": "Opens the phone dialler",
    "حالة النسخة": "Licence status",
    "قفل بكلمة سر": "Passcode lock",
    "اضغط لضبط كود من ٤ أرقام": "Tap to set a 4-digit code",
    "قفل الأطفال": "Kids lock",
    "يخفي الحساب والإعدادات، والخروج بالكود": "Hides account and settings, and unlocks with the code",
    "تغيير كلمة السر": "Change the passcode",
    "قفل القنوات": "Channel lock",
    "قنوات تطلب الكود قبل ما تفتح": "Channels that ask for the code before opening",
    "عادي: الأسهم بين العناصر · تلفاز: الأسهم تتنقل حتى جوه خانة الكتابة · وسائط: أزرار التشغيل توقف وتشغّل الفيديو": "Normal: arrows move between items · TV: arrows also move inside a text field · Media: playback buttons play and pause the video",
    "عادي: الأسهم بين العناصر · تلفاز: تتنقل جوه خانة الكتابة<br>وسائط: أزرار التشغيل توقف وتشغّل الفيديو": "Normal: arrows move between items · TV: arrows move inside a text field<br>Media: playback buttons play and pause the video",
    "المشغّل والجودة والصورة": "Player, quality and picture",
    "شغّل تلقائيًا": "Autoplay",
    "يبدأ التشغيل لوحده عند الفتح": "Starts playing on its own when opened",
    "الجودة": "Quality",
    "أعلى أو أوطى جودة متاحة من السيرفر": "Highest or lowest quality the server offers",
    "تلقائي": "Auto",
    "عالي": "High",
    "توفير": "Data saver",
    "طريقة عرض الصورة": "Picture fit",
    "ملء": "Fill",
    "تمديد": "Stretch",
    "الأصلي": "Original",
    "كمّل من مكانك": "Resume where you stopped",
    "يفتكر مكان التوقف في الأفلام": "Remembers where you stopped in movies",
    "واجهة التشغيل": "Playback interface",
    "طريقة جلب المشغّل للبث": "How the player fetches the stream",
    "مشغّل التلفاز": "TV player",
    "على سامسونج وإل جي: يجرّب مشغّل الشاشة لو المشغّل العادي فشل": "On Samsung and LG: tries the TV player when the normal one fails",
    "مشغّل الشاشة": "TV player",
    "معلومات الجهاز والأداء": "Device and performance",
    "فحص سرعة الاتصال": "Connection speed test",
    "فحص القنوات المباشرة": "Live channels check",
    "تصدير تقرير مشكلة": "Export a problem report",
    "حجم الكاش": "Cache size",
    "أكبر حجم للملفات المؤقتة على الجهاز": "Largest size for temporary files on the device",
    "128 م.ب": "128 MB",
    "1 ج.ب": "1 GB",
    "2 ج.ب": "2 GB",
    "مستوى التسجيل": "Log level",
    "تفصيلي بيسجّل كل خطوة، وده اللي بيتقرا منه التقرير": "Detailed logs every step, and the report is read from it",
    "عادي": "Normal",
    "تفصيلي": "Detailed",
    "تصدير سجل التشخيص": "Export the diagnostics log",
    "ملف واحد فيه السجل والإصدار والجهاز": "One file with the log, version and device",
    "مسح الكاش": "Clear cache",
    "بيمسح الملفات المؤقتة بس": "Clears temporary files only",
    "مسح نقط المشاهدة": "Clear watch positions",
    "بيرجّع «استكمال المشاهدة» فاضي من غير ما يمسح المفضلة": "Empties Continue watching without touching favourites",
    "تسجيل الخروج": "Sign out",
    "تبقى القوائم والمفضلة محفوظة": "Your playlists and favourites stay saved",
    "جهاز التحكم": "Remote control",
    "الريموت والأزرار": "Remote and buttons",
    "الريموت من الموبايل": "Remote from your phone",
    "كود من ٩ حروف — الموبايل يتحكم من نفس الواي فاي": "A 9-letter code — your phone controls it on the same Wi-Fi",
    "اختبار الريموت": "Remote test",
    "اضغط أي زرار وشوف التطبيق شايفه ولا لأ": "Press any button and see whether the app receives it",
    "سلوك الريموت": "Remote behaviour",
    "عادي: الأسهم بين العناصر · تلفاز: الأسهم تتنقل حتى جوه خانة الكتابة · وسائط: أزرار التشغيل": "Normal: arrows move between items · TV: arrows also move inside a text field · Media: playback buttons",
    "تلفاز": "TV",
    "وسائط": "Media",
    "الأسهم": "Arrow keys",
    "بتحرّك التحديد بين الأزرار الظاهرة على الشاشة": "Move the selection between the buttons on screen",
    "بيدوس الزرار اللي عليه التحديد": "Presses the selected button",
    "رجوع / Escape": "Back / Escape",
    "يرجع خطوة لورا": "Goes one step back",
    "جوّه خانة الكتابة": "Inside a text field",
    "الأسهم بتتحرّك جوه النص، مش بين العناصر": "Arrows move inside the text, not between items",
    "أُضيف حديثًا": "Recently added",
    "الفجر": "Dawn",
    "الشروق": "Sunrise",
    "الظهر": "Noon",
    "العصر": "Afternoon",
    "المغرب": "Sunset",
    "العشاء": "Night",
    "بنحمّل…": "Loading…",
    "قنوات مباشرة": "Live channels",
    "عرض": "View",
    "بنحدّث المحتوى": "Refreshing content",
    "متابعة بدون انتظار": "Continue without waiting",
    "ترتيب": "Sort",
    "الأحدث": "Newest",
    "الأبجدي": "A–Z",
    "التقييم": "Rating",
    "النسخة والمالك والتواصل": "Version, owner and contact",
    "تواصل واتساب": "WhatsApp",
    "اتصال": "Call",
    "تحديث التطبيق": "Update the app",
    "سجل الخروج": "Close log",
    "ليه التطبيق بيتقفل على جهازك": "Why the app closes on your device",
    "الأشخاص المسموح لهم": "Allowed people",
    "كل شخص يفتح بشفرة الدخول الخاصة به": "Each person opens with their own access code",
    "المالك": "Owner",
    "حذف": "Delete",
    "سارة": "Sara",
    "أضف شخص": "Add a person",
    "قوائم التشغيل": "Playlists",
    "القوائم واللغة وبداية التشغيل": "Playlists, language and startup",
    "إضافة أو تبديل أو حذف قائمة": "Add, switch or delete a playlist",
    "إعادة تحميل القائمة": "Reload the playlist",
    "تحديث القنوات والأفلام من السيرفر": "Refresh channels and movies from the server",
    "البدء بـ": "Start with",
    "اللغة": "Language",
    "لغة واجهة التطبيق": "App interface language",
    "العربية": "Arabic",
    "إظهار الرئيسية": "Show Home",
    "الشاشة الرئيسية تبان في القائمة": "Home appears in the menu",
    "عناصر «أضيف حديثًا»": "\"Recently added\" items",
    "كل شخص بكود خاص": "Each person with their own code",
    "القوائم وبداية التشغيل": "Playlists and startup",
    "الرقابة الأبوية": "Parental control",
    "القفل وكلمة السر": "Lock and password",
    "الاسم والاشتراك": "Name and subscription",
    "إضافة قائمة وتبديلها": "Add and switch playlists",
    "من يستطيع المشاهدة": "Who can watch",
    "ربط الشاشة والموبايل": "Link screen and phone",
    "الاقتران برمز": "Pair with a code",
    "التركيب على الأجهزة": "Install on devices",
    "الهاتف والتلفاز": "Phone and TV",
    "بث الآن": "On air now",
    "مسافة": "Space",
    "مسح": "Clear",
    "اكتب حرفين على الأقل.": "Type at least two letters.",
    "مفيش دليل برامج لهذه القائمة — ضيف ملف XMLTV من الإضافة.": "No program guide for this playlist — add an XMLTV file from the add screen.",
    "إضافة ملف دليل": "Add a guide file",
    "قائمتك الحالية قنوات بس — ضيف قائمة فيها أفلام.": "Your playlist is channels only — add one with movies.",
    "مفيش نت — القايمة محتاجة اتصال.": "No connection — the list needs internet.",
    "جرّب تاني": "Try again",
    "قائمتك مفيهاش محطات راديو.": "Your playlist has no radio stations.",
    "مفيش دليل برامج": "No program guide",
    "إدارة القنوات": "Manage channels",
    "دوس على القناة تشغّلها هنا": "Tap a channel to play it here",
    "‹ السابق": "‹ Previous",
    "التالي ›": "Next ›",
    "أخبار": "News",
    "رياضة": "Sports",
    "كل الأفلام": "All movies",
    "سنة الإنتاج": "Year",
    "دليل البرامج": "TV guide",
    "يعمل الآن من:": "Playing now from:",
    "بروفايل أطفال": "Kids profile",
    "اقفله بكود عشان العيال مايخرجوش منه": "Lock it with a code so the kids can't leave it",
    "نسخة البناء": "build",
    "قائمة M3U — مفيش تاريخ اشتراك": "M3U playlist — no subscription date",
    "اسم البروفايل": "Profile name",
    "أ": "A",
    "م": "PM",
    "ص": "AM",
    "٠": "0",
    "ابحث في القنوات": "Search channels",
    "ابحث باسم القائمة أو السيرفر": "Search playlists or servers",
    "شكل العرض: شبكة": "Layout: grid",
    "شكل العرض: قائمة": "Layout: list",
    "حجم الأسماء": "Name size",
    "القناة السابقة": "Previous channel",
    "القناة التالية": "Next channel",
    "إيقاف مؤقت": "Pause",
    "تشغيل": "Play",
    "Yasin Player · نسخة البناء": "Yasin Player · build",
    "تعديل": "Edit",
    "إغلاق": "Close",
    "بحث": "Search",
    "القائمة": "Menu",
    "جارٍ قراءة حالة الاشتراك…": "Reading subscription status…",
    "السيرفر مش بيرد دلوقتي. جرّب تاني بعد شوية.": "The server isn't responding right now. Try again in a bit.",

    "الاثنين 21 ديسمبر · 12 رجب 1448 هـ": "Monday 21 December · 12 Rajab 1448 AH",
    "عرض المزيد (892)": "Show more",
    "مفضلة": "Favourites",
    "قناة واحدة": "1 channel",
    "قنوات تقدر تبدأ بيها": "Channels to start with",
    "صف أضيف حديثًا": "“Recently added” row",
    "7 عناصر": "7 items",
    "20 عنصرًا": "20 items",
    "30 عنصرًا": "30 items",
    "تحديث القوايم": "Playlist refresh",
    "كل قد إيه التطبيق يجيب القنوات والأفلام من السيرفر من جديد": "How often the app reloads channels and movies from your server",
    "5 دقايق": "5 minutes",
    "15 دقيقة": "15 minutes",
    "30 دقيقة": "30 minutes",
    "ساعة": "1 hour",
    "يدوي": "Manual",
    "لغة الواجهة": "Interface language",
    "عربي أو إنجليزي": "Arabic or English",
    "عربي": "Arabic",
    "نسخة ٣.٩.١٥ · بناء ١٠٣١ · q170 · بلا إعلانات": "Version 3.9.71 · build 1031 · ad-free",
    "آخر نسخة ٣.٩.١٥ · بناء ١٠٣١": "Latest version 3.9.71 · build 1031",
    "الكود 4821": "Code 4821",
    "الكود 7350": "Code 7350",
    "اسم وكود من ٤ أرقام": "Name and a 4-digit code",
    "٤ شاشات": "4 screens",
    "القناة مش شغالة دلوقتي": "This channel isn’t working right now",
    "اختار ٤ قنوات": "Choose 4 channels",
    "3.9.71 · بناء 1700": "3.9.71 · build 1700",
    "Yasin Player مشغّل بسيط وسريع. إنت بتكتب بيانات اشتراكك بنفسك جوه التطبيق، وهو بس بيعرضلك المحتوى بشكل مرتب. اختار جهازك من تحت وامشي على الخطوات.": "Yasin Player is a simple, fast player. You enter your own subscription details inside the app, and it just shows your content in order. Pick your device below and follow the steps.",
    "النسخة الويب هي الأحدث وبتشتغل على طول من غير تنزيل وبتتحدّث لوحدها. ملفات التثبيت المتاحة تحت، وكل زرار مكتوب جنبه إصدار الملف اللي بينزّله.": "The web version is the newest, runs straight from the browser with no download and updates itself. Install files are below, and each button shows the version of the file it downloads.",
    "ملاحظة: ملفات التثبيت: ويندوز، وأندرويد وسامسونج و LG — وكل ملف مكتوب جنبه إصداره، والنسخة الويب أحدث منها.": "Note: install files: Windows, and Android, Samsung and LG — each file shows its version next to it, and the web version is newer.",
    "٢.٠.٠ ↓": "2.0.0 ↓",
    "ويندوز ٧ / ٨ / ٨.١ — EXE": "Windows 7 / 8 / 8.1 — EXE",
    "٢.٢.٦ ↓": "2.2.6 ↓",
    "ويندوز ١٠ / ١١ — EXE": "Windows 10 / 11 — EXE",
    "LG بنظام webOS (٢٠١٦ وطالع)": "LG webOS",
    "الطريقة الأسهل: Apps٢Samsung (مصدر التطبيق)": "Easiest way: Apps2Samsung",
    "تنزيل Apps٢Samsung": "Download Apps2Samsung",
    "افتح Apps٢Samsung واختار التلفزيون من القايمة.": "Open Apps2Samsung and pick your TV from the list.",
    "إصدار": "Version",
    "نزّل ملف التطبيق من الزرار اللي تحت، والإصدار مكتوب جنبه.": "Download the app file from the button below; the version is written next to it.",
    "ares-install --device tv com.yasinlab.aytv_٢.٠.٠_all.ipk": "ares-install --device tv com.yasinlab.aytv_2.0.0_all.ipk",
    "ابحث باسم القناة": "Search by channel name",
    "تكبير": "Maximize",
    "إغلاق": "Close",
    "شرح التطبيق والتركيب · Yasin Player": "How to install · Yasin Player",
    "Yasin Player مشغّل بسيط وسريع. إنت بتكتب بيانات اشتراكك بنفسك جوه التطبيق، وهو بس بيعرضلك المحتوى بشكل مرتب. اختار جهازك من تحت وامشي على الخطوات.": "Yasin Player is a simple, fast player. You enter your own subscription details inside the app, and it just shows your content in order. Pick your device below and follow the steps.",
    "بيانات الاشتراك بتتحفظ على جهازك بس، ومش بتتبعت لأي حد غير سيرفر الاشتراك بتاعك.": "Your subscription details are saved on your device only, and are not sent anywhere except your own subscription server.",
    "لينك الويب واحد وثابت، وأي تحديث بيوصل عليه لوحده. على الآيفون: افتحه في سفاري ← زرار المشاركة ← «إضافة إلى الشاشة الرئيسية».": "The web link is one fixed address, and every update lands on it automatically. On iPhone: open it in Safari, tap Share, then \"Add to Home Screen\".",
    "ملفات التثبيت المتاحة تحت، وكل ملف مكتوب جنبه إصداره، والنسخة الويب أحدث منها.": "Install files are below, each showing its version, and the web version is newer.",
    "النسخة الويب شغالة على أي جهاز فيه متصفح. ملفات التثبيت المتاحة تحت، وكل ملف مكتوب جنبه إصداره.": "The web version runs on any device with a browser. Install files are below, each showing its version.",
    "ملفات التثبيت: ويندوز، وأندرويد وسامسونج و LG — وكل ملف مكتوب جنبه إصداره، والنسخة الويب أحدث منها.": "Install files: Windows, Android, Samsung and LG. Each file shows its version next to it, and the web version is newer.",
    "النسخة الويب شغالة على أي جهاز فيه متصفح. ملفات التثبيت المتاحة: ويندوز، وأندرويد والتلفزيون، وكل ملف مكتوب جنبه إصداره.": "The web version runs on any device with a browser. Install files: Windows, Android and TV, each showing its version next to it.",
    "جهّز التلفزيون مرة واحدة: Home ← Apps ← دوس ١٢٣٤٥ ← شغّل Developer Mode ← في Host PC IP اكتب IP الموبايل أو الكمبيوتر ← OK، وبعدها افصل الفيشة ٣٠ ثانية.": "Set the TV up once: Home ← Apps ← press 12345 ← turn on Developer Mode ← in Host PC IP type the phone or computer IP ← OK, then unplug the TV for 30 seconds.",
    "على الكمبيوتر (ويندوز أو ماك) والكمبيوتر على نفس الواي فاي: نزّل Node.js ثم نفّذ الأمر ده:": "On the computer (Windows or Mac), on the same Wi-Fi: install Node.js, then run this command:",
    "نزّل ملف الـ IPK من الزرار اللي تحت، وافتح الـ Terminal في المكان اللي نزل فيه الملف، ثم نفّذ:": "Download the IPK file from the button below, open the Terminal in the folder it was saved to, then run:",
    "شغّله من الأمر ده، أو افتح «A.Yasin TV» من قائمة التطبيقات في الشاشة:": "Launch it with this command, or open \"A.Yasin TV\" from the TV app list:",
    "إصدار ٢.٠.٠": "Version 2.0.0",
    "إصدار ٢.٢.٦": "Version 2.2.6",
    "لو في قايمة التطبيقات عندك": "If your app list has",
    "لو مش متأكد: الإعدادات ← «حول» أو «معلومات التلفاز» ← هتلاقي الموديل ونظام التشغيل مكتوبين.": "Not sure? Settings, then \"About\" or \"TV information\": the model and system are written there.",
    "ابعت موديل الشاشة (الاستيكر اللي ورا) وأنا أقولك تنزّل إيه.": "Send me the screen model (the sticker on the back) and I'll tell you what to download.",
    "فيه طريقتين. الأسهل إنك تضيف التطبيق كمصدر في Apps٢Samsung. الطريقة التانية إنك تنزّل ملف WGT وتثبّته بنفسك.": "There are two ways. The easiest is adding the app as a source in Apps2Samsung. The second is downloading the WGT file and installing it yourself.",
    "ملف الـ WGT المتاح دلوقتي مكتوب جنبه إصداره. النسخة الويب أحدث، فلو مش محتاج تثبيت على الشاشة استخدمها.": "The WGT file available now shows its version next to it. The web version is newer, so use it if you don't need the app on the TV.",
    "افتح Apps٢Samsung على الموبايل أو الكمبيوتر (على نفس واي فاي التلفزيون).": "Open Apps2Samsung on your phone or computer, on the same Wi-Fi as the TV.",
    "من تبويب Install اختار «Install a file» واختار ملف الـ WGT، واستنى لحد ما ينجح. سيب التطبيق مفتوح أثناء التثبيت.": "In the Install tab choose \"Install a file\" and pick the WGT file, then wait until it succeeds. Keep the app open while it installs.",
    "تحميل التطبيق لتلفزيون سامسونج (ملف WGT)": "Download the app for Samsung TVs (WGT file)",
    "بعد ما تفتح التطبيق: تقدر تدخل بمسح كود QR من موبايلك بدل ما تكتب بيانات الاشتراك بالريموت.": "Once the app is open you can sign in by scanning a QR code from your phone instead of typing the subscription details with the remote.",
    "أندرويد: تلفزيون أو ريسيفر": "Android: TV or box",
    "الملف ده لأجهزة أندرويد اللي بتتحكم فيها بالريموت: تلفزيون أندرويد أو ريسيفر أو بوكس.": "This file is for Android devices you control with a remote: Android TV, a set-top box, or a TV box.",
    "تحميل التطبيق لأندرويد TV (ملف APK)": "Download the app for Android TV (APK file)",
    "نسخة مخصوصة للموبايل والتابلت. أو استخدم النسخة الويب من المتصفح لو مش عايز تنزّل حاجة.": "A build made for phones and tablets. Or use the web version in the browser if you don't want to download anything.",
    "تحميل التطبيق للموبايل والتابلت (ملف APK)": "Download the app for phone and tablet (APK file)",
    "اختياري: دوس على زرار المشاركة ← «إضافة إلى الشاشة الرئيسية» ← «إضافة».": "Optional: tap Share, then \"Add to Home Screen\", then \"Add\".",
    "ملفين: اختار اللي بيطابق نسخة الويندوز عندك. بيتثبّت كبرنامج عادي، تقدر تثبّته في شريط المهام وتفتحه زي أي تطبيق.": "Two files: pick the one that matches your Windows version. It installs like a normal program, you can pin it to the taskbar and open it like any app.",
    "ويندوز ٧ / ٨ / ٨.١: نزّل الملف الأول. ويندوز ١٠ / ١١: نزّل الملف التاني.": "Windows 7 / 8 / 8.1: download the first file. Windows 10 / 11: download the second file.",
    "افتح الملف اللي نزل واتبع خطوات التثبيت. لو ظهرت شاشة تحذير من ويندوز، اختار «مزيد من المعلومات» ← «تشغيل على أي حال».": "Open the downloaded file and follow the install steps. If Windows shows a warning, choose \"More info\", then \"Run anyway\".",
    "تحميل لويندوز ٧ / ٨ / ٨.١": "Download for Windows 7 / 8 / 8.1",
    "نفس ملف الأندرويد اللي فوق (APK)، وبنفس خطوات التثبيت.": "The same Android file above (APK), with the same install steps.",
    "ابعت موديلها (الاستيكر اللي ورا الشاشة) وأنا أقولك تنزّل إيه.": "Send me its model (the sticker on the back of the screen) and I'll tell you what to download.",
    "المالك والمطوّر والمصمم:": "Owner, developer and designer:",
    "إيه هو التطبيق؟": "What is the app?",
    "النسخ المتاحة دلوقتي": "Versions available now",
    "سجل الإغلاق": "Close log",
    "سجل بوقت كل فتح وقفل للتطبيق — للمساعدة لو بيتقفل لوحده": "A log of every time the app opened and closed, to help if it closes by itself",
    "بيانات القنوات والأفلام من اشتراك Xtream الخاص بك، والتطبيق لا يبيع أي بيانات لأي جهة على الإنترنت.": "Channel and movie data come from your own Xtream subscription, and the app never sells any data to anyone online.",
    "Yasin Player": "Yasin Player",
    "النسخة الويب هي الأحدث ( — ) وبتشتغل على طول من غير تنزيل وبتتحدّث لوحدها. ملفات التثبيت المتاحة: ويندوز ٢.٢.٦، وأندرويد والتلفزيون ٢.٠.٠ — وكل زرار مكتوب جنبه إصداره.": "The web version is the newest and runs right away with no download, updating itself. Install files available: Windows 2.2.6, and Android and TV 2.0.0. Each button shows its version next to it.",
    "ملاحظة: ملفات التثبيت: ويندوز ٢.٢.٦، وأندرويد / سامسونج / LG إصدار ٢.٠.٠ — وكل ملف مكتوب جنبه إصداره، والنسخة الويب أحدث منها.": "Note: install files are Windows 2.2.6, and Android / Samsung / LG version 2.0.0. Each file shows its version next to it, and the web version is newer.",
    "سامسونج (Tizen) WGT": "Samsung (Tizen) WGT",
    "LG بنظام webOS (٢٠١٦ وطالع) IPK": "LG webOS (2016 and later) IPK",
    "أندرويد TV / جوجل TV / Fire TV / رسيفر أندرويد APK": "Android TV / Google TV / Fire TV / Android box APK",
    "آيفون وآيباد من Safari: إضافة إلى الشاشة الرئيسية": "iPhone and iPad from Safari: Add to Home Screen",
    "موبايل وتابلت أندرويد APK": "Android phone and tablet APK",
    "أي حاجة تانية (Roku، أو نظام زي شاشات توشيبا القديمة) النسخة الويب": "Anything else (Roku, or an old Toshiba-style TV) the web version",
    "لو في قايمة التطبيقات عندك Google Play ، أو مكتوب على العلبة أو الشاشة Android TV → يبقى أندرويد.": "If your app list has Google Play, or the box or screen says Android TV, it is Android.",
    "مش عارف؟ ابعت موديل الشاشة (الاستيكر اللي ورا) وأنا أقولك تنزّل إيه.": "Not sure? Send me the screen model (the sticker on the back) and I'll tell you what to download.",
    "ملاحظة: ملف الـ WGT المتاح دلوقتي إصدار ٢.٠.٠. النسخة الويب أحدث، فلو مش محتاج تثبيت على الشاشة استخدمها.": "Note: the WGT file available now is version 2.0.0. The web version is newer, so use it if you don't need the app installed on the TV.",
    "جهّز التلفزيون مرة واحدة: Home ← Apps ← اضغط ١٢٣٤٥ ← شغّل Developer Mode ← في Host PC IP اكتب IP الموبايل أو الكمبيوتر ← OK، وبعدها افصل الفيشة ٣٠ ثانية.": "Set the TV up once: Home, then Apps, press 12345, turn on Developer Mode, type your phone's or computer's IP in Host PC IP, press OK, then unplug the TV for 30 seconds.",
    "من Settings ← Installing ← Your sources اضغط إضافة مصدر.": "In <b>Settings ← Installing ← Your sources</b>, tap Add source.",
    "ارجع لتبويب Install، هتلاقي A.Yasin TV في القايمة. اختاره وثبّته على الشاشة.": "Go back to the Install tab and you'll find A.Yasin TV in the list. Pick it and install it on the TV.",
    "جهّز التلفزيون زي الخطوة الأولى فوق (Developer Mode وIP، وبعدين افصل الفيشة ٣٠ ثانية).": "Set the TV up as in the first step above (Developer Mode and IP, then unplug it for 30 seconds).",
    "لو لغة التلفزيون عربي: ساعات التلفزيون بيحفظ الـ IP معكوس (١٩٢.١٦٨.١.٢ يظهر ٢.١.١٦٨.١٩٢). لو Apps٢Samsung مش لاقي الشاشة، اكتب الـ IP بالشكل اللي التلفزيون بيعرضه. وفي مشاكل التثبيت شوف آخر الصفحة.": "If the TV language is Arabic: the TV sometimes stores the IP reversed (192.168.1.2 shows as 2.1.168.192). If Apps2Samsung can't find the TV, type the IP the way the TV displays it. For install problems see the end of the page.",
    "آخر إصدار: —": "Latest version: —",
    "نزّل تطبيق Downloader من متجر التطبيقات، افتحه، واكتب رابط الـ APK (الزرار اللي تحت بينسخه) في خانة العنوان، واختار Install.": "Download the Downloader app from the app store, open it, paste the APK link (the button below copies it) into the address field, and choose Install.",
    "لو ظهر «التثبيت محظور»: اختار «الإعدادات» ← «السماح من هذا المصدر» ← ارجع وثبّت.": "If it says \"Install blocked\": choose Settings, then Allow from this source, then go back and install.",
    "https://github.com/yasin-lab-calc/ahmed-yasin-tv/releases/download/v٢.٠.٠/A.Yasin-TV-٢.٠.٠.apk": "https://github.com/yasin-lab-calc/ahmed-yasin-tv/releases/download/v2.0.0/A.Yasin-TV-2.0.0.apk",
    "مهم: لو هتستخدم مشغّل خارجي، لازم تثبّت تطبيق VLC على الجهاز من متجر التطبيقات.": "Important: if you use an external player, you need the VLC app installed from the app store.",
    "تطبيق Downloader مش موجود على شاشات سامسونج (تيزن)، فاستخدم قسم سامسونج فوق.": "The Downloader app isn't on Samsung (Tizen) TVs, so use the Samsung section above.",
    "افتح الملف، ولو ظهر «التثبيت محظور» اختار «السماح بالتثبيت من هذا المصدر».": "Open the file, and if it says \"Install blocked\" choose Allow installs from this source.",
    "مش عارف نسختك؟ دوس Windows + R، اكتب winver واضغط Enter.": "Not sure which version you have? Press Windows + R, type winver and press Enter.",
    "الملف ده حزمة IPK لشاشات LG بنظام webOS. لسه ماتجرّبش على شاشة LG حقيقية، فاعتبره نسخة تجريبية. التثبيت بيتم من الكمبيوتر عن طريق وضع المطوّر الرسمي من LG (مفيش متجر ولا فلاشة).": "This file is an IPK package for LG webOS TVs. It hasn't been tried on a real LG TV yet, so treat it as a trial build. Install it from a computer through LG's official developer mode (no store, no USB stick).",
    "مهم: LG مش بتسمح بتركيب تطبيق من برّه المتجر غير بوضع المطور (Developer Mode). مفيش طريقة تانية.": "Important: LG doesn't allow installing an app from outside the store except through Developer Mode. There is no other way.",
    "نزّل تطبيق webOS Dev Manager من جوجل بلاي (الزرار تحت)، وخلي الموبايل على نفس الواي فاي بتاع الشاشة.": "Download the webOS Dev Manager app from Google Play (button below), and keep your phone on the same Wi-Fi as the TV.",
    "على الشاشة: LG Content Store ← Developer Mode ← سجّل دخول بحساب LG Developer (مجاني) ← فعّل Dev Mode Status ← شغّل Key Server . هيظهر لك IP و Passphrase.": "On the TV: LG Content Store, then Developer Mode, sign in with an LG Developer account (free), turn on Dev Mode Status, then start Key Server. You'll see an IP and a Passphrase.",
    "في التطبيق: Add Device ← اكتب الـ IP ← اكتب الـ Passphrase ← افتح Apps ← Install ← اختار ملف الـ IPK اللي نزّلته.": "In the app: Add Device, type the IP, type the Passphrase, open Apps, then Install, then pick the IPK file you downloaded.",
    "لو وضع المطوّر قرب يقفل، دوس Extend من التطبيق نفسه.": "If Developer Mode is about to expire, tap Extend in the app itself.",
    "على شاشة LG: افتح متجر LG Content Store، دوّر على Developer Mode ونزّله، وسجّل دخول بحساب موقع LG Developer (مجاني). فعّل Dev Mode Status وفعّل Key Server ، والشاشة هتعمل ريستارت. اكتب الـ IP والـ Passphrase اللي بيظهروا في التطبيق.": "On the LG TV: open LG Content Store, search for Developer Mode and install it, then sign in with an LG Developer account (free). Turn on Dev Mode Status and Key Server; the TV restarts. Type the IP and Passphrase the app shows.",
    "على الكمبيوتر (ويندوز أو ماك) والكمبيوتر على نفس الواي فاي: نزّل Node.js ثم نفّذ الأمر ده: npm install -g @webos-tools/cli": "On a computer (Windows or Mac) on the same Wi-Fi: install Node.js, then run: npm install -g @webos-tools/cli",
    "ضيف الشاشة (غيّر IP_TV لرقم الـ IP اللي في تطبيق Developer Mode): ares-setup-device --add tv --info \"{'host':'IP_TV','port':'٩٩٢٢','username':'prisoner'}\" ثم هات المفتاح، واكتب الـ Passphrase لما يسأل:": "Add the TV (replace IP_TV with the IP shown in the Developer Mode app): ares-setup-device --add tv --info \"{'host':'IP_TV','port':'9922','username':'prisoner'}\" then fetch the key and type the Passphrase when asked:",
    "نزّل ملف الـ IPK من الزرار اللي تحت، وافتح الـ Terminal في المكان اللي نزل فيه الملف، ثم نفّذ: ares-install --device tv com.yasinlab.aytv_٢.٠.٠_all.ipk": "Download the IPK file from the button below, open a terminal where the file was saved, then run: ares-install --device tv com.yasinlab.aytv_2.0.0_all.ipk",
    "شغّله من الأمر ده، أو افتح «A.Yasin TV» من قائمة التطبيقات في الشاشة: ares-launch --device tv com.yasinlab.aytv": "Launch it with this command, or open \"A.Yasin TV\" from the TV's app list: ares-launch --device tv com.yasinlab.aytv",
    "https://github.com/yasin-lab-calc/ahmed-yasin-tv/releases/download/tv-٢.٠.٠/com.yasinlab.aytv_٢.٠.٠_all.ipk": "https://github.com/yasin-lab-calc/ahmed-yasin-tv/releases/download/tv-2.0.0/com.yasinlab.aytv_2.0.0_all.ipk",
    "مهم: وضع المطوّر بيقفل لوحده بعد فترة (الجلسة بتنتهي)، ولما يقفل التطبيق بيتمسح من الشاشة. افتح تطبيق Developer Mode ودوس Extend من وقت للتاني، ولو اتمسح ثبّته تاني بنفس الخطوات.": "Important: Developer Mode expires on its own (the session ends), and when it does the app is removed from the TV. Open the Developer Mode app and tap Extend from time to time; if the app is removed, install it again with the same steps.",
    "التحكم بالريموت (الأسهم وOK ورجوع) متظبط لريموت LG، بس مش مجرّب على شاشة حقيقية.": "Remote control (arrows, OK and back) is set up for the LG remote, but hasn't been tried on a real TV.",
    "مهم: الملف ده لـ webOS من ٢٠١٦ وطالع. الشاشات الأقدم (NetCast أو webOS ١/٢) مش هتاخد الملف، استخدم النسخة الويب.": "Important: this file is for webOS 2016 and later. Older TVs (NetCast or webOS 1/2) won't take it; use the web version.",
    "أندرويد TV أو جوجل TV أو Fire TV: نفس ملف الأندرويد اللي فوق (APK)، وبنفس خطوات التثبيت.": "<b>Android TV, Google TV or Fire TV:</b> the same Android file above (APK), with the same install steps.",
    "Roku أو أي نظام مش أندرويد ومش webOS — زي شاشات توشيبا اللي شغّالة بـ Roku: مفيش ملف بيتثبّت على الشاشة. الحل: افتح النسخة الويب من متصفح الشاشة نفسها، أو هات رسيفر أندرويد بسيط أو كروم كاست وثبّت عليه ملف الـ APK.": "<b>Roku, or any system that isn't Android or webOS, such as Toshiba TVs running Roku</b>: there's no file that installs on the TV. The way round it: open the web version in the TV's own browser, or get a cheap Android box or a Chromecast and install the APK on that.",
    "مش متأكد من شاشتك؟ ابعت موديلها (الاستيكر اللي ورا الشاشة) وأنا أقولك تنزّل إيه.": "Not sure about your TV? Send me its model (the sticker on the back) and I'll tell you what to download.",
    "«Could not read a valid TV DUID» أو «Connection reset by peer» . معناها إن الاتصال بين الجهاز والتلفزيون اتقطع في النص، وغالبًا السبب إن الـ IP اتغيّر.": "\"Could not read a valid TV DUID\" or \"Connection reset by peer\" means the connection between your device and the TV dropped halfway, usually because the IP changed.",
    "شوف IP الموبايل دلوقتي: إعدادات الواي فاي ← دوس على اسم الشبكة ← «عنوان IP» (شكله ١٩٢.١٦٨.١.٧).": "Check the phone's IP now: Wi-Fi settings, tap the network name, then \"IP address\" (it looks like 192.168.1.7).",
    "على التلفزيون: Apps ← ١٢٣٤٥ ← Developer Mode ← اكتب نفس الرقم في Host PC IP ← OK.": "On the TV: Apps, then 12345, then Developer Mode, type the same number in Host PC IP, press OK.",
    "اعمل ريستارت حقيقي للتلفزيون بعد أي تغيير في الرقم: افصل الكهربا ٣٠ ثانية (مش standby).": "Do a real restart of the TV after any change to the number: unplug it for 30 seconds (not standby).",
    "ارجع لـ Apps٢Samsung وجرّب التثبيت تاني. خلّي الموبايل على نفس الواي فاي طول الوقت.": "Go back to Apps2Samsung and try the install again. Keep the phone on the same Wi-Fi the whole time.",
    "ملاحظة: خانة الـ IP في التلفزيون ممكن تتعرض معكوسة، مثلاً ١٩٢.١٦٨.١.٧ تظهر ٧.١.١٦٨.١٩٢، خصوصًا لو لغة التلفزيون عربي.": "Note: the IP field on the TV can show the address reversed, for example 192.168.1.7 appears as 7.1.168.192, especially if the TV language is Arabic.",
    "المالك والمطوّر والمصمم: أحمد ياسين A.Yasin TV": "Owner, developer and designer: Ahmed Yasin · A.Yasin TV",
    "شاشتك تشتغل بأنهي ملف؟": "Which file does your TV need?",
    "إزاي أعرف نظام شاشتي؟": "How do I know my TV's system?",
    "تلفزيون سامسونج (Tizen)": "Samsung TV (Tizen)",
    "انسخ رابط المصدر": "Copy the source link",
    "آخر إصدار:": "Latest version:",
    "انسخ الرابط": "Copy the link",
    "موبايل وتابلت (أندرويد)": "Phone and tablet (Android)",
    "نسخة الويب": "Web version",
    "افتح التطبيق": "Open the app",
    "تحميل لويندوز ١٠ / ١١": "Download for Windows 10 / 11",
    "webOS Dev Manager على جوجل بلاي": "webOS Dev Manager on Google Play",
    "قسم الأندرويد (APK)": "The Android section (APK)",
    "افتح النسخة الويب": "Open the web version",
    "لو حصلت مشكلة في تثبيت سامسونج": "If the Samsung install fails",
    "ياسين": "Yasin",
    "ملف IPK": "IPK file",
    "ملف APK": "APK file",
    "النسخة الويب هي الأحدث (3.9.71) وبتشتغل على طول من غير تنزيل وبتتحدّث لوحدها. ملفات التثبيت المتاحة: ويندوز ٢.٢.٦، وأندرويد والتلفزيون ٢.٠.٠ — وكل زرار مكتوب جنبه إصداره.": "The web version is the newest (3.9.71): it runs without installing and updates itself. Install files: Windows 2.2.6, Android & TV 2.0.0 — each button shows its version.",
    "If the TV language is Arabic: ساعات التلفزيون بيحفظ الـ IP معكوس (١٩٢.١٦٨.١.٢ يظهر ٢.١.١٦٨.١٩٢). لو Apps٢Samsung مش لاقي الشاشة، اكتب الـ IP بالشكل اللي التلفزيون بيعرضه. وفي مشاكل التثبيت شوف آخر الصفحة.": "If the TV language is Arabic, the TV may store the IP reversed (192.168.1.2 shown as 2.168.192.1). If Apps2Samsung can't find the TV, type the IP the way the TV shows it. See the end of the page for install problems.",
    "Important: لو هتستخدم مشغّل خارجي، لازم تثبّت تطبيق VLC على الجهاز من متجر التطبيقات.": "Important: to use an external player, install VLC on the device from its app store.",
    "Important: LG مش بتسمح بتركيب تطبيق من برّه المتجر غير بوضع المطور (Developer Mode). مفيش طريقة تانية.": "Important: LG only allows sideloading in Developer Mode. There is no other way.",
    "ضيف الشاشة (غيّر IP_TV لرقم الـ IP اللي في تطبيق Developer Mode):": "Add the TV (replace IP_TV with the IP shown in the Developer Mode app):",
    "ares-setup-device --add tv --info \"{'host':'IP_TV','port':'٩٩٢٢','username':'prisoner'}\"": "ares-setup-device --add tv --info \"{'host':'IP_TV','port':'9922','username':'prisoner'}\"",
    "ثم هات المفتاح، واكتب الـ Passphrase لما يسأل:": "Then get the key and type the passphrase when asked:",
    "تحميل التطبيق لتلفزيون LG (ملف IPK)": "Download the LG TV app (IPK file)",
    "انسخ رابط الـ IPK": "Copy the IPK link",
    "Important: وضع المطوّر بيقفل لوحده بعد فترة (الجلسة بتنتهي)، ولما يقفل التطبيق بيتمسح من الشاشة. افتح تطبيق Developer Mode ودوس Extend من وقت للتاني، ولو اتمسح ثبّته تاني بنفس الخطوات.": "Important: Developer Mode expires on its own. When it does, the app is removed from the TV. Open the Developer Mode app and tap Extend now and then; if the app is removed, reinstall it with the same steps.",
    "Important: الملف ده لـ webOS من ٢٠١٦ وطالع. الشاشات الأقدم (NetCast أو webOS ١/٢) مش هتاخد الملف، استخدم النسخة الويب.": "Important: this file is for webOS 2016 and later. Older TVs (NetCast or webOS 1/2) can't use it — use the web version.",
    "«Could not read a valid TV DUID» أو «Connection reset by peer». معناها إن الاتصال بين الجهاز والتلفزيون اتقطع في النص، وغالبًا السبب إن الـ IP اتغيّر.": "\"Could not read a valid TV DUID\" or \"Connection reset by peer\" means the connection between your computer and the TV dropped mid-way, usually because the IP changed.",
    "Note: خانة الـ IP في التلفزيون ممكن تتعرض معكوسة، مثلاً ١٩٢.١٦٨.١.٧ تظهر ٧.١.١٦٨.١٩٢، خصوصًا لو لغة التلفزيون عربي.": "Note: the TV's IP field may show the address reversed (192.168.1.7 as 7.168.1.192), especially with an Arabic TV language.",
    "تفاصيل المسلسل": "Series details",
    "العمل ده مش متاح": "This title isn't available",
    "العمل ده مش متاح في قائمتك.": "This title isn't in your playlist.",
    "رجوع للقنوات": "Back to channels",
    "طاقم العمل": "Cast",
    "المزيد": "More",
    "المزيد من هذا النوع": "More like this",
    "إظهار": "Show",
    "الكود": "Code",
    "الكود ••••": "Code ••••",
    "كل شخص يفتح التطبيق بشفرة الدخول الخاصة به، وتبقى المفضلة والقوائم محفوظة على الجهاز.": "Each person opens the app with their own access code; favourites and lists stay saved on this device.",
    "أو": "or",
    /* التوستات: ٦٣ رسالة بتظهر لوحدها على الشاشة، وكانت بتطلع عربي في وضع EN */
    "أنت على آخر نسخة": "You're on the latest build",
    "اتبدلت القائمة": "Playlist switched",
    "اتحفظ الترتيب": "Order saved",
    "اتحفظت علامة على آية": "Bookmark saved",
    "اتخلط": "Shuffled",
    "اتشال": "Removed",
    "اتشال من استكمال المشاهدة": "Removed from Continue watching",
    "اتشال من المفضلة": "Removed from favourites",
    "اتشالت العلامة": "Bookmark removed",
    "اتضاف بكود": "Added with code",
    "اتفصل عن التلفزيون": "Disconnected from the TV",
    "اتلغى مؤقت النوم": "Sleep timer cancelled",
    "اتمسحت نقط المشاهدة": "Watch points cleared",
    "اتوقف التشغيل — مؤقت النوم": "Playback stopped — sleep timer",
    "اضبط كود التطبيق الأول من «قفل بكلمة سر»، وبعدين قفل الأطفال هيشتغل": "Set the app code in «Lock with a code» first, then the kids lock works",
    "اقفل بروفايل الأطفال بكود الأول": "Lock the kids profile with a code first",
    "الأذان مش متاح في النسخة دي": "Adhan isn't available in this build",
    "التقرير اتنسخ": "Report copied",
    "الجهاز ده مابيسمحش بتبديل الصوت": "This device doesn't allow audio switching",
    "الخلط شغال في الشبكات": "Shuffle works on networks",
    "الخلط شغال في الشبكة": "Shuffle works on the network",
    "السرعة": "Speed",
    "السيرفر مابيدّيش غير جودة واحدة": "The server offers one quality only",
    "الشاشة اتقفلت": "Screen locked",
    "المؤذن:": "Muezzin:",
    "المحطة دي مش موجودة في القايمة": "This station isn't in the list",
    "المحطة دي ملهاش رابط بث": "This station has no stream link",
    "الملف مش ملف إعدادات": "That file isn't a settings file",
    "النت مش مساعد، قلّلنا الجودة لوحدنا": "The network struggled, we lowered the quality",
    "النص محدد — اضغط نسخ من لوحة المفاتيح": "Text selected — press copy on the keyboard",
    "بجرب الاتصال...": "Testing the connection...",
    "بروفايل الأطفال شغّال — الخروج محتاج الكود": "Kids profile is on — leaving needs the code",
    "بفحص القنوات...": "Checking the channels...",
    "بنجيب أول قناة…": "Getting the first channel…",
    "بنجيب الحلقات…": "Getting the episodes…",
    "تعدد الشاشات بيشتغل في نسخة التلفاز": "Multi-screen works in the TV build",
    "تعديل القائمة جاي في الخطوة اللي بعدها": "Editing the playlist comes next",
    "مش قادر أتحدّث من السيرفر": "Couldn't update from the server",
    "مش قادر أنسخ": "Couldn't copy",
    "مش قادر أشغّل المحطة دلوقتي": "Couldn't play the station now",
    "تم التبديل إلى": "Switched to",
    "تم التحديث:": "Updated:",
    "اتحفظ": "Saved",
    "اتنسخ": "Copied",
    "اتحدّث الجدول": "Guide updated",
    "اتمسح السجل": "Log cleared",
    "اتمسحت الملفات المؤقتة": "Temporary files cleared",
    "اتنسخ الرابط": "Link copied",
    "اتنسخ السجل": "Log copied",
    "بنحدّث…": "Updating…",
    "رجّع الترتيب": "Order restored",
    "شلت التنبيه": "Reminder removed",
    "لسه مش جاهز": "Not ready yet",
    "قريب": "Soon",
    "مفيش قائمة مفتوحة": "No playlist open",
    "مش ممكن تحذف المالك": "The owner can't be deleted",
    "لسه مفيش شبكة": "No network yet",
    "محتاج قائمة أول": "A playlist first",
    "مش قادر أجيب الحلقات": "Couldn't get the episodes",
    "مفيش حاجة تتخلط": "Nothing to shuffle",
    "مفيش عنوان حلقة بيرد": "No episode title answers",
    "هفكّرك قبله بدقيقتين": "I'll remind you two minutes before",
    "هيتوقف بعد": "Stops in",
    "التاريخ والمواقيت": "Date and prayer times",
    "التفاصيل": "Details",
    "عرض الكل": "Show all",
    "تشغيل التنقل التلقائي": "Start auto-scrolling",
    "إيقاف التنقل التلقائي": "Pause auto-scrolling",
    "كروت أكتر": "More cards",
    "كروت قبل كده": "Earlier cards",
    "عام": "General",
    "اللغة والحساب والرقابة": "Language, account and parental control",
    "القوائم وبداية التشغيل": "Playlists and start-up",
    "الرقابة الأبوية": "Parental control",
    "القفل وكلمة السر": "Lock and passcode",
    "الملف الشخصي": "Profile",
    "الاسم والاشتراك": "Name and subscription",
    "قوائم التشغيل": "Playlists",
    "إضافة قائمة وتبديلها": "Add a playlist and switch",
    "الأشخاص المسموح لهم": "Allowed people",
    "من يستطيع المشاهدة": "Who can watch",
    "ربط الشاشة والموبايل": "Link screen and phone",
    "رمز QR وكود الاقتران من الموبايل": "QR code and pairing code from your phone",
    "التركيب على الأجهزة": "Install on devices",
    "خطوات التثبيت على كل شاشة": "Install steps for every screen",
    "التشغيل": "Playback",
    "الصورة والترجمة والريموت": "Picture, subtitles and remote",
    "طريقة عرض الصورة وواجهة التشغيل": "How the picture and player look",
    "الترجمة": "Subtitles",
    "الحجم والمكان واللغة": "Size, position and language",
    "الريموت": "Remote",
    "أزرار التحكم والفوكس": "Control buttons and focus",
    "الصورة والصوت": "Picture and sound",
    "الأقسام الظاهرة والشكل": "Visible sections and look",
    "المظهر": "Appearance",
    "الأقسام الظاهرة وأسماء المحتوى": "Visible sections and content names",
    "خط المصحف": "Mushaf font",
    "الحجم والخط والخلفية": "Size, font and background",
    "القوايم": "Lists",
    "القنوات والدليل والكتالوج": "Channels, guide and catalogue",
    "القنوات": "Channels",
    "الأقسام وأرقام القنوات": "Sections and channel numbers",
    "الدليل": "Guide",
    "إعدادات الجدول والتحديث": "Guide settings and refresh",
    "أفلام ومسلسلات": "Films and series",
    "إعدادات الكتالوج": "Catalogue settings",
    "الشبكة والبيانات": "Network and data",
    "الاتصال والنسخ والفحص": "Connection, backup and testing",
    "النسخ الاحتياطي": "Backup",
    "تصدير واستعادة الإعدادات": "Export and restore settings",
    "متقدم": "Advanced",
    "الجهاز والفحص والتسجيل": "Device, testing and logging",
    "عن التطبيق": "About",
    "الإصدار والمساعدة": "Version and help",
    "حول التطبيق": "About the app",
    "الإصدار والتواصل": "Version and contact",
    "مساعدة": "Help",
    "طريقة التشغيل": "How it works",
    "تثبيت التطبيق": "Install the app",
    "على الهاتف والتلفاز": "On phone and TV",
    "أقسام إضافية": "Extra sections",
    "الجدول والمفضلة والراديو والعبادات": "Guide, favourites, radio and worship",
    "الجدول": "Guide",
    "دليل البرامج": "TV guide",
    "المفضلة": "Favourites",
    "قنواتك وأفلامك": "Your channels and films",
    "الراديو": "Radio",
    "المحطات": "Stations",
    "القرآن والعبادات": "Quran and worship",
    "المصحف والمواقيت": "Mushaf and prayer times",
    "قائمتك قنوات بس": "Your playlist has channels only",
    "الأذكار": "Adhkar",
    "الصباح والمساء والنوم — من غير نت": "Morning, evening and sleep — works offline",
    "الصباح والمساء": "Morning and evening",
    "النوم": "Sleep",
    "تم": "Done",
    "تمّ": "Done",
    "مفيش محتوى كفاية لسه": "Not enough content yet",
    "غير محدد": "Not set",
    "جدّد الاشتراك": "Renew subscription",
    "كلّم المزوّد": "Message the provider",
    "انسخ بيانات الحساب": "Copy account details",
    "دلوقتي": "Now",
    "بعدين": "Next",
    "اتنسخ": "Copied",
    "اتنسخت بيانات الحساب": "Account details copied",
    "اتنسخت رسالة التجديد": "Renewal message copied",
    "اتنسخت الرسالة": "Message copied",
    "مش قادر أنسخ": "Cannot copy",
    "الصف اتخفى من الرئيسية": "Row hidden from home",
    "الصف رجع للرئيسية": "Row restored to home",
    "أظهر": "Show",
    "اخفي": "Hide",
    "السيرفر مش بيرد — إعادة المحاولة": "Server not responding — retry",
    "مفيش رد من السيرفر — إعادة المحاولة": "No reply from the server — retry",
    "السيرفر رد 403 — رفض الطلب. إعادة المحاولة": "Server replied 403 — request refused. Retry",
    "السيرفر رد 401 — بيانات الدخول مرفوضة. إعادة المحاولة": "Server replied 401 — credentials rejected. Retry",
    "السيرفر رد 404 — العنوان مش موجود. إعادة المحاولة": "Server replied 404 — address not found. Retry",
    "رد السيرفر مش JSON — مش قادر أقرا القائمة. إعادة المحاولة": "Server reply is not JSON — cannot read the list. Retry",
    "إعادة المحاولة": "Retry",
    "انتهى الاشتراك": "Subscription ended",
    "تاريخ الانتهاء غير محدد": "End date not set",
    "السيرفر بيقول مفعّل · التاريخ عدّى": "Server says active · date passed",
    "تشغيل بث HLS (m3u8) في المتصفح": "HLS (m3u8) playback in the browser",
    "تشغيل بث MPEG-TS المباشر": "Live MPEG-TS playback",
    "خط الواجهة العربية": "Arabic interface font",
    "خط نص القرآن": "Quran text font",
    "نص المصحف المستخدم في شاشة القرآن": "Mushaf text used in the Quran screen",
    "مكتبات مضمَّنة في التطبيق": "Libraries bundled with the app",
    "المشغّل على التلفاز": "Player on TV",
    "المشغّل المدمج على التلفاز بيستخدم FFmpeg كملف منفصل تحت رخصة LGPL-2.1 أو أحدث. إحنا مانربطوش جوه كود التطبيق، وبنوفّر نسخة المعدّل من مصدره على الطلب من نفس قناة التواصل في «عن التطبيق».": "The TV player uses FFmpeg as a separate component under LGPL-2.1 or later. It is not linked into the app code, and the modified source is available on request through the same contact channel as in About.",
    "ملفات الترخيص في الحزمة": "Licence files in the package",
    "مفيش أي كود من مشاريع GPL-3.0 أو غير تجارية في التطبيق. سجل كل مكوّن وفكرة في THIRD-PARTY-NOTICES.md.": "No GPL-3.0 or non-commercial project code is used in the app. Every component and idea is recorded in THIRD-PARTY-NOTICES.md.",
    "قصدك": "Did you mean",
    "التراخيص": "Licences",
    "توافق النسخة": "Build compatibility",
    "بصمة SHA-256 لكل ملف في الحزمة": "SHA-256 for every file in the package",
    "بصمات الملفات": "File fingerprints",
    "بنقرا بصمات النسخة…": "Reading the package fingerprints…",
    "مفيش ملف بصمات في النسخة دي.": "No fingerprint file in this build.",
    "النسخة": "Build",
    "ملف · كل بصمة محسوبة من الملف نفسه": "files · every fingerprint computed from the file itself",
    "تراخيص المكتبات والمشغّل المدمج": "Licences for bundled libraries and the player",
    "إضافة قائمة": "Add a playlist",
    "القائمة دي فيها قنوات بس، فمفيش أفلام ولا مسلسلات تتعرض. ضيف قائمة فيها أفلام ومسلسلات وهتلاقيها هنا.": "This playlist has channels only, so there are no films or series to show. Add a playlist with films and series and they appear here.",
    "لسه مفيش محتوى كفاية في القائمة دي. جرّب تحديث القائمة من الإعدادات، أو ضيف قائمة تانية.": "There isn't enough content in this playlist yet. Try refreshing it from settings, or add another playlist.",
    "رمز QR وكود الاقتران من الموبايل": "QR code and pairing code from your phone",
    "خطوات التثبيت على كل شاشة": "Install steps for every screen",
    "بياناتك بتتحفظ على جهازك، ومش بتتبعت لأي حتة غير سيرفرك.": "Your data stays on your device and is only sent to your own server.",
    "المفضلة": "Favourites",
    "الفجر": "Fajr", "الشروق": "Sunrise", "الظهر": "Dhuhr", "العصر": "Asr", "المغرب": "Maghrib", "العشاء": "Isha",
    "اسم وكود من ٤ أرقام": "A name and a 4-digit code",
    "أضف شخص": "Add a person",
    "بنجيب القنوات والأفلام والمسلسلات…": "Loading channels, movies and series…",
    "القنوات": "Channels",
    "الأعمال": "Titles",
    "النسخة الويب هي الأحدث (": "The web version is the newest (",
    ") وبتشتغل على طول من غير تنزيل وبتتحدّث لوحدها. ملفات التثبيت المتاحة: ويندوز ٢.٢.٦، وأندرويد والتلفزيون ٢.٠.٠ — وكل زرار مكتوب جنبه إصداره.": ") and it runs right away with no download and updates itself. Install files: Windows 2.2.6, and Android and TV 2.0.0 — each button shows its version next to it.",
    "ساعات التلفزيون بيحفظ الـ IP معكوس (١٩٢.١٦٨.١.٢ يظهر ٢.١.١٦٨.١٩٢). لو Apps٢Samsung مش لاقي الشاشة، اكتب الـ IP بالشكل اللي التلفزيون بيعرضه. وفي مشاكل التثبيت شوف آخر الصفحة.": "the TV sometimes stores the IP reversed (192.168.1.2 shows as 2.168.192.1). If Apps2Samsung can't find the TV, type the IP the way the TV displays it. For install problems see the end of the page.",
    "لو هتستخدم مشغّل خارجي، لازم تثبّت تطبيق": "if you use an external player, you need to install the",
    "على الجهاز من متجر التطبيقات.": "app on the device from the app store.",
    "LG مش بتسمح بتركيب تطبيق من برّه المتجر غير بوضع المطور (Developer Mode). مفيش طريقة تانية.": "LG doesn't allow installing an app from outside the store except in Developer Mode. There is no other way.",
    "وضع المطوّر بيقفل لوحده بعد فترة (الجلسة بتنتهي)، ولما يقفل التطبيق بيتمسح من الشاشة. افتح تطبيق Developer Mode ودوس": "Developer Mode expires on its own (the session ends), and when it does the app is removed from the TV. Open the Developer Mode app and tap",
    "من وقت للتاني، ولو اتمسح ثبّته تاني بنفس الخطوات.": "now and then; if it's removed, install it again with the same steps.",
    "الملف ده لـ webOS من ٢٠١٦ وطالع. الشاشات الأقدم (NetCast أو webOS ١/٢) مش هتاخد الملف، استخدم النسخة الويب.": "This file is for webOS 2016 and later. Older TVs (NetCast or webOS 1/2) won't take it; use the web version.",
    ". معناها إن الاتصال بين الجهاز والتلفزيون اتقطع في النص، وغالبًا السبب إن الـ IP اتغيّر.": ". It means the connection between your device and the TV dropped halfway, usually because the IP changed.",
    "خانة الـ IP في التلفزيون ممكن تتعرض معكوسة، مثلاً ١٩٢.١٦٨.١.٧ تظهر ٧.١.١٦٨.١٩٢، خصوصًا لو لغة التلفزيون عربي.": "the TV's IP field may show the address reversed, for example 192.168.1.7 appears as 7.168.1.192, especially if the TV language is Arabic.",
  };
  function L(ar, en) { return (window.__ayLang === 'en') ? (en || EN_OF[String(ar || '').trim()] || ar) : ar; }
  /* ترجمة الواجهة: ماشية على كل نود نص في الصفحة، مش على سيلكتور محدود */
  var RE_CNT = [
    [/^(\d+)\s*قنوات$/, '$1 channels'],
    [/^(\d+)\s*قناة$/, '$1 channels'],
    [/^(\d+)\s*قوائم$/, '$1 playlists'],
    [/^(\d+)\s*محطات$/, '$1 stations'],
    [/^(\d+)\s*محطة$/, '$1 stations'],
    [/^(\d+)\s*خيارات$/, '$1 options'],
    [/^(\d+)\s*خيار$/, '$1 option'],
    [/^(\d+)\s*أفلام$/, '$1 movies'],
    [/^(\d+)\s*فيلم$/, '$1 movies'],
    [/^(\d+)\s*مسلسلات$/, '$1 series'],
    [/^(\d+)\s*مسلسل$/, '$1 series'],
    [/^(\d+)\s*شاشات$/, '$1 screens'],
    [/^(\d+)\s*شخص$/, '$1 people'],
    [/^(\d+)\s*نتيجة$/, '$1 results'],
    [/^(\d+)\s*عناصر$/, '$1 items'],
    [/^(\d+)\s*عنصرًا$/, '$1 items'],
    [/^(\d+)\s*عنصر$/, '$1 items'],
    [/^(\d+)\s*دقيقة$/, '$1 minutes'],
    [/^(\d+)\s*دقايق$/, '$1 minutes']
  ];
  var AR_D = '٠١٢٣٤٥٦٧٨٩';
  var MONTHS = { 'يناير':'Jan','فبراير':'Feb','مارس':'Mar','أبريل':'Apr','مايو':'May','يونيو':'Jun','يوليو':'Jul','أغسطس':'Aug','سبتمبر':'Sep','أكتوبر':'Oct','نوفمبر':'Nov','ديسمبر':'Dec' };
  var DAYS = { 'الأحد':'Sunday','الاثنين':'Monday','الثلاثاء':'Tuesday','الأربعاء':'Wednesday','الخميس':'Thursday','الجمعة':'Friday','السبت':'Saturday' };
  var MON = 'يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر';
  var DAYN = 'الأحد|الاثنين|الثلاثاء|الأربعاء|الخميس|الجمعة|السبت';
  var RE_DATE = [
    [new RegExp('^(' + DAYN + ')\\s+(\\d{1,2})\\s+(' + MON + ')$'), function (m, d, n, mo) { return DAYS[d] + ' ' + n + ' ' + MONTHS[mo]; }],
    [new RegExp('^(\\d{1,2})\\s+(' + MON + ')$'), function (m, n, mo) { return n + ' ' + MONTHS[mo]; }],
    [new RegExp('^(' + DAYN + ')$'), function (m, d) { return DAYS[d]; }],
    [/^(\d{1,2}):(\d{2})\s*([صم])$/, function (m, h, mi, ap) { return h + ':' + mi + ' ' + (ap === 'م' ? 'PM' : 'AM'); }]
  ];

  function latDigits(s) {
    var o = '', i, c;
    for (i = 0; i < s.length; i++) { c = s.charAt(i); var k = AR_D.indexOf(c); o += (k >= 0 ? String(k) : c); }
    return o;
  }
  /* نص بيتكتب بعد الترجمة (زرار إعادة محاولة، تلميح): لازم يترجم وقت الكتابة،
     وإلا بيفضل عربي في الواجهة الإنجليزية لحد ما حاجة تانية تحرّك المراقب */
  function ayT(s) { try { return (window.__ayLang === 'en' && trOf(String(s).trim())) || s; } catch (e) { return s; } }
  window.__ayT = ayT;
  function trOf(key) {
    var t = EN_OF[key];
    if (t) return t;
    var k = latDigits(key), i, m;
    /* أسطر النسخة: الرقم بيتغير كل بناء، فالمطابقة بالنمط مش بالنص */
    m = /^نسخة ([\d.]+) · بناء (\d+) · بلا إعلانات$/.exec(k);
    if (m) return 'Version ' + m[1] + ' · build ' + m[2] + ' · ad-free';
    m = /^بناء (\d+) · بلا إعلانات$/.exec(k);
    if (m) return 'Build ' + m[1] + ' · ad-free';
    m = /^آخر نسخة مثبّتة · بناء (\d+)$/.exec(k);
    if (m) return 'Latest installed · build ' + m[1];
    m = /^آخر نسخة ([\d.]+) · بناء (\d+)$/.exec(k);
    if (m) return 'Latest version ' + m[1] + ' · build ' + m[2];
    m = /^Yasin Player · نسخة البناء (.+)$/.exec(k);
    if (m) return 'Yasin Player · build ' + m[1];
    m = /^([\d.]+) · بناء (\d+)$/.exec(k);
    if (m) return m[1] + ' · build ' + m[2];
    for (i = 0; i < RE_DATE.length; i++) {
      if (RE_DATE[i][0].test(k)) return k.replace(RE_DATE[i][0], RE_DATE[i][1]);
    }
    for (i = 0; i < RE_CNT.length; i++) {
      if (RE_CNT[i][0].test(k)) return k.replace(RE_CNT[i][0], RE_CNT[i][1]);
    }
    return '';
  }
  /* فهرس من غير مسافات: نفس الجملة ممكن تتقري بمسافات مختلفة حسب مكان
     الوسوم جوه السطر، والمطابقة لازم تنجح برضه */
  var EN_TIGHT = null;
  function tightKey(t) { return String(t || '').replace(/\s+/g, ''); }
  function tightLookup() {
    if (EN_TIGHT) return EN_TIGHT;
    EN_TIGHT = {};
    for (var kk in EN_OF) { if (Object.prototype.hasOwnProperty.call(EN_OF, kk)) EN_TIGHT[tightKey(kk)] = EN_OF[kk]; }
    return EN_TIGHT;
  }
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, VIDEO: 1, AUDIO: 1, CANVAS: 1, SVG: 1, IFRAME: 1 };
  function skipNode(n) {
    var p = n.parentElement;
    if (!p) return true;
    if (SKIP_TAGS[p.tagName]) return true;
    if (p.closest && p.closest('[data-no-i18n]')) return true;
    return false;
  }
  function applyText() {
    var en = window.__ayLang === 'en';
    if (!document.body) return;
    /* 1) البلاسهولدر والـaria والـtitle */
    var at;
    try { at = document.querySelectorAll('[placeholder],[aria-label],[title]'); } catch (e) { at = []; }
    for (var i = 0; i < at.length; i++) {
      var el = at[i], a;
      var phs = [['placeholder', 'data-ph-ar'], ['aria-label', 'data-aria-ar'], ['title', 'data-title-ar']];
      for (a = 0; a < phs.length; a++) {
        var attr = phs[a][0], store = phs[a][1];
        if (!el.hasAttribute(attr)) continue;
        var orig = el.getAttribute(store);
        if (orig === null) { orig = el.getAttribute(attr) || ''; el.setAttribute(store, orig); }
        if (!/[\u0600-\u06FF]/.test(orig)) continue;
        var tt = trOf(orig.trim());
        if (en) { if (tt) el.setAttribute(attr, tt); }
        else if (el.getAttribute(attr) !== orig) el.setAttribute(attr, orig);
      }
    }
    /* 2) الجمل الطويلة: النص متقسّم على أكتر من نود (b/span/br)، فالمطابقة
       على مستوى العنصر: لو نص العنصر كله مفتاح معروف، بيتكتب كله إنجليزي */
    var bl;
    try { bl = document.querySelectorAll('p,li,h1,h2,h3,h4,b,strong,em,small,td,figcaption'); } catch (e) { bl = []; }
    for (var bi = 0; bi < bl.length; bi++) {
      var be = bl[bi];
      /* الروابط والتشديد جوه الجملة مش مانع: الجملة بتترجم كلها.
         الأزرار والصور بتوقف — دي عناصر ليها وظيفة مش نص */
      if (be.querySelector && be.querySelector('button,input,select,textarea,svg,img,video')) continue;
      /* بلوك أمر أو كود جوّه الجملة: الترجمة على مستوى العنصر بتكتب نص واحد
         فبتمسح البلوك. نسيبها لنودات النص (خطوة ٣) عشان البلوك يفضل مكانه */
      if (be.querySelector && be.querySelector('pre,code,.urlbox,[data-no-i18n]')) continue;
      var bt = String(be.textContent || '').replace(/\s+/g, ' ').trim();
      if (!bt) continue;
      if (be.__arHtml === undefined) {
        if (!/[\u0600-\u06FF]/.test(bt)) continue;
        be.__arHtml = be.innerHTML;
      }
      var bt2 = tightLookup()[tightKey(bt)] || trOf(bt);
      if (en) {
        if (bt2) {
          be.__enHtml = bt2;
          /* الترجمة بتكتب الجملة كنص واحد، فالوسوم اللي جوّه الجملة العربية
             (<b> على أسماء المنتجات) كانت بتضيع في الإنجليزي. بنرجّع التغميق
             على نفس الكلمات لو موجودة حرفيًا في الترجمة */
          var html2 = bt2;
          try {
            if (html2.indexOf('<') < 0) {
              var marks = be.querySelectorAll('b,strong');
              for (var mi = 0; mi < marks.length; mi++) {
                var mw = String(marks[mi].textContent || '').trim();
                if (mw.length < 2) continue;
                if (html2.indexOf(mw) >= 0) html2 = html2.split(mw).join('<b>' + mw + '</b>');
              }
            }
          } catch (e2) { html2 = bt2; }
          var cur2 = be.textContent.replace(/\s+/g, ' ').trim();
          if (/<[a-z][^>]*>/i.test(bt2)) { if (be.innerHTML !== bt2) be.innerHTML = bt2; }
          else if (html2 !== bt2) { if (be.innerHTML !== html2) be.innerHTML = html2; }
          else if (cur2 !== bt2) be.textContent = bt2;
        }
      } else if (be.__arHtml !== undefined) {
        /* نرجّع العربي بس لو اللي على الشاشة لسه الترجمة بتاعتنا. لو الصفحة
           كتبت قيمة جديدة (عدّاد، رقم بناء، وقت) منلمسهاش ولا نرجّع القديم */
        if (be.__enHtml !== undefined && be.textContent.replace(/\s+/g, ' ').trim() === be.__enHtml) be.innerHTML = be.__arHtml;
        be.__arHtml = undefined; be.__enHtml = undefined;
      }
    }

    /* 3) نودات النص */
    var w, list = [];
    try { w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null); } catch (e) { return; }
    var n;
    while ((n = w.nextNode())) list.push(n);
    for (var j = 0; j < list.length; j++) {
      var node = list[j];
      if (skipNode(node)) continue;
      var cur = node.nodeValue;
      if (node.__ar === undefined) {
        if (!/[\u0600-\u06FF]/.test(cur || '')) continue;
        node.__ar = cur;
      }
      var src = node.__ar;
      var key = String(src).trim();
      if (!key) continue;
      var tr = trOf(key);
      if (en) {
        if (tr) {
          var nv = String(src).replace(key, tr);
          node.__en = nv;
          if (cur !== nv) node.nodeValue = nv;
        }
      } else if (node.__ar !== undefined) {
        if (node.__en !== undefined && cur === node.__en) node.nodeValue = src;
        node.__ar = undefined; node.__en = undefined;
      }
    }
  }
  var _inText = false;
  function watchText() {
    try {
      if (!window.MutationObserver || !document.body) return;
      var t = 0;
      var mo = new MutationObserver(function () {
        if (_inText) return;
        clearTimeout(t);
        t = setTimeout(function () {
          _inText = true;
          try { applyText(); } catch (e) {}
          _inText = false;
        }, 120);
      });
      mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
  }
  window.AYL = L;
  window.AYApplyText = applyText;

  function applyCols() {
    var n = Number(stGet('cols', 0)) || 0;
    try {
      var b = document.body.classList;
      b.remove('cols-2', 'cols-3', 'cols-4', 'cols-5');
      if (n >= 2 && n <= 5) b.add('cols-' + n);
    } catch (e) {}
    window.__ayCols = (n >= 2 && n <= 5) ? n : 0;
  }
  var refreshTimer = null;
  function startListRefresh() {
    if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
    var m = Number(stGet('listRefreshMin', 30));
    if (!(m > 0)) return;
    refreshTimer = setInterval(function () {
      try { if (window.AYData && window.AYData.clearListCache) window.AYData.clearListCache(); } catch (e) {}
      try { document.dispatchEvent(new CustomEvent('aytv-refresh')); } catch (e) {}
    }, Math.max(1, m) * 60000);
  }
  function applyAllSettings() { applyLang(); applyCols(); startListRefresh(); }
  /* ---------- which device is this ----------
     One build runs on a phone, on a tablet and on an Android TV box. The TV is
     told apart by the address (?tv=1), by the leanback user agent, or by the
     switch in settings; a weak device is told apart by the memory and the cores
     it reports, and then by how long its own frames take. */
  var DEV = { tv: false, low: false, mem: 0, cores: 0, fps: 0 };

  function detectDevice() {
    var ua = String(navigator.userAgent || '');
    var forced = '';
    try { forced = String(stg('tvMode', 'auto')); } catch (e) { forced = 'auto'; }
    var byParam = /[?&]tv=1/.test(location.search);
    var byUa = /Android ?TV|Google ?TV|Leanback|BRAVIA|AFT[MBSP]|Smart-?TV|NetCast|webOS\.TV|Tizen/i.test(ua);
    DEV.tv = byParam || byUa || forced === 'on';
    if (forced === 'off') DEV.tv = false;
    DEV.mem = Number(navigator.deviceMemory || 0);
    DEV.cores = Number(navigator.hardwareConcurrency || 0);
    var lowParam = /[?&]perf=low/.test(location.search);
    var hiParam = /[?&]perf=high/.test(location.search);
    DEV.low = lowParam || (!hiParam && ((DEV.mem && DEV.mem <= 2) || (DEV.cores && DEV.cores <= 2)));
    applyDevice();
    /* the frame time decides too: a device that reports four cores and still
       draws at twenty frames a second is a weak device */
    /* the frame sample only decides for a device that is not already strong:
       a fast box whose frames were throttled by the system is not a weak box */
    if (!hiParam && !lowParam && !DEV.low) {
      setTimeout(function () {
        var frames = 0, t0 = 0;
        (function sample(t) {
          if (!t0) t0 = t;
          frames++;
          if (t - t0 < 600) { requestAnimationFrame(sample); return; }
          DEV.fps = Math.round(frames / ((t - t0) / 1000));
          var modest = (DEV.mem && DEV.mem <= 4) || (DEV.cores && DEV.cores <= 4) || !DEV.mem;
          if (DEV.fps && DEV.fps < 24 && modest) { DEV.low = true; applyDevice(); }
        })(performance.now());
      }, 1500);
    }
  }

  function applyDevice() {
    try {
      document.body.classList.toggle('tv', !!DEV.tv);
      document.body.classList.toggle('perf-low', !!DEV.low);
      document.body.setAttribute('data-device', DEV.tv ? 'tv' : (DEV.low ? 'low' : 'normal'));
    } catch (e) {}
  }

  function stg(k, d) {
    try {
      var v = JSON.parse(localStorage.getItem(STKEY)) || {};
      return (k in v) ? v[k] : d;
    } catch (e) { return d; }
  }
  function homeHidden() { return stg('showHome', true) === false; }
  /* name size: three steps, one place. The old «أسماء محتوى أكبر» switch is
     read as «كبير» so a device that already has it on keeps its look. */
  /* بند ٨٩ (قرار main): نوع خط الواجهة — الافتراضي أو أميري المرفق مع التطبيق
     (SIL OFL 1.1، ملف واحد جوه البناء). مفيش تحميل من النت، ولو الخط مش
     متاح بيرجع لخط النظام. */
  function applyUiFont() {
    try { document.body.classList.toggle('font-amiri', stg('uiFont', 'sys') === 'amiri'); } catch (e) {}
  }

  function nameSize() {
    var v = stg('nameSize', null);
    if (v === 's' || v === 'm' || v === 'l') return v;
    return stg('bigNames', false) === true ? 'l' : 'm';
  }

  /* «حجم الخط» بيغيّر كل نص التطبيق، مش أسماء المحتوى بس: المقياس على الجذر
     بيكبّر/يصغّر الواجهة كلها مع بعض، فمفيش نص بيفضل بحجمه القديم */
  function applyFontScale(ns) {
    try {
      var z = ns === 'l' ? 1.12 : (ns === 's' ? 0.92 : 1);
      var h = document.documentElement;
      if (z === 1) h.style.removeProperty('zoom');
      else h.style.zoom = String(z);
    } catch (e) {}
  }

  /* His rule: every number in the app is written in Latin digits by default,
     including inside Arabic text. The helper stays so every screen goes
     through one place; إعداد «شكل الرقم» = ١ بيحوّلها عربي-هندي مرة واحدة. */
  var AR_DIG = '0123456789';
  var AR_DIG_INDIC = '٠١٢٣٤٥٦٧٨٩';
  /* every number he reads is Arabic-Indic: a Latin digit in the interface
     reads as a machine talking, and he has said so more than once */
  /* شكل الرقم: افتراضي لاتيني (أوضح على التلفاز وأساب الأرقام متساوية)،
     وإعداد «شكل الرقم» = ١ بيرجّعه عربي-هندي في كل الشاشات مرة واحدة */
  /* قرار أحمد (٢٣ ديسمبر، عن طريق main): الأرقام في الواجهة **لاتينية دايماً** —
     قناة، حلقة، سنة، وقت. كانت هنا تحويلة لأرقام عربية-هندية لما إعداد «شكل
     الرقم» = 1 (قرار ٥ ديسمبر القديم)؛ اتشالت. الإعداد بقى بيحكم عدد الأصفار
     اللي قدام الرقم بس، مش شكل الحرف. */
  function arNum(n) {
    return String(n == null ? '' : n);
  }

  /* الساعة ١٢ ساعة بـ ص/م فى كل الشاشات. الأرقام تتبع لغة الواجهة:
     عربى هندى فى العربية ولاتينى فى الإنجليزية (قرار أحمد ٥ ديسمبر) */
  function uiAr() {
    try {
      if (document.documentElement && document.documentElement.lang === 'en') return false;
      if (document.body && document.body.classList && document.body.classList.contains('is-en')) return false;
    } catch (e) {}
    return true;
  }
  function clock12(d, withSec) {
    d = d || new Date();
    var h = d.getHours(), m = d.getMinutes(), ap = h < 12 ? 'ص' : 'م';
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    var mm = (m < 10 ? '0' : '') + m;
    var s = h12 + ':' + mm;
    if (withSec) { var ss = d.getSeconds(); s += ':' + (ss < 10 ? '0' : '') + ss; }
    if (uiAr()) return arNum(s) + ' ' + ap;
    return s + ' ' + (h < 12 ? 'AM' : 'PM');
  }
  var AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var EN_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  /* the month follows the interface language: an English screen with «يناير» on
     it is the same defect as an Arabic sentence on that screen */
  function monthName(i) { return window.__ayLang === 'en' ? EN_MONTHS[i] : AR_MONTHS[i]; }

  /* «أضيف حديثًا»: the add date in whatever shape the panel sends it — unix
     seconds, milliseconds, or a date string. A value that cannot be read is 0,
     and 0 sorts last, never first. */
  function addedTs(v) {
    if (v == null || v === '') return 0;
    if (typeof v === 'number') return v > 1e11 ? Math.floor(v / 1000) : (v > 1e9 ? Math.floor(v) : 0);
    var s = String(v).replace(/^\s+|\s+$/g, '');
    if (!s) return 0;
    if (/^[0-9]+(\.[0-9]+)?$/.test(s)) {
      var n = Number(s);
      return n > 1e11 ? Math.floor(n / 1000) : (n > 1e9 ? Math.floor(n) : 0);
    }
    var m = s.match(/^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:[ T]([0-9]{1,2}):([0-9]{2})(?::([0-9]{2}))?)?/);
    if (m) return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) / 1000);
    m = s.match(/^([0-9]{1,2})[\/.]([0-9]{1,2})[\/.]([0-9]{4})/);
    if (m) return Math.floor(Date.UTC(+m[3], +m[2] - 1, +m[1]) / 1000);
    return 0;
  }
  function idOf(x) {
    if (!x) return 0;
    var v = (x.stream_id != null ? x.stream_id : (x.series_id != null ? x.series_id : x.id));
    return Number(v) || 0;
  }
  /* newest added first; an item with no readable date goes after every dated
     one, and only then does the id decide, so a panel that sends no date at
     all still reads newest-first instead of oldest-first */
  function byAdded(a, b) {
    var da = addedTs(a && (a.added != null && a.added !== '' ? a.added : (a.last_modified || a.added_at))),
        db = addedTs(b && (b.added != null && b.added !== '' ? b.added : (b.last_modified || b.added_at)));
    if (db !== da) return db - da;
    return idOf(b) - idOf(a);
  }
  /* how many items the «أُضيف حديثًا» row carries: his 7 / 14 / 30 */
  function recentN() {
    var n = Number(stg('recent', 20));
    if (!isFinite(n) || n <= 0) n = 20;
    return Math.min(60, Math.round(n));
  }

  /* «٢٨ أكتوبر ٢٠٢٥»: the shape a person reads */
  function fmtDate(ts) {
    var raw = String(Math.trunc(Number(ts) || 0)).replace(/[^0-9]/g, '');
    var n = Number(raw) || 0;
    if (raw.length <= 10) n *= 1000;   /* the panel sends seconds, the store may hold ms */
    var d = new Date(n);
    if (isNaN(d.getTime())) return '—';
    return arNum(d.getDate()) + ' ' + monthName(d.getMonth()) + ' ' + arNum(d.getFullYear());
  }

  var active = 'home', toastEl = null, toastTimer = 0;

  /* A failed call may never wipe a screen that already shows something.
     The empty-state card is written only when the container is really empty. */
  /* Skeletons are not content: a screen that failed used to keep 36 grey
     tiles and never say a word, because the guard below counted them as
     something already on screen. `force` replaces whatever is there. */
  function failCard(sel, msg, force) {
    var el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!el) return false;
    if (!force && el.querySelector('.pc, .lv, .card, .hero-slot, img, article:not(.ch)')) return false;
    el.innerHTML = '<div class="load-box"><p class="load-card">' + msg + '</p>' +
      '<button class="load-retry" type="button" onclick="location.reload()">' + ayT('إعادة المحاولة') + '</button></div>';
    document.body.setAttribute('data-failed', '1');
    return true;
  }

  /* one place decides what a failed call says. The panel refusing because
     every connection is busy is a different sentence from a broken line. */
  /* An https page cannot talk to an http panel: the browser blocks every
     request before it leaves, and the screen says «تحقّق من الشبكة» about a
     network that is fine. Name the real reason instead. */
  function mixedPanel() {
    var pl = null;
    try { pl = window.AYStore ? window.AYStore.active() : null; } catch (e) { pl = null; }
    if (!pl || !pl.host) return false;
    return location.protocol === 'https:' && /^http:\/\//i.test(String(pl.host));
  }

  function errText(err, fallback) {
    var fb = fallback || 'مش قادر أحمّل المحتوى.';
    if (mixedPanel()) {
      return 'سيرفرك على اتصال غير مشفّر، والمتصفح بيمنعه من صفحة آمنة. افتح التطبيق على الأندرويد، أو استخدم رابط السيرفر المشفّر.';
    }
    /* the server itself is not answering: one sentence he can act on, and the
       retry that sits under it */
    if (err && err.auth) {
      return 'بيانات الدخول مش مقبولة. راجع اسم المستخدم وكلمة السر في الإعدادات.';
    }
    if (err && err.parse) {
      return 'رد السيرفر مش JSON. جرّب تاني، ولو فضل كده كلّم المزوّد.';
    }
    if (err && (err.status === 401 || err.status === 403)) {
      return 'السيرفر رد ' + arNum(err.status) + ' — رفض الطلب. راجع الاشتراك أو بيانات الدخول.';
    }
    if (err && err.status === 404) {
      return 'السيرفر رد 404 — العنوان مش موجود. راجع عنوان القائمة.';
    }
    if (err && err.status >= 500) {
      return 'السيرفر رد ' + arNum(err.status) + ' — مشكلة عند المزوّد. جرّب تاني بعد شوية.';
    }
    if (err && (err.net || err.timeout || err.status === 0)) {
      return 'مفيش رد من السيرفر. جرّب تاني بعد شوية.';
    }
    if (err && err.limit) {
      if (err.max > 0) {
        return 'الاشتراك يسمح بـ ' + arNum(err.max) + (err.max === 1 ? ' اتصال واحد' : ' اتصالات') +
          '، وكلها مستخدمة الآن. أغلق جهازًا آخر ثم أعد المحاولة.';
      }
      return 'الاشتراك لا يسمح باتصال إضافي الآن. أغلق جهازًا آخر ثم أعد المحاولة.';
    }
    return fb;
  }

  /* A title that was watched before asks where to start. Above five seconds
     the saved position is real, so the choice is offered; at zero it just
     plays. */
  function resumePrompt(pos, onResume, onStart) {
    var old = document.getElementById('resume-box');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var box = document.createElement('div');
    box.id = 'resume-box';
    box.className = 'resume-box';
    box.innerHTML =
      '<div class="resume-card">' +
        '<p class="resume-t">استكمال المشاهدة</p>' +
        '<p class="resume-s">لديك موضع محفوظ في هذا العمل.</p>' +
        '<button class="resume-b is-main" type="button" id="rs-continue">استكمال من حيث توقفت</button>' +
        '<button class="resume-b" type="button" id="rs-start">البداية</button>' +
      '</div>';
    document.body.appendChild(box);
    function close() { if (box.parentNode) box.parentNode.removeChild(box); }
    box.addEventListener('click', function (e) { if (e.target === box) close(); });
    document.getElementById('rs-continue').onclick = function () { close(); onResume(); };
    document.getElementById('rs-start').onclick = function () { close(); onStart(); };
  }

  /* what the player saved for one title, in seconds */
  function savedPos(id) {
    try {
      var all = JSON.parse(localStorage.getItem('aytv.pos.v1')) || {};
      var it = all[String(id)];
      return it && Number(it.pos) > 5 ? Number(it.pos) : 0;
    } catch (e) { return 0; }
  }

  /* the works he hearted: a film or a series kept next to the channels, with
     what it needs to be drawn again and reopened from the favourites screen */
  var WFAV = 'aytv.fav.work.v1';
  function wfAll() {
    try { return JSON.parse(localStorage.getItem(WFAV)) || {}; } catch (e) { return {}; }
  }
  function wfSave(o) {
    try { localStorage.setItem(WFAV, JSON.stringify(o)); } catch (e) {}
  }
  function wfList() {
    var o = wfAll(), out = [], k;
    for (k in o) if (o.hasOwnProperty(k)) out.push(o[k]);
    out.sort(function (a, b) { return Number(b.ts || 0) - Number(a.ts || 0); });
    return out;
  }
  function wfHas(id) { return !!wfAll()[String(id)]; }
  function wfToggle(item) {
    var o = wfAll(), id = String((item && item.id) || '');
    if (!id) return false;
    if (o[id]) delete o[id];
    else o[id] = { id: id, name: item.name || '', kind: item.kind === 'series' ? 'series' : 'film',
      poster: item.poster || '', ts: Date.now() };
    wfSave(o);
    return !!o[id];
  }
  function wfRemove(id) {
    var o = wfAll();
    delete o[String(id)];
    wfSave(o);
  }

  /* the page address, copied for real: a copy that fails says it failed
     instead of claiming the link is on the clipboard */
  function copyLink(url, done) {
    function ok() { if (done) done(true); }
    function no() { if (done) done(false); }
    function legacy() {
      try {
        var t = document.createElement('textarea');
        t.value = url;
        t.setAttribute('readonly', '');
        t.style.position = 'fixed';
        t.style.top = '-1000px';
        document.body.appendChild(t);
        t.select();
        var good = document.execCommand && document.execCommand('copy');
        document.body.removeChild(t);
        if (good) ok(); else no();
      } catch (e) { no(); }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(ok, legacy);
        return;
      }
    } catch (e) {}
    legacy();
  }

  /* one tap on a film or a series starts it: the player opens and loads the
     work itself. The work's own page is a deliberate stop (the «خيارات»
     button and the player's back), never something in the way of playing. */
  function openWork(it) {
    if (!it || !it.id) return;
    var tail = '&title=' + encodeURIComponent(it.name || '') +
      '&poster=' + encodeURIComponent(it.poster || '');
    if (it.kind === 'series') { location.href = 'player.html?ser=' + encodeURIComponent(it.id) + tail; return; }
    location.href = 'player.html?id=' + encodeURIComponent(it.id) + tail +
      (it.pos ? '&pos=' + Math.floor(Number(it.pos) || 0) : '');
  }

  /* A tap plays; a hold asks for the work's own page. The click that follows a
     hold is swallowed, so one gesture never does two things. */
  function holdToDetails(el, onHold, ms) {
    if (!el) return;
    var timer = 0, held = false, wait = ms || 550;
    function clear() { if (timer) { clearTimeout(timer); timer = 0; } }
    el.addEventListener('pointerdown', function () {
      held = false;
      clear();
      timer = setTimeout(function () { held = true; onHold(); }, wait);
    }, false);
    el.addEventListener('pointerup', clear, false);
    el.addEventListener('pointercancel', clear, false);
    el.addEventListener('pointerleave', clear, false);
    el.addEventListener('click', function (e) {
      if (held) { e.preventDefault(); e.stopPropagation(); held = false; }
    }, true);
  }

  /* A panel can refuse its own posters to a plain <img> (403 without the right
     Referer and User-Agent), and an <img> cannot send headers. The shell's
     bridge fetches the picture with those headers and hands back a data URL;
     the answer is kept here so one poster is one call, not one per paint. */
  var POSTERS = {}, POSTER_MAX = 200, POSTER_N = 0;
  function poster(url) {
    var u = String(url || '');
    if (!u) return '';
    if (POSTERS[u]) return POSTERS[u];
    if (!window.AYNative || typeof window.AYNative.fetchImage !== 'function') return '';
    var d = '';
    try { d = window.AYNative.fetchImage(u) || ''; } catch (e) { d = ''; }
    if (!d || d.indexOf('data:') !== 0) return '';
    if (POSTER_N >= POSTER_MAX) { POSTERS = {}; POSTER_N = 0; }
    POSTERS[u] = d; POSTER_N++;
    return d;
  }
  /* the source for a poster: the bridge's data URL when it has one, the plain
     address otherwise */
  function posterSrc(url) {
    return poster(url) || String(url || '');
  }
  /* The bridge call blocks the page until it answers, so a screen of forty
     posters cannot be fetched in one go: the picture on screen is painted
     first, and the bridge fills them in one at a time when the main thread is
     idle. A poster already in the cache is used at once. */
  var POSTER_Q = [], POSTER_RUN = 0;
  function posterPump() {
    if (POSTER_RUN) return;
    POSTER_RUN = 1;
    function step() {
      var job = POSTER_Q.shift();
      if (!job) {
        POSTER_RUN = 0;
        /* a block that was re-drawn while its posters were in flight comes back
           with the cached answer, not with the plain address */
        if (POSTER_N) setTimeout(function () { applyPosters(document); }, 60);
        return;
      }
      var el = job.el;
      if (!el || !el.parentNode || el.getAttribute('data-pd') === '1') { next(); return; }
      var d = poster(job.url);
      if (d) { el.src = d; el.setAttribute('data-pd', '1'); }
      next();
      function next() {
        if (window.requestIdleCallback) requestIdleCallback(step, { timeout: 400 });
        else setTimeout(step, 16);
      }
    }
    step();
  }
  /* every image in a freshly drawn block that carries data-p */
  function applyPosters(root) {
    var box = root || document;
    var list = box.querySelectorAll ? box.querySelectorAll('img[data-p]') : [];
    var i, el, u, d;
    for (i = 0; i < list.length; i++) {
      el = list[i];
      if (el.getAttribute('data-pd') === '1') continue;
      u = el.getAttribute('data-p');
      if (!u) continue;
      d = POSTERS[u];
      if (d) { el.src = d; el.setAttribute('data-pd', '1'); continue; }
      if (POSTER_Q.length > 120) continue;
      POSTER_Q.push({ el: el, url: u });
    }
    if (POSTER_Q.length) posterPump();
  }

  /* when the browser refuses the clipboard, the address is still his to take:
     the link shows in a box, already selected, and goes away when he is done */
  function linkBox(url) {
    var box = document.createElement('div');
    box.className = 'linkbox';
    box.innerHTML = '<div class="linkbox-in">' +
      '<p class="linkbox-t">النسخ مش متاح هنا، خد الرابط</p>' +
      '<input class="linkbox-i" type="text" readonly value="' +
        String(url).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') + '">' +
      '<button class="linkbox-b" type="button">تم</button></div>';
    document.body.appendChild(box);
    var inp = box.querySelector('input');
    try { inp.focus(); inp.select(); } catch (e) {}
    function close() { if (box.parentNode) box.parentNode.removeChild(box); }
    box.querySelector('.linkbox-b').onclick = close;
    box.onclick = function (e) { if (e.target === box) close(); };
  }

  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      document.body.appendChild(toastEl);
    }
    /* في وضع الإنجليزي التوست بيتترجم من نفس جدول النصوص؛ اللي مش في
       الجدول بيفضل زي ما هو */
    var outMsg = msg;
    try {
      if (window.__ayLang === 'en') {
        var tr = trOf(String(msg == null ? '' : msg).trim());
        if (tr) outMsg = tr;
      }
    } catch (eT) {}
    toastEl.textContent = outMsg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 2200);
  }

  /* the drawer, in the reference's order: the active playlist card first,
     then the sections with their real counts, then the rest */
  var DWSEC = [
    { key: 'home',   label: 'الرئيسية' },
    { key: 'live',   label: 'مباشر',    count: 'live' },
    { key: 'films',  label: 'أفلام',     count: 'vod' },
    { key: 'series', label: 'مسلسلات',  count: 'series' },
    /* the drawer is the whole menu: the screens the dock and the rows already
       reach (the guide, the favourites, the radio) were missing from it, so the
       menu said the app had fewer places than it does */
    { key: 'guide',  label: 'الجدول' },
    { key: 'fav',    label: 'المفضلة' },
    { key: 'radio',  label: 'الراديو' },
    { key: 'multi',  label: 'متعدد الشاشات' },
    { key: 'account', label: 'الملف الشخصي' },
    { key: 'search', label: 'قائمتي والبحث' }
  ];
  var DWMORE = [
    { key: 'people',  label: 'الأشخاص المسموح لهم' },
    { key: 'pair',    label: 'ربط الشاشة والموبايل' },
    { key: 'install', label: 'التركيب على الأجهزة' },
    { key: 'settings', label: 'الإعدادات' }
  ];

  function countTexts() {
    var c = {};
    try { c = JSON.parse(localStorage.getItem('aytv.counts.v1')) || {}; } catch (e) { c = {}; }
    return {
      live: c.live ? arNum(c.live) + ' قناة' : '',
      vod: c.vod ? arNum(c.vod) + ' فيلم' : '',
      series: c.series ? arNum(c.series) + ' مسلسل' : ''
    };
  }

  function dwCardHTML() {
    var pl = window.AYStore ? window.AYStore.active() : null;
    var cn = countTexts();
    var sub = [cn.live, cn.vod, cn.series].filter(function (x) { return x; }).join(' · ');
    var h = '<button class="dw-card" id="dw-pl-card" type="button" data-openpl="1">' +
      '<span class="dw-av">' + (pl && pl.name ? pl.name.charAt(0) : 'A') + '</span>' +
      '<span class="dw-txt"><span class="dw-name">' + (pl && (pl.name || pl.host) ? (pl.name || pl.host) : 'قائمة') + '</span>' +
      '<span class="dw-sub">' + sub + '</span></span>' +
      '<span class="dw-more"><svg ' + MENU_ICON + '><path d="M15 5l-7 7 7 7"/></svg></span></button>';
    return h;
  }

  function dwListHTML() {
    var cn = countTexts();
    var kids = !!(window.AYKids && window.AYKids.on());
    var h = '<nav class="drawer-list" id="drawer-list">';
    var i, it, c;
    for (i = 0; i < DWSEC.length; i++) {
      it = DWSEC[i];
      if (it.key === 'home' && homeHidden()) continue;
      if (kids && (it.key === 'account' || it.key === 'settings')) continue;
      c = it.count ? cn[it.count] : '';
      h += '<button class="drawer-item' + (it.key === active ? ' is-on' : '') + '" type="button" data-go="' + it.key + '">' +
        '<svg ' + MENU_ICON + '>' + iconOf(it.key) + '</svg><span class="dw-l" data-ar="' + it.label + '">' + L(it.label, it.en) + '</span>' +
        (c ? '<span class="dw-c">' + c + '</span>' : '') + '</button>';
    }
    /* five buttons, as he asked: the rest of the screens live in settings */
    h += '<div class="dw-sep"></div>';
    if (kids) {
      /* مفيش إعدادات ولا حساب جوه وضع الأطفال: باب واحد للخروج بالكود */
      h += '<a class="drawer-item small dw-kids" href="lock.html?kids=off&next=settings.html">' +
        '<svg ' + MENU_ICON + '><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10"/></svg>' +
        '<span class="dw-l">وضع الأطفال شغّال · خروج بالكود</span></a>';
    } else {
      /* الإعدادات ومساعدة بحجمهم العادي — المستند بيحط الصغير لاسم القائمة بس */
      h += '<button class="drawer-item" type="button" data-go="settings">' +
        '<svg ' + MENU_ICON + '>' + iconOf('settings') + '</svg><span class="dw-l">الإعدادات</span></button>';
    }
    h += '<a class="drawer-item" href="adhkar.html">' +
      '<svg ' + MENU_ICON + '><path d="M12 4v16M6 9h12M8 15h8"/></svg>' +
      '<span class="dw-l">' + L('الأذكار', 'Adhkar') + '</span></a>';
    h += '<a class="drawer-item" href="about.html">' +
      '<svg ' + MENU_ICON + '><circle cx="12" cy="12" r="8"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.4"/></svg>' +
      '<span class="dw-l">مساعدة</span></a>';
    /* آخر عنصر في القايم وبخط أصغر: اسم القائمة الشغّالة والأيام الباقية
       واسم المطوّر (المستند، البند ١٦). الأيام بتتحسب من نفس المصدر اللي
       بيغذّي القايمة المنسدلة، فمفيش رقمين مختلفين على نفس الشاشة. */
    try {
      var plNow = window.AYStore ? window.AYStore.active() : null;
      var nmPl = plNow && (plNow.name || plNow.host);
      if (nmPl) {
        var leftTxt = daysLeft(plNow);
        var parts = [String(nmPl), leftTxt, L('أحمد ياسين', 'Ahmed Yasin')].filter(Boolean);
        h += '<div class="drawer-item small dw-pl-name" title="' + String(parts.join(' · ')).replace(/"/g, '&quot;') + '">' +
          '<svg ' + MENU_ICON + '><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16"/></svg>' +
          '<span class="dw-l">' + parts.join(' · ') + '</span></div>';
      }
    } catch (e) {}
    return h + '</nav>';
  }

  /* البوسترات: البانل بيبعت صور بـhttp وصفحة التطبيق بتبقى https، فالمتصفح
     بيرفضها (محتوى مختلط) وتبان «متآكلة». بنحوّل لنفس العنوان بـhttps، ولو
     فشل برضه بنسيب الحرف البديل يبان بدل مربع مكسور. */
  try {
    document.addEventListener('error', function (e) {
      var t = e.target;
      if (!t || t.tagName !== 'IMG') return;
      var src = t.getAttribute('src') || '';
      if (/^http:\/\//i.test(src)) {
        if (t.getAttribute('data-scheme-tried') !== '1') {
          t.setAttribute('data-scheme-tried', '1');
          t.setAttribute('src', src.replace(/^http:\/\//i, 'https://'));
          return;
        }
      }
      t.style.opacity = '0';
    }, true);
  } catch (e) {}

  /* who is watching: one tap in the drawer, the way he asked for it. The
     profile keeps its own favourites and its own «كمّل مشاهدة», so switching
     is a change of person, not a filter. */
  function dwProfsHTML() {
    if (!window.AYProfiles) return '';
    /* في وضع الأطفال مفيش تبديل أشخاص ومفيش إضافة */
    if (window.AYKids && window.AYKids.on()) return '';
    var list = window.AYProfiles.list(), act = window.AYProfiles.active(), i, h = '';
    if (!list || !list.length) return '';
    h = '<div class="dw-profs" id="dw-profs">';
    for (i = 0; i < list.length; i++) {
      h += '<button class="dw-prof' + (list[i].id === act.id ? ' is-on' : '') + '" type="button" data-prof="' + list[i].id + '">' +
        '<span class="dw-prof-av">' + (list[i].mark || '•') + '</span>' +
        '<span class="dw-prof-n">' + list[i].name + '</span></button>';
    }
    h += '<a class="dw-prof add" href="account.html"><span class="dw-prof-av">+</span><span class="dw-prof-n">إضافة</span></a>';
    return h + '</div>';
  }

  function drawerHTML() { return dwProfsHTML() + dwListHTML(); }

  function refreshDrawer() {
    var list = document.getElementById('drawer-list');
    if (list) list.outerHTML = dwListHTML();
  }

  function iconOf(key) {
    var i;
    for (i = 0; i < ITEMS.length; i++) if (ITEMS[i].key === key) return ITEMS[i].icon;
    if (key === 'people') return '<circle cx="12" cy="9" r="3"/><path d="M5 20a7 7 0 0 1 14 0"/>';
    if (key === 'pair') return '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 21h6"/>';
    if (key === 'install') return '<path d="M12 4v11M8 11l4 4 4-4M5 20h14"/>';
    if (key === 'multi') return '<rect x="3" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="4" width="8" height="7" rx="1.5"/><rect x="3" y="13" width="8" height="7" rx="1.5"/><rect x="13" y="13" width="8" height="7" rx="1.5"/>';
    return '';
  }

  /* The list is five entries, not thirteen: the five he opens every day stay
     here, and everything else moved to settings. A long list of equal rows is
     what made the drawer read as a wall. */
  /* the guide and the favourites are screens he opens, not settings: they sit
     with the rest of the destinations instead of three taps inside settings */
  var MENU_TOP = ['home', 'live', 'guide', 'films', 'series', 'fav', 'search'];
  var MENU_BOTTOM = ['account', 'settings'];

  function menuHTML() {
    var h = '', i, j, it;
    function row(key) {
      var found = null;
      for (j = 0; j < ITEMS.length; j++) if (ITEMS[j].key === key) found = ITEMS[j];
      if (!found) return '';
      return '<button class="drawer-item' + (found.key === active ? ' is-on' : '') + '" type="button" data-go="' + found.key + '">' +
        '<svg ' + MENU_ICON + '>' + found.icon + '</svg><span data-ar="' + found.label + '">' + L(found.label, found.en) + '</span></button>';
    }
    var kids = !!(window.AYKids && window.AYKids.on());
    for (i = 0; i < MENU_TOP.length; i++) h += row(MENU_TOP[i]);
    h += '<div class="dw-sep"></div>';
    if (kids) {
      /* الشيت اللي في الموبايل مايعرضش الحساب ولا الإعدادات */
      h += '<a class="drawer-item dw-kids" href="lock.html?kids=off&next=settings.html">' +
        '<svg ' + MENU_ICON + '><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10"/></svg>' +
        '<span>وضع الأطفال شغّال · خروج بالكود</span></a>';
    } else {
      for (i = 0; i < MENU_BOTTOM.length; i++) h += row(MENU_BOTTOM[i]);
    }
    h += '<a class="drawer-item" href="about.html">' +
      '<svg ' + MENU_ICON + '><circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8.2v.1"/></svg><span>مساعدة</span></a>';
    return h;
  }

  var DOCK = ['home', 'live', 'films', 'series', 'account'];
  function dockList() {
    if (window.AYKids && window.AYKids.on()) return DOCK.filter(function (k) { return k !== 'account'; });
    return DOCK;
  }

  function contentHTML() {
    var rows = [
      { go: 'live', t: 'البث المباشر' },
      { go: 'films', t: 'الأفلام' },
      { go: 'series', t: 'المسلسلات' },
      /* بند ١٣٢ (طلب أحمد ٣:٤٩ ص): الجدول والمفضلة يتنقلوا جوّه قايمة ☰
         بدل الشريط. كانوا مش موجودين في القايمة خالص، فالصفحتين مالهمش
         مدخل غير البحث. */
      { go: 'guide', t: 'الجدول' },
      { go: 'fav', t: 'المفضلة' },
      { go: 'account', t: 'الملف الشخصي' },
      { go: 'st-catalog', t: 'إدارة التصنيفات' }
    ];
    var h = '', i;
    for (i = 0; i < rows.length; i++) {
      h += '<button class="drawer-item" type="button" data-go="' + rows[i].go + '">' +
        '<svg ' + MENU_ICON + '>' + iconOf(rows[i].go) + '</svg><span>' + rows[i].t + '</span></button>';
    }
    return h;
  }

  /* the menu opens under the button that opened it, never at the far edge:
     its position comes from that button's own rect and is clamped to the
     viewport, and it follows the button if the bar reflows or the screen
     turns */
  function placePanel(id) {
    var c = document.getElementById(id);
    var b = document.getElementById('btn-pl');
    if (!c || !b) return;
    var r = b.getBoundingClientRect();
    /* narrow enough to sit under the button it belongs to: a 280px sheet on a
       390px phone had to be clamped to the right edge, far from its button */
    var w = Math.min(248, window.innerWidth - 24);
    c.style.width = w + 'px';
    var left = r.left;
    if (left + w > window.innerWidth - 8) left = window.innerWidth - w - 8;
    if (left < 8) left = 8;
    c.style.left = Math.round(left) + 'px';
    c.style.right = 'auto';
    c.style.top = Math.round(r.bottom + 6) + 'px';
    c.style.bottom = 'auto';
  }

  function placeContent() { placePanel('content'); }

  function toggleContent(force) {
    var c = document.getElementById('content');
    var b = document.getElementById('btn-pl');
    if (!c) return;
    var open = typeof force === 'boolean' ? force : !c.classList.contains('is-on');
    if (open) placeContent();
    c.classList.toggle('is-on', open);
    c.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (b) b.classList.toggle('is-on', open);
  }

  function playlistHTML() {
    var items = window.AYStore ? window.AYStore.list() : [];
    var pl = window.AYStore ? window.AYStore.active() : null;
    var one = items.length <= 1;
    var actName = pl && (pl.name || pl.host) ? (pl.name || pl.host) : '—';
    var h = '<div class="sh-head"><button class="sh-x" type="button" data-closepl="1" aria-label="إغلاق">×</button>' +
      '<h2 class="sh-title">قوائم التشغيل <span class="sh-dot">·</span> <span class="sh-n">' +
      (one ? 'قائمة واحدة' : items.length === 2 ? 'قائمتان' : arNum(items.length) + ' قوائم') + '</span></h2></div>';
    h += '<input class="sh-search" id="pl-search" type="search" placeholder="ابحث باسم القائمة أو السيرفر">';
    h += '<div class="sh-state"><span class="sh-pill">متصل</span>' +
      '<span class="sh-from">يعمل الآن من: <b>' + actName + '</b></span></div>';
    h += '<p class="sh-note">عند تبديل القائمة يعيد التطبيق التحميل من السيرفر الجديد.</p>';
    h += '<div class="sh-rows" id="pl-rows">';
    var i, it, on;
    for (i = 0; i < items.length; i++) {
      it = items[i];
      on = pl && it.id === pl.id;
      h += '<div class="sh-row' + (on ? ' is-on' : '') + '" data-pl="' + it.id + '">' +
        '<span class="sh-ic"><svg ' + MENU_ICON + '><path d="M4 6h16M4 12h16M4 18h10"/></svg></span>' +
        '<span class="sh-txt"><span class="sh-name">' + (it.name || it.host || 'قائمة') +
        '</span>' + (on ? '<span class="sh-badge">' + L('يعمل الآن', 'Active now') + '</span>' : '') +
        '<span class="sh-url" dir="ltr">' + String(it.host || '') + '</span>' +
        /* the facts he needs to know which list this is before switching:
           the kind, the user it signs in with, and when it runs out */
        '<span class="sh-meta">' + (it.type === 'm3u' ? 'M3U' : 'Xtream') +
          (it.user ? ' · ' + L('المستخدم', 'User') + ' <bdi dir="ltr">' + String(it.user).slice(0, 2) + '•••</bdi>' : '') + '</span>' +
        /* the dates get their own line: on one line the end date was cut at
           148px and the row showed «ينتهي …» with the date missing */
        (rangeLine(it) ? '<span class="sh-range">' + rangeLine(it) + '</span>' : '') +
        (daysLeft(it) ? '<span class="sh-days">' + daysLeft(it) + '</span>' : '') + '</span>' +
        '<button class="sh-edit" type="button" data-editpl="' + it.id + '" aria-label="تعديل">' +
        '<svg ' + MENU_ICON + '><path d="M4 20h4l10-10-4-4L4 16z"/></svg></button></div>';
    }
    h += '</div>';
    h += '<button class="sh-add" type="button" data-addpl="1">إضافة قائمة</button>';
    return h;
  }

  function dockHTML() {
    var h = '<button class="search-circle" id="btn-search" type="button" data-go="search" aria-label="بحث">' +
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg></button>' +
      '<nav class="dock-pill" id="dock-pill">';
    var d, i, it, cls, dl = dockList();
    for (d = 0; d < dl.length; d++) {
      it = null;
      for (i = 0; i < ITEMS.length; i++) if (ITEMS[i].key === dl[d]) it = ITEMS[i];
      if (!it) continue;
      if (it.key === 'home' && homeHidden()) continue;
      cls = 'dock-item' + (it.key === active ? ' is-on' : '');
      h += '<button class="' + cls + '" type="button" data-go="' + it.key + '">' +
        '<svg ' + DOCK_ICON + '>' + it.icon + '</svg><span data-ar="' + (it.dockLabel || it.label) + '">' + L(it.dockLabel || it.label, it.enDock || it.en) + '</span></button>';
    }
    return h + '</nav>';
  }

  /* the top bar shipped one pill with a chevron and a hamburger. The chevron
     becomes its own button: it opens the quick section list. */
  /* three controls, one job each: the pill opens the playlists, the circle next
     to it jumps to the next playlist, the hamburger opens the sections */
  var FILM = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 12h18"/></svg>';
  var CHEV = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9.5 12 15l6-5.5"/></svg>';
  var SWAP = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>';

  /* زرار القائمة لازم يشتغل في كل صفحة: بعض الشاشات (القرآن/الراديو) ماكانش
     فيها الربط المباشر فكان الزرار ميت. التفويض ده بيمسك أي صفحة مالهاش ربط */
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('#btn-drawer') : null;
    if (!b || b.getAttribute('data-ay-nav') === '1') return;
    try { toggleDrawer(); } catch (err) {}
  }, true);

  /* المؤشر بيتحرك مع الدوسة فورًا، مش بعد ما الصفحة الجديدة تحمّل: المستخدم
     بيدوس «البث المباشر» فيشوف المربع لسه على «الأفلام» ثانية أو اتنين */
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-go]') : null;
    if (!b) return;
    var sibs = b.parentNode ? b.parentNode.querySelectorAll('[data-go]') : [];
    for (var i = 0; i < sibs.length; i++) sibs[i].classList.toggle('is-on', sibs[i] === b);
  }, true);

  function splitPill() {
    var ham = document.getElementById('btn-drawer');
    if (!ham || document.getElementById('btn-pl')) return;
    var chev = ham.querySelector('svg');
    var sep = ham.querySelector('.pill-sep');
    if (chev && chev.parentNode) chev.parentNode.removeChild(chev);
    if (sep && sep.parentNode) sep.parentNode.removeChild(sep);

    var pill = document.createElement('button');
    pill.className = 'pill pl-pill';
    pill.id = 'btn-pl';
    pill.type = 'button';
    pill.setAttribute('aria-label', 'قوائم التشغيل');
    paintPill(pill);

    var swap = document.createElement('button');
    swap.className = 'circle swap-btn';
    swap.id = 'btn-swap';
    swap.type = 'button';
    swap.setAttribute('aria-label', 'تبديل القائمة');

    /* the playlists sit at the far start of the bar with the list's own name
       next to the chevron: he asked for the name on the bar, not an icon he has
       to remember */
    ham.parentNode.appendChild(pill);
    ham.parentNode.insertBefore(swap, pill);
    paintSwap(swap);
    /* bound here as well as in the init block: the pill is created after that
       block runs, so the delegated listener missed it and the click fell
       through to the sections menu */
    pill.onclick = function (e) { e.stopPropagation(); toggleQuick(); };
  }

  /* the circle next to the pill: with two lists or more it switches to the
     next one; with a single list it opens the playlists panel, so the button
     is never inert */
  /* the active list's name, short enough for the bar */
  /* اسم القائمة على الشريط: اسم واضح مش عنوان سيرفر.
     العنوان كان بيظهر «…:8712» — يعني اتقص من أوله والجزء المفيد راح.
     بنشيل البروتوكول والمسار والمنفذ، ولو اللي فاضل عنوان IP بنكتب «السيرفر»،
     والباقي بيتقص من آخره بنقط (bdi + ellipsis) مش من أوله */
  function pillName(raw) {
    var s = String(raw || '').replace(/^https?:\/\//i, '').split('/')[0].replace(/:\d+$/, '');
    if (!s) return 'قوائم التشغيل';
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(s)) return 'السيرفر';
    return s;
  }
  function paintPill(b) {
    var pl = window.AYStore ? window.AYStore.active() : null;
    var name = pl && (pl.name || pl.host) ? pillName(pl.name || pl.host) : 'قوائم التشغيل';
    if (b) b.innerHTML = CHEV + '<bdi class="pl-name" dir="ltr">' +
      String(name).replace(/[<>&]/g, '') + '</bdi>';
  }

  /* how long the subscription has left, in the list itself: he should not have
     to open a playlist to find out it ends tomorrow */
  function daysLeft(it) {
    var stl = String((it && (it.st || it.status)) || '').toLowerCase();
    var end = plDates(it).e;
    /* «منتهي» كلمة السيرفر مش استنتاج من تاريخ بايظ: سنة 1968 أو نهاية قبل
       البداية مش دليل إن الاشتراك خلص */
    if (stl === 'expired' || stl === 'disabled' || stl === 'banned') return L('انتهى الاشتراك', 'Subscription ended');
    if (!end) return '';
    var d = Math.ceil((end - Date.now()) / 86400000);
    /* التاريخ عدّى والسيرفر ماقالش «منتهي»: مانخترعش الحالة، ونسيب التاريخ
       لوحده في سطر «من … إلى …» */
    if (d < 0) return '';
    if (d === 0) return L('ينتهي اليوم', 'Ends today');
    if (d === 1) return L('يوم واحد متبقي', '1 day left');
    if (d === 2) return L('يومان متبقيان', '2 days left');
    if (d <= 10) return arNum(d) + L(' أيام متبقية', ' days left');
    return arNum(d) + L(' يومًا متبقيًا', ' days left');
  }

  /* unix seconds (the panel's shape) or milliseconds (the store's), one answer */
  function tsMs(v) {
    var raw = String(v == null ? '' : v).replace(/[^0-9]/g, '');
    if (!raw) return 0;
    var n = Number(raw);
    if (raw.length <= 10) n *= 1000;
    return n;
  }

  /* تاريخ حقيقي: بعد 2000 وقبل 2100. أي حاجة تانية مش تاريخ، ومابنعرضهاش */
  function realMs(v) {
    var t = tsMs(v);
    if (!(t > 0)) return 0;
    var y = new Date(t).getFullYear();
    return (y >= 2000 && y <= 2100) ? t : 0;
  }
  /* بداية ونهاية الاشتراك بقاعدة واحدة: نهاية قبل البداية = تاريخ بايظ،
     والاتنين بيتعاملوا كإنهم مش موجودين */
  function plDates(it) {
    var s2 = realMs(it && (it.since || it.created || it.created_at));
    var e2 = realMs(it && (it.exp || it.expiry || it.exp_date));
    if (s2 && e2 && e2 < s2) { s2 = 0; e2 = 0; }
    return { s: s2, e: e2 };
  }
  /* سطر «من … إلى …»: الجزء اللي مش تاريخ بيقول «غير محدد»، ولو الاتنين
     مش تواريخ السطر بيتشال خالص بدل ما يعرض 1971 و1968 */
  function rangeLine(it) {
    var d = plDates(it);
    if (!d.s && !d.e) return '';
    return L('من ', 'From ') + (d.s ? fmtDate(d.s) : L('غير محدد', 'Not set')) +
      L(' إلى ', ' to ') + (d.e ? fmtDate(d.e) : L('غير محدد', 'Not set'));
  }

  /* the first day of the subscription, same rules as expDate */
  function sinceDate(pl) {
    var st = plDates(pl).s;
    if (!st) return '';
    var d = new Date(st);
    if (isNaN(d.getTime())) return '';
    return arNum(d.getDate()) + ' ' + monthName(d.getMonth()) + ' ' + arNum(d.getFullYear());
  }

  /* the last day of the subscription as a date, not only as a count of days */
  function expDate(pl) {
    var end = plDates(pl).e;
    if (!end) return '';
    var d = new Date(end);
    if (isNaN(d.getTime())) return '';
    return arNum(d.getDate()) + ' ' + monthName(d.getMonth()) + ' ' + arNum(d.getFullYear());
  }

  /* ---------- a remote with four arrows ----------
     The screens were reachable by Tab only, which no television remote has.
     Every visible control is one flat list, walked with the arrows: in Arabic
     the layout runs right to left, so Left and Down go forward and Right and Up
     go back. The focused control is scrolled into view, because a focus ring
     below the fold is the same as no focus ring. Escape and Backspace step back
     one screen, and close a layer first when one is open. */
  var keysOn = false;
  function focusables() {
    var all = document.querySelectorAll('a[href], button, [tabindex]:not([tabindex="-1"]), input, select, textarea');
    var out = [], i, el, r;
    for (i = 0; i < all.length; i++) {
      el = all[i];
      if (el.disabled) continue;
      if (el.getAttribute('aria-hidden') === 'true') continue;
      r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      var cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
      if (el.closest && el.closest('[hidden]')) continue;
      out.push(el);
    }
    return out;
  }

  function typingIn(el) {
    if (!el) return false;
    var t = String(el.tagName || '').toLowerCase();
    return t === 'input' || t === 'textarea' || t === 'select' || el.isContentEditable;
  }

  function closeTop() {
    var d = document.getElementById('drawer');
    var sh = document.getElementById('sheet');
    var q = document.getElementById('quick');
    var c = document.getElementById('content');
    if (sh && sh.classList.contains('is-on')) { toggleSheet(false); return true; }
    if (d && d.classList.contains('is-on')) { toggleDrawer(false); return true; }
    if (q && q.classList.contains('is-on')) { toggleQuick(false); return true; }
    if (c && c.classList.contains('is-on')) { c.classList.remove('is-on'); c.setAttribute('aria-hidden', 'true'); return true; }
    var add = document.getElementById('x-panel');
    if (add && !add.hidden) { add.hidden = true; return true; }
    return false;
  }

  /* the first control takes the focus when a screen opens: a television with
     a remote has no mouse to click the page with first */
  function firstFocus() {
    if (document.activeElement && document.activeElement !== document.body) return;
    var list = focusables();
    if (!list.length) return;
    try { list[0].focus({ preventScroll: true }); } catch (e) { list[0].focus(); }
  }

  function keysInit() {
    if (keysOn) return;
    keysOn = true;
    setTimeout(firstFocus, 900);
    setTimeout(function () { if (!document.activeElement || document.activeElement === document.body) firstFocus(); }, 2600);
    document.addEventListener('keydown', function (e) {
      var k = e.key || '';
      var t = e.target;
      if (typingIn(t) && (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown')) return;
      if (k === 'Escape' || k === 'Backspace') {
        if (typingIn(t) && k === 'Backspace') return;
        e.preventDefault();
        if (closeTop()) return;
        if (history.length > 1) { history.back(); return; }
        if (!/home\.html/.test(location.pathname)) location.href = 'home.html';
        return;
      }
      var fwd = (k === 'ArrowLeft' || k === 'ArrowDown');
      var back = (k === 'ArrowRight' || k === 'ArrowUp');
      if (!fwd && !back) return;
      e.preventDefault();
      var list = focusables();
      if (!list.length) return;
      var cur = document.activeElement, i, at = -1;
      for (i = 0; i < list.length; i++) if (list[i] === cur) { at = i; break; }
      var next;
      if (at < 0) next = list[fwd ? 0 : list.length - 1];
      else next = list[Math.min(list.length - 1, Math.max(0, at + (fwd ? 1 : -1)))];
      if (!next) return;
      try { next.focus({ preventScroll: true }); } catch (err) { next.focus(); }
      if (next.scrollIntoView) next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }, false);
  }

  function paintSwap(b) {
    if (!b) return;
    var n = window.AYStore ? window.AYStore.list().length : 0;
    b.setAttribute('aria-label', n > 1 ? 'تبديل القائمة' : 'قوائم التشغيل');
    b.innerHTML = SWAP;
  }

  function nextPlaylist() {
    if (!window.AYStore) return false;
    var items = window.AYStore.list(), pl = window.AYStore.active(), i, idx = -1;
    if (items.length < 2 || !pl) return false;
    for (i = 0; i < items.length; i++) if (items[i].id === pl.id) idx = i;
    var next = items[(idx + 1) % items.length];
    if (window.AYStore.use(next.id)) {
      try { sessionStorage.setItem('aytv.switched', next.name || next.host || ''); } catch (e) {}
      location.href = 'home.html';
      return true;
    }
    return false;
  }

  function toggleQuick(force) {
    var q = document.getElementById('quick');
    var b = document.getElementById('btn-quick');
    if (!q) return;
    if (force === undefined) {
      var list = document.getElementById('quick-list');
      if (list && !q.classList.contains('is-on')) list.innerHTML = playlistHTML();
    }
    var open = typeof force === 'boolean' ? force : !q.classList.contains('is-on');
    if (open) placePanel('quick');
    q.classList.toggle('is-on', open);
    q.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (b) b.classList.toggle('is-on', open);
  }

  function buildChrome() {
    var app = document.getElementById('app');
    splitPill();
    var dock = document.createElement('div');
    dock.className = 'dock';
    dock.id = 'dock';
    dock.innerHTML = dockHTML();
    app.appendChild(dock);

    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<div class="scrim" id="scrim"></div>' +
      '<aside class="drawer" id="drawer" aria-hidden="true">' +
        '<div class="drawer-head"><img class="dw-av" src="media/badge-96-bold.png" alt="" width="42" height="42">' +
          '<span class="dw-who"><span class="brand-name">Yasin Player</span><span class="dw-user">ياسين بلاير</span></span></div>' +
        drawerHTML() +
        '<div class="sub-card" id="sub-card">' +
          '<span class="sub-owner" id="sub-owner">أحمد ياسين</span>' +
          '<span class="sub-role">المالك والمطوّر</span>' +
          '<span class="sub-list" id="sub-list">—</span>' +
          '<span class="sub-days" id="sub-days"></span>' +
          '<span class="sub-range" id="sub-range"></span>' +
        '</div>' +
      '</aside>' +
      '<div class="sheet" id="sheet" aria-hidden="true"><div class="sheet-panel">' +
        '<div class="sheet-grip"></div><nav class="sheet-list" id="sheet-list">' + menuHTML() + '</nav>' +
      '</div></div>' +
      /* the pill: content. The playlists live behind the swap circle. */
      '<div class="quick content-pop" id="content" aria-hidden="true">' +
        '<nav class="content-list">' + contentHTML() + '</nav>' +
      '</div>' +
      /* the swap circle: the playlists he has, switch or add */
      '<div class="quick content-pop" id="quick" aria-hidden="true">' +
        '<nav class="quick-list" id="quick-list">' + playlistHTML() + '</nav>' +
      '</div>';
    while (wrap.firstChild) document.body.appendChild(wrap.firstChild);
  }

  /* سهم رجوع موحّد للشاشات اللي مفيهاش واحد في الـHTML */
  function ensureBack(key) {
    if (!document.body) return;
    /* بس الشاشات اللي معندهاش سهم أصلًا (الإعدادات وصفحاتها والمزيد):
       الشاشات التانية بترسم سهمها بنفسها بعد التحميل، فلو زوّدنا هنا
       بيبقى عندها سهمين. */
    /* الشاشات دي بترسم سهمها بنفسها بعد التحميل — لو زوّدنا هنا يبقى سهمين */
    var SELF = { 'live.html': 1, 'films.html': 1, 'series.html': 1, 'search.html': 1, 'detail.html': 1,
      'favs.html': 1, 'guide.html': 1, 'film.html': 1, 'home.html': 1, 'index.html': 1,
      'player.html': 1, 'splash.html': 1, 'lock.html': 1, 'chanlock.html': 1 };
    var fname = String(location.pathname).split('/').pop() || 'index.html';
    if (SELF[fname]) return;
    /* لازم سهم ظاهر فعلًا: عنصر مخفي في الدراور مش رجوع */
    var cands = ['.w-back', '#pg-back', '.ay-back', '#fm-back'], vis = false, ci, ce, cr;
    for (ci = 0; ci < cands.length; ci++) {
      ce = document.querySelector(cands[ci]);
      if (!ce) continue;
      cr = ce.getBoundingClientRect();
      if (cr.width > 0 && cr.height > 0) { vis = true; break; }
    }
    if (vis) return;
    var head = document.querySelector('header.top,#topbar,.top');
    if (!head) return;
    if (head.querySelector('#top-back')) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.id = 'top-back';
    b.className = 'top-back';
    b.setAttribute('aria-label', window.__ayLang === 'en' ? 'Back' : 'رجوع');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" ' +
      'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
    b.addEventListener('click', function () {
      if (history.length > 1) history.back();
      else location.href = 'settings.html';
    }, false);
    head.appendChild(b);
    head.classList.add('has-top-back');
    /* تعديل main على ١١٥: سهم الشمال هو الرجوع الوحيد. البِل القديم اللي
       جوّه الهيدر الداخلي (الإعدادات وصفحاتها: .st-back) بيتشال من العرض
       بدل ما يبقى فيه زرارين رجوع. الهاندلر بتاعه بيفضل مربوط ومش بيتنده. */
    var olds = document.querySelectorAll('.st-back, .w-back, #pg-back'), oi;
    for (oi = 0; oi < olds.length; oi++) {
      olds[oi].style.display = 'none';
      olds[oi].setAttribute('aria-hidden', 'true');
    }
  }

  function saveCounts(live, vod, series) {
    var c = {};
    try { c = JSON.parse(localStorage.getItem('aytv.counts.v1')) || {}; } catch (e) { c = {}; }
    if (live) c.live = live;
    if (vod) c.vod = vod;
    if (series) c.series = series;
    /* بند ٩٠: نفس الأرقام بتتحفظ لكل قائمة لوحدها مع وقت القياس، عشان
       شاشة «عن التطبيق» تعرض كارت لكل قائمة وأرقام إجمالية حقيقية */
    try {
      var a = window.AYStore && window.AYStore.active();
      if (a && a.id) {
        c.byId = c.byId || {};
        var b = c.byId[a.id] || {};
        if (live) b.live = live;
        if (vod) b.vod = vod;
        if (series) b.series = series;
        b.at = Date.now();
        c.byId[a.id] = b;
      }
    } catch (e2) {}
    c.at = Date.now();
    try { localStorage.setItem('aytv.counts.v1', JSON.stringify(c)); } catch (e) {}
  }

  /* The subscription dates are the panel's, not the device's: they are read
     again on every open, so a renewal or an expiry shows up without him having
     to re-enter the list. One call, and the stored copy is updated behind it. */
  function refreshAccount() {
    var pl = g.AYStore ? g.AYStore.active() : null;
    if (!pl || pl.type !== 'xtream' || !g.AYData || !g.AYData.api) return;
    var last = 0;
    try { last = Number(sessionStorage.getItem('aytv.acct.at') || 0); } catch (e) { last = 0; }
    if (last && Date.now() - last < 10 * 60 * 1000) return;
    g.AYData.api(pl, '', function (err, j) {
      if (err || !j || !j.user_info) return;
      var ui = j.user_info;
      try { sessionStorage.setItem('aytv.acct.at', String(Date.now())); } catch (e) {}
      try {
        g.AYStore.save({ type: 'xtream', name: pl.name, host: pl.host, user: pl.user,
          exp: String(ui.exp_date || (pl && pl.exp) || ''),
          since: String(ui.created_at || (pl && pl.since) || ''),
          st: String(ui.status || (pl && pl.st) || '') });
      } catch (e) {}
      /* the drawer and the settings row read the stored copy: repaint them */
      try { fillSub(); } catch (e) {}
      try { refreshDrawer(); } catch (e) {}
    }, { tries: 1, budget: 'play' });
  }

  function fillSub() {
    var pl = g.AYStore ? g.AYStore.active() : null;
    var owner = document.getElementById('sub-owner');
    if (!owner) return;
    owner.textContent = 'أحمد ياسين';
    document.getElementById('sub-list').textContent = (pl && pl.name) ? pl.name : '—';
    /* تاريخ قبل 2000 أو نهاية قبل البداية = مش تاريخ: بنخفيه بدل ما نعرض
       1971 و1968، وبنقول «غير محدد» في سطر المدى */
    var dts = plDates(pl);
    var stl = String((pl && (pl.st || pl.status)) || '').toLowerCase();
    var days = document.getElementById('sub-days');
    var range = document.getElementById('sub-range');
    var rl = rangeLine(pl);
    if (rl) { range.textContent = rl; range.style.display = ''; } else { range.style.display = 'none'; }
    var gone = (stl === 'expired' || stl === 'disabled' || stl === 'banned');
    if (gone) {
      days.textContent = L('انتهى الاشتراك', 'Subscription ended');
      days.style.display = '';
    } else if (dts.e && dts.e > Date.now()) {
      var left = Math.ceil((dts.e - Date.now()) / 86400000);
      days.textContent = L('باقي ' + arNum(left) + ' يوم', left === 1 ? '1 day left' : left + ' days left');
      days.style.display = '';
    } else {
      days.style.display = 'none';
    }
  }

  function toggleDrawer(open) {
    refreshDrawer();   /* counts and the active name may have changed since load */
    var on_ = open === undefined ? !document.body.classList.contains('drawer-open') : open;
    document.body.classList.toggle('drawer-open', on_);
    var d = document.getElementById('drawer');
    d.classList.toggle('is-on', on_);
    d.setAttribute('aria-hidden', on_ ? 'false' : 'true');
    document.getElementById('scrim').classList.toggle('is-on', on_);
  }

  function toggleSheet(open) {
    var s = document.getElementById('sheet');
    var on_ = open === undefined ? !s.classList.contains('is-on') : open;
    s.classList.toggle('is-on', on_);
    s.setAttribute('aria-hidden', on_ ? 'false' : 'true');
    document.getElementById('scrim').classList.toggle('is-on', on_);
  }

  /* «مباشر» بيفتح آخر قناة على طول: المستخدم كان بيدوس مباشر فيقابله شاشة
     قنوات كاملة ويدوس تاني. لو مفيش قناة أخيرة (أو بقالها أكتر من أسبوع)
     بيروح للقائمة زي الأول. */
  function lastChannel() {
    var it = null;
    try { it = JSON.parse(localStorage.getItem('aytv.lastch.v1') || 'null'); } catch (e) { it = null; }
    if (!it || !it.id) return null;
    if (Date.now() - Number(it.ts || 0) > 7 * 24 * 3600 * 1000) return null;
    return it;
  }
  function playerUrlFor(it) {
    var url = 'player.html?live=1&id=' + encodeURIComponent(it.id) +
      (it.title ? '&title=' + encodeURIComponent(it.title) : '') +
      (it.poster ? '&poster=' + encodeURIComponent(it.poster) : '');
    try {
      if (window.AYData && window.AYStore && window.AYStore.active()) {
        var src = window.AYData.liveUrl(window.AYStore.active(), { stream_id: it.id });
        if (src) url += '&src=' + encodeURIComponent(src);
      }
    } catch (e) {}
    return url;
  }

  /* «مباشر»: آخر قناة لو موجودة، وإلا أول قناة في القائمة — وفي الحالتين
     على المشغّل على طول، من غير شاشة قنوات في النص */
  function liveDirect() {
    var it = lastChannel();
    if (it) { location.href = playerUrlFor(it); return true; }
    if (!window.AYData || !window.AYStore || !window.AYStore.active()) return false;
    if (window.AYShell && window.AYShell.toast) window.AYShell.toast('بنجيب أول قناة…');
    try {
      window.AYData.live(window.AYStore.active(), function (err, list) {
        if (err || !list || !list.length) { location.href = 'live.html'; return; }
        var first = list[0];
        location.href = playerUrlFor({ id: first.stream_id, title: first.name, poster: first.stream_icon });
      });
      return true;
    } catch (e) { return false; }
  }

  function go(key) {
    if (!key || key === active) { toggleDrawer(false); toggleSheet(false); return; }
    if (key === 'live' && liveDirect()) { toggleDrawer(false); toggleSheet(false); return; }
    var path = ROUTES[key];
    if (path) { location.href = path; return; }
    toast('قريب');
  }

  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn, false); }

  /* The adhan is not a screen. The prayer time arrives wherever the app
     happens to be open, so every screen pulls the same module in; the sound
     page loads it itself and this is then a no-op. */
  function loadAdhan() {
    if (window.AYAdhan || document.getElementById('ay-adhan-js')) return;
    var s = document.createElement('script');
    s.id = 'ay-adhan-js';
    s.src = 'src/adhan.js';
    s.async = true;
    (document.body || document.head).appendChild(s);
  }

  g.AYShell = {
    init: function (key) {
      active = key || 'home';
      /* بند ١١٥ (قرار main): كل شاشة داخلية ليها سهم رجوع على الشمال. الشاشات
         اللي مفيهاش سهم في الـHTML (الإعدادات وصفحاتها والمزيد) بتاخده هنا. */
      try { ensureBack(key); } catch (e) {}
      applyAllSettings();
      detectDevice();
      keysInit();
      loadAdhan();
      /* «أسماء محتوى أكبر» is one class on the body; the CSS does the rest */
      var ns = nameSize();
      if (ns === 'l') document.body.classList.add('big-names', 'names-l');
      else if (ns === 's') document.body.classList.add('names-s');
      applyFontScale(ns);
      /* the footer carries the build: the commit it was cut from and the minute,
         so a photo of any screen says which build is on the device */
      if (window.AY_BUILD) {
        /* the build number lives in the settings footer only: he asked for it
           there, and nowhere else on any screen */
        var feet = document.querySelectorAll('.st-foot');
        for (var fi = 0; fi < feet.length; fi++) {
          feet[fi].innerHTML = 'Yasin Player · نسخة البناء <bdi dir="ltr">' +
            String(window.AY_BUILD).replace(/[<>&]/g, '') + '</bdi>';
        }
      }
      buildChrome();
      refreshAccount();
      /* the line came back: a screen showing the failure card reloads itself
         rather than waiting for him to press the button again */
      /* on a television the first press of the remote should land on the
         content, not on a header button: the first card takes the focus */
      if (DEV.tv) {
        setTimeout(function () {
          var cards = document.querySelectorAll('#rows .card[data-id], #rows .pc[data-id], #live-box .card[data-id]');
          var i, el = null;
          for (i = 0; i < cards.length; i++) {
            if (cards[i].getBoundingClientRect().width > 0) { el = cards[i]; break; }
          }
          if (el) { try { el.focus({ preventScroll: true }); } catch (e) {} }
        }, 1200);
      }
      /* الشبكة قطعت: شريط واضح فوق فيه «إعادة المحاولة»، وبيختفي لوحده لما
         الشبكة ترجع — والشاشة اللي فشلت بترجع تحمّل نفسها من غير ما يدوس حاجة */
      function netBar() {
        var b = document.getElementById('ay-net');
        if (!b) {
          b = document.createElement('div');
          b.id = 'ay-net';
          b.className = 'ay-net';
          var sp = document.createElement('span');
          sp.textContent = ayT('الشبكة قطعت');
          var rb = document.createElement('button');
          rb.type = 'button';
          rb.textContent = ayT('إعادة المحاولة');
          rb.onclick = function () {
            if (navigator.onLine === false) { toast('لسه مفيش شبكة'); return; }
            location.reload();
          };
          b.appendChild(sp);
          b.appendChild(rb);
          document.body.appendChild(b);
        }
        return b;
      }
      function netPaint() {
        if (navigator.onLine === false) { netBar().classList.add('is-on'); return; }
        var b = document.getElementById('ay-net');
        if (b) b.classList.remove('is-on');
      }
      window.addEventListener('offline', netPaint);
      window.addEventListener('online', netPaint);
      setTimeout(netPaint, 400);
      window.AYNetPaint = netPaint;
      window.addEventListener('online', function () {
        if (document.body.getAttribute('data-failed') === '1') location.reload();
      });
      fillSub();
      /* after a swap, say which list is now running */
      try {
        var sw = sessionStorage.getItem('aytv.switched');
        if (sw) {
          sessionStorage.removeItem('aytv.switched');
          setTimeout(function () { toast('تم التبديل إلى ' + sw); }, 500);
        }
      } catch (e) {}

      /* الشاشات الداخلية: الهيدر سهم رجوع + اسم الشاشة، وشريط اسم السيرفر
         يفضل في الرئيسية بس (قرار أحمد) */
      (function () {
        var SCREENS = { 'detail.html': 'صفحة العمل', 'series.html': 'مسلسلات', 'search.html': 'بحث',
          'guide.html': 'دليل البرامج', 'live.html': 'قنوات', 'favs.html': 'المفضلة', 'films.html': 'كل الأفلام',
          'manage.html': 'إدارة القنوات' };
        var pg = (location.pathname.split('/').pop() || '');
        var nm2 = SCREENS[pg];
        if (!nm2) return;
        var end = document.querySelector('.top-end');
        if (!end || document.getElementById('btn-ay-back')) return;
        var pl = document.getElementById('btn-pl');
        if (pl) pl.style.display = 'none';
        var sw = document.getElementById('btn-swap');
        if (sw) sw.style.display = 'none';
        /* صفحة العمل واحدة للفيلم والمسلسل: الاسم في الهيدر بيقول أنهي نوع */
        if (pg === 'detail.html') nm2 = /[?&]kind=vod/.test(location.search) ? 'تفاصيل الفيلم' : 'تفاصيل المسلسل';
        var nm = document.createElement('span');
        nm.className = 'ay-screen';
        nm.textContent = nm2;
        var back = document.createElement('button');
        back.type = 'button';
        back.className = 'pill ay-back';
        back.id = 'btn-ay-back';
        back.setAttribute('aria-label', 'رجوع');
        back.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6l-6 6 6 6"/></svg>';
        back.onclick = function () {
          if (window.history.length > 1) { window.history.back(); return; }
          location.href = 'home.html';
        };
        end.appendChild(nm);
        end.appendChild(back);
      })();
      /* one panel at every width: the gradient side panel he picked */
      var ham0 = document.getElementById('btn-drawer');
      if (ham0) {
        on(ham0, 'click', function () { toggleDrawer(); });
        ham0.setAttribute('data-ay-nav', '1');
      }
      on(document.getElementById('scrim'), 'click', function () { toggleDrawer(false); toggleSheet(false); });
      on(window, 'resize', function () {
        var c = document.getElementById('content');
        if (c && c.classList.contains('is-on')) placeContent();
      });
      /* the circle switches to the next list in one tap; with a single list it
         opens the playlists */
      on(document.getElementById('btn-swap'), 'click', function (e) {
        e.stopPropagation();
        toggleQuick(false);
        if (nextPlaylist()) return;
        toggleQuick(true);
      });
      /* the pill's own handler is set in splitPill: one listener, one open */
      on(document, 'click', function (e) {
        var q = document.getElementById('quick');
        var c = document.getElementById('content');
        var t = e.target, insideQ = false, insideC = false;
        while (t) {
          if (q && t === q) insideQ = true;
          if (c && t === c) insideC = true;
          if (t.id === 'btn-pl') insideC = true;
          t = t.parentNode;
        }
        if (q && q.classList.contains('is-on') && !insideQ) toggleQuick(false);
        if (c && c.classList.contains('is-on') && !insideC) toggleContent(false);
      });
      on(document.getElementById('sheet'), 'click', function (e) {
        var row = e.target.closest ? e.target.closest('[data-pl]') : null;
        if (row) { e.stopPropagation(); toggleSheet(false); toggleQuick(true); return; }
        if (e.target === document.getElementById('sheet')) toggleSheet(false);
      });
      on(document.getElementById('drawer'), 'click', function (e) {
        var pr = e.target && e.target.closest ? e.target.closest('[data-prof]') : null;
        if (pr && window.AYProfiles) {
          e.preventDefault();
          e.stopPropagation();
          if (pr.getAttribute('data-prof') !== window.AYProfiles.activeId()) {
            window.AYProfiles.use(pr.getAttribute('data-prof'));
          } else { toggleDrawer(false); }
          return;
        }
        var row = e.target.closest ? e.target.closest('[data-pl]') : null;
        if (row) { e.stopPropagation(); toggleDrawer(false); toggleSheet(false); toggleQuick(true); }
      });
      on(document, 'click', function (e) {
        var t = e.target;
        while (t && t !== document) {
          if (t.getAttribute && t.getAttribute('data-pl')) {
            var id = t.getAttribute('data-pl');
            toggleQuick(false);
            /* one tap swaps the list and stays on this screen: the page
               reloads with the new list instead of sending him home */
            if (window.AYStore && window.AYStore.use(id)) location.reload();
            return;
          }
          if (t.getAttribute && t.getAttribute('data-openpl')) {
            var q = document.getElementById('quick');
            var list = document.getElementById('quick-list');
            if (list) list.innerHTML = playlistHTML();
            if (q) { q.classList.add('is-on'); q.setAttribute('aria-hidden', 'false'); }
            toggleDrawer(false);
            return;
          }
          if (t.getAttribute && t.getAttribute('data-closepl')) {
            var q2 = document.getElementById('quick');
            if (q2) { q2.classList.remove('is-on'); q2.setAttribute('aria-hidden', 'true'); }
            return;
          }
          if (t.getAttribute && t.getAttribute('data-editpl')) {
            toast('تعديل القائمة جاي في الخطوة اللي بعدها');
            return;
          }
          if (t.getAttribute && t.getAttribute('data-addpl')) {
            toggleQuick(false);
            location.href = 'index.html?add=1';
            return;
          }
          if (t.getAttribute && t.getAttribute('data-pl')) {
            toggleDrawer(false); toggleSheet(false); toggleQuick(true); return;
          }
          if (t.getAttribute && t.getAttribute('data-go')) { toggleQuick(false); go(t.getAttribute('data-go')); return; }
          t = t.parentNode;
        }
      });
      on(document, 'keydown', function (e) {
        if (e.key === 'Escape') { toggleDrawer(false); toggleSheet(false); toggleQuick(false); }
      });
    },
    toast: toast,
    addedTs: addedTs,
    idOf: idOf,
    byAdded: byAdded,
    recentN: recentN,
    failCard: failCard,
    errText: errText,
    resumePrompt: resumePrompt,
    savedPos: savedPos,
    workFav: { list: wfList, has: wfHas, toggle: wfToggle, remove: wfRemove },
    copyLink: copyLink,
    poster: poster,
    posterSrc: posterSrc,
    applyPosters: applyPosters,
    holdToDetails: holdToDetails,
    /* المسلسل بيفتح صفحته الأول: القصة والمواسم وقايمة الحلقات، وبعد اختيار
       حلقة المشغّل. الراوت ده برّه openWork عشان دالة اللايف تفضل زي q31. */
    openWork: function (it) {
      if (it && it.kind === 'series' && it.id) {
        location.href = 'detail.html?id=' + encodeURIComponent(it.id) +
          '&title=' + encodeURIComponent(it.name || '') +
          '&poster=' + encodeURIComponent(it.poster || '');
        return;
      }
      return openWork(it);
    },
    linkBox: linkBox,
    saveCounts: saveCounts,
    arNum: arNum,
    clock12: clock12,
    uiAr: uiAr,
    device: DEV,
    /* the settings a screen actually honours read through one place, so a
       switch that saves and a screen that shows are never two different
       answers */
    setting: function (k, d) {
      try {
        var v = JSON.parse(localStorage.getItem('aytv.settings.v1')) || {};
        return (k in v) ? v[k] : d;
      } catch (e) { return d; }
    },
    nameSize: nameSize,
    setSetting: function (k, v) {
      try {
        var o = JSON.parse(localStorage.getItem(STKEY)) || {};
        o[k] = v;
        localStorage.setItem(STKEY, JSON.stringify(o));
      } catch (e) {}
      /* كل إعداد بيتطبق على الشاشة اللي هو فيها على طول */
      if (k === 'lang') applyLang();
      if (k === 'cols') applyCols();
      if (k === 'listRefreshMin') startListRefresh();
      /* الشل هو اللي بينفّذ حجم الكاش ومستوى التسجيل: بنبلّغه لو فيه دالة */
      try { if (window.AYNative && typeof window.AYNative.setSetting === 'function') window.AYNative.setSetting(String(k), String(v)); } catch (e) {}
      /* the size he picked takes effect on this screen, not on the next open */
      if (k === 'uiFont') applyUiFont();
      if (k === 'nameSize' || k === 'bigNames') {
        document.body.classList.remove('names-s', 'names-l', 'big-names');
        var ns2 = nameSize();
        if (ns2 === 'l') document.body.classList.add('big-names', 'names-l');
        else if (ns2 === 's') document.body.classList.add('names-s');
        applyFontScale(ns2);
      }
    },
    toggleDrawer: toggleDrawer,
    toggleSheet: toggleSheet
  };
  /* ---------- كاش الصفحة ----------
     كل السكربتات بتتحمّل بـ?v=<بناء>، لكن الصفحة نفسها (index.html) ممكن تيجي
     من كاش المتصفح أو الـWebView، فتفضل على سكربتات قديمة — والوسيط نفسه
     بيبقى مش موجود فيها. هنا بنقرا build.json من غير كاش ونقارن بعلامة البناء
     المدفونة في الصفحة؛ لو مختلف بنعمل reload واحد برقم جديد. مرة واحدة لكل
     بناء، عشان مايحصلش لف. */
  (function () {
    try {
      var mine = String(window.AY_BUILD || '').trim();
      if (!mine || !window.fetch) return;
      fetch('build.json?t=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          var fresh = String((j && (j.ver || j.stamp)) || '').split(' ')[0].trim();
          if (!fresh || fresh === mine) return;
          var k = 'aytv.reloaded.' + fresh;
          try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch (e0) {}
          var u = location.pathname + '?b=' + encodeURIComponent(fresh) + (location.hash || '');
          location.replace(u);
        })['catch'](function () {});
    } catch (e) {}
  })();

  /* صفحة مستقلة مش بتتنادى عليها init (زي install.html): اللغة لازم تتطبق
     عليها هي كمان، وإلا تفضل عربي في الوضع الإنجليزي */
  try {
    if (document.body) { applyLang(); applyUiFont(); }
    else document.addEventListener('DOMContentLoaded', function () { try { applyLang(); applyUiFont(); } catch (e) {} }, false);
  } catch (e) {}
})(window);
