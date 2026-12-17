/* Settings sub-pages: one renderer, twelve pages described as data.
   Everything is saved on the device the moment it changes, so nothing is lost
   on a restart. No yellow anywhere except a real warning. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl) { location.replace('index.html'); return; }

  window.AYShell.init('settings');
  var arNum = window.AYShell.arNum;
  var KEY = 'aytv.settings.v1';
  var state = {};
  try { state = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { state = {}; }

  function def(key, v) { if (!(key in state)) state[key] = v; return state[key]; }
  function save(k, v) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    /* a setting that changes the screen now is applied now: the shell owns that,
       so a size picked here is the size on the next screen without a restart */
    if (k && window.AYShell && window.AYShell.setSetting) window.AYShell.setSetting(k, v);
  }

  var IC = {
    list: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>',
    play: '<path d="M8 5.5v13l11-6.5z"/>',
    globe: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.5 2.4 2.5 13.6 0 16M12 4c-2.5 2.4-2.5 13.6 0 16"/>',
    home: '<path d="M4 10.5 12 4l8 6.5V20H4z"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4.5l3 1.8"/>',
    users: '<circle cx="9" cy="9" r="3"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0M16 7.5a3 3 0 0 1 0 5.6M17.5 20a5.5 5.5 0 0 0-2.2-4.4"/>',
    brush: '<path d="M4 20c3 0 4-2 4-4 0-1.1-.9-2-2-2s-2 .9-2 2c0 1.6-1 2-2 2.4M9.5 14 19 4.5a2 2 0 0 1 2.8 2.8L12.4 16.8"/>',
    type: '<path d="M5 6h14M12 6v13M9 19h6"/>',
    grid: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M9 10v9"/>',
    hash: '<path d="M9 4 7 20M17 4l-2 16M4 9h16M3 15h16"/>',
    guide: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 9h8M8 13h5"/>',
    cast: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 18v2M17 18v2"/>',
    back: '<path d="M12 5v11M7.5 12 12 16.5 16.5 12M5 20h14"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.2-1.6l2-1.4-2-3.4-2.2.9a7 7 0 0 0-2.8-1.6L13.4 3h-2.8l-.4 2.4A7 7 0 0 0 7.4 7l-2.2-.9-2 3.4 2 1.4A7 7 0 0 0 5 12c0 .5.1 1.1.2 1.6l-2 1.4 2 3.4 2.2-.9c.8.7 1.7 1.3 2.8 1.6l.4 2.4h2.8l.4-2.4c1-.3 2-.9 2.8-1.6l2.2.9 2-3.4-2-1.4c.1-.5.2-1.1.2-1.6z"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10"/>',
    save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8.5 4v5h6V4M8 20v-6h8v6"/>',
    info: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8.2v.1"/>'
  };

  function svg(p) {
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  }

  /* ---------- page definitions ---------- */
  var PAGES = {
    general: { title: 'عام', sub: 'القوائم واللغة وبداية التشغيل', rows: [
      { t: 'قوائم التشغيل', s: 'إضافة أو تبديل أو حذف قائمة', ic: IC.list, type: 'go', go: 'catlist' },
      { t: 'إعادة تحميل القائمة', s: 'تحديث القنوات والأفلام من السيرفر', ic: IC.refresh, type: 'action', act: 'reload' },
      { t: 'البدء بـ', ic: IC.play, type: 'seg', k: 'startAt', v: 'home',
        opts: [{ v: 'home', l: 'الرئيسية' }, { v: 'live', l: 'مباشر' }, { v: 'films', l: 'أفلام' }, { v: 'series', l: 'مسلسلات' }] },
      { t: 'اللغة', s: 'لغة واجهة التطبيق', ic: IC.globe, type: 'seg', k: 'lang', v: 'ar',
        opts: [{ v: 'ar', l: 'العربية' }, { v: 'en', l: 'English' }] },
      { t: 'إظهار الرئيسية', s: 'الشاشة الرئيسية تبان في القائمة', ic: IC.home, type: 'switch', k: 'showHome', v: true },
      { t: 'عناصر «أضيف حديثًا»', ic: IC.clock, type: 'seg', k: 'recent', v: '20',
        opts: [{ v: '7', l: '7 عناصر' }, { v: '20', l: '20 عنصرًا' }, { v: '30', l: '30 عنصرًا' }] },
      { t: 'الأشخاص المسموح لهم', s: 'كل شخص بكود خاص', ic: IC.users, type: 'go', go: 'people' }
    ] },

    appearance: { title: 'المظهر', sub: 'الثيم والخط والأقسام الظاهرة', rows: [
      /* one size for the whole app, not only for card names: the screens read
         at the size he picks */
      { t: 'حجم الخط', s: 'صغير أو عادي أو كبير', ic: IC.type, type: 'seg', k: 'nameSize', v: 'm',
        opts: [{ v: 's', l: 'صغير' }, { v: 'm', l: 'عادي' }, { v: 'l', l: 'كبير' }] },
      { t: 'الأقسام في الشريط', s: 'إخفاء قسم من غير ما يتمسح', ic: IC.grid, type: 'go', go: 'sections' }
    ] },

    channels: { title: 'القنوات', sub: 'الأقسام وأرقام القنوات', rows: [
      { t: 'إخفاء القنوات المتوقفة', s: 'القنوات التي لا تبث تختفي من الشبكة', ic: IC.grid, type: 'switch', k: 'hideOff', v: false },
      { t: 'إظهار أرقام القنوات', s: 'الرقم جنب اسم القناة وفي الجدول', ic: IC.hash, type: 'switch', k: 'showNums', v: true },
      { t: 'شكل الرقم', ic: IC.hash, type: 'seg', k: 'numFmt', v: '3',
        opts: [{ v: '3', l: '001' }, { v: '2', l: '01' }, { v: '1', l: '1' }] },
      { t: 'الأقسام', s: 'إخفاء وإظهار وترتيب أقسام القنوات', ic: IC.list, type: 'go', go: 'sections' },
      { t: 'ترتيب القنوات', ic: IC.list, type: 'seg', k: 'chSort', v: 'num',
        opts: [{ v: 'num', l: 'بالرقم' }, { v: 'name', l: 'بالاسم' }, { v: 'new', l: 'الأحدث' }] }
    ] },

    guide: { title: 'الدليل', sub: 'إعدادات الجدول والتحديث', rows: [
      { t: 'تحديث الجدول', ic: IC.refresh, type: 'action', act: 'epg' },
      { t: 'عدد الساعات', ic: IC.clock, type: 'seg', k: 'epgHours', v: '6',
        opts: [{ v: '3', l: '3' }, { v: '6', l: '6' }, { v: '12', l: '12' }] },
      { t: 'علّم البرنامج الشغال', s: 'البرنامج الحالي يظهر بلون مميز في الجدول', ic: IC.grid, type: 'switch', k: 'liveBadge', v: true }
    ] },

    catalog: { title: 'أفلام ومسلسلات', sub: 'إعدادات الكتالوج', rows: [
      { t: 'ترتيب الأفلام', ic: IC.list, type: 'seg', k: 'vodSort', v: 'new',
        opts: [{ v: 'new', l: 'الأحدث' }, { v: 'rate', l: 'التقييم' }, { v: 'name', l: 'الاسم' }] },
      { t: 'إظهار التقييم', s: 'نجوم التقييم على الكارت', ic: IC.info, type: 'switch', k: 'showRate', v: true },
      { t: 'متابعة المشاهدة', s: 'أكمل من الموضع الذي توقفت عنده', ic: IC.play, type: 'switch', k: 'resume', v: true },
      { t: 'الأفلام المخفية', s: 'الأفلام التي أزلتها من الشبكة', ic: IC.grid, type: 'go', go: 'films' }
    ] },

    playback: { title: 'التشغيل', sub: 'المشغّل والجودة والصورة', rows: [
      { t: 'شغّل تلقائيًا', s: 'يبدأ التشغيل لوحده عند الفتح', ic: IC.play, type: 'switch', k: 'autoplay', v: true },
      { t: 'الجودة', s: 'أعلى أو أوطى جودة متاحة من السيرفر', ic: IC.cast, type: 'seg', k: 'quality', v: 'auto',
        opts: [{ v: 'auto', l: 'تلقائي' }, { v: 'high', l: 'عالي' }, { v: 'low', l: 'توفير' }] },
      { t: 'طريقة عرض الصورة', ic: IC.grid, type: 'seg', k: 'aspect', v: 'fit',
        opts: [{ v: 'fit', l: 'ملء' }, { v: 'stretch', l: 'تمديد' }, { v: 'orig', l: 'الأصلي' }] },
      { t: 'كمّل من مكانك', s: 'يفتكر مكان التوقف في الأفلام', ic: IC.clock, type: 'switch', k: 'resume', v: true },
      { t: 'واجهة التشغيل', s: 'طريقة جلب المشغّل للبث', ic: IC.cast, type: 'seg', k: 'streamIface', v: 'm3u8',
        opts: [{ v: 'm3u8', l: 'HLS' }, { v: 'ts', l: 'MPEGTS' }] },
      { t: 'المشغّل الافتراضي', s: 'الأصلي أولًا ويرجع للمتصفح لو رفض، أو المتصفح على طول', ic: IC.play, type: 'seg', k: 'player', v: 'native',
        opts: [{ v: 'native', l: 'تلقائي' }, { v: 'browser', l: 'المتصفح' }] }
    ] },

    subs: { title: 'الترجمة', sub: 'الترجمة وحجمها ومكانها', rows: [
      { t: 'الترجمة', s: 'تظهر لما العمل يكون فيه ملف ترجمة من السيرفر', ic: IC.type, type: 'switch', k: 'subs', v: true },
      { t: 'حجم الترجمة', ic: IC.type, type: 'seg', k: 'subSize', v: 'md',
        opts: [{ v: 'sm', l: 'صغير' }, { v: 'md', l: 'عادي' }, { v: 'lg', l: 'كبير' }] },
      { t: 'مكان الترجمة', ic: IC.grid, type: 'seg', k: 'subPos', v: 'bottom',
        opts: [{ v: 'bottom', l: 'تحت' }, { v: 'top', l: 'فوق' }] },
      { t: 'لغة الترجمة', ic: IC.globe, type: 'seg', k: 'subLang', v: 'ar',
        opts: [{ v: 'ar', l: 'عربي' }, { v: 'en', l: 'English' }] }
    ] },

    remote: { title: 'جهاز التحكم', sub: 'الريموت والأزرار', rows: [
    ] },

    parental: { title: 'الرقابة الأبوية', sub: 'القفل وكلمة السر', rows: [
      { t: 'قفل بكلمة سر', s: 'بيحمي المحتوى بكود من ٤ أرقام', ic: IC.lock, type: 'action', act: 'pinlock' },
      { t: 'قفل الأطفال', s: 'يخفي الحساب والإعدادات، والخروج بالكود', ic: IC.lock, type: 'action', act: 'kids' },
      { t: 'تغيير كلمة السر', ic: IC.lock, type: 'action', act: 'pin' },
      { t: 'قفل القنوات', s: 'قنوات تطلب الكود قبل ما تفتح', ic: IC.lock, type: 'action', act: 'chanlock' },
    ] },

    backup: { title: 'النسخ الاحتياطي', sub: 'مكان التوقف والمفضلة بيتنقلوا بالملف', rows: [
      { t: 'تصدير النسخة', s: 'الإعدادات والمفضلة ومكان التوقف في ملف', ic: IC.save, type: 'action', act: 'export' },
      { t: 'استعادة من ملف', s: 'بتدمج الأحدث وماترجّعش المشاهدة لورا', ic: IC.save, type: 'action', act: 'import' },
      { t: 'المزامنة بين الأجهزة', s: 'السيرفر مابيدّيش مكان التوقف، فالنقل بالملف', ic: IC.globe, type: 'info', mark: 'محلي' },
    ] },

    about: { title: 'حول التطبيق', sub: 'الإصدار والتواصل', rows: [
      { t: 'Yasin Play', s: 'بنقرا الإصدار…', ic: IC.info, type: 'info', ver: 1 },
      { t: 'نسخ معلومات النسخة', s: 'الإصدار والبناء — جاهزة للّصق في رسالة', ic: IC.save, type: 'action', act: 'copyver' },
      { t: 'المالك والمطوّر', s: 'أحمد ياسين', ic: IC.users, type: 'info' },
      { t: 'تواصل واتساب', s: 'يفتح محادثة على نفس الرقم', ic: IC.users, type: 'action', act: 'wa' },
      { t: 'اتصال', s: 'يفتح دايلر التليفون', ic: IC.info, type: 'action', act: 'tel' }
    ] },

    advanced: { title: 'متقدم', sub: 'الجهاز والفحص والتسجيل', rows: [
      { t: 'معلومات الجهاز والأداء', ic: IC.info, type: 'info' },
      { t: 'فحص سرعة الاتصال', ic: IC.refresh, type: 'action', act: 'speed' },
      { t: 'فحص القنوات المباشرة', ic: IC.refresh, type: 'action', act: 'checklive' },
      { t: 'سجل الأخطاء', ic: IC.list, type: 'go', go: 'logs' },
      { t: 'تصدير تقرير مشكلة', ic: IC.save, type: 'action', act: 'report' },
      { t: 'مسح الكاش', s: 'بيمسح الملفات المؤقتة بس', ic: IC.refresh, type: 'action', act: 'cache' },
      { t: 'مسح نقط المشاهدة', s: 'بيرجّع «استكمال المشاهدة» فاضي من غير ما يمسح المفضلة', ic: IC.refresh, type: 'action', act: 'clearpos' },
      { t: 'معلومات الشبكة', ic: IC.globe, type: 'go', go: 'net' },
      { t: 'تسجيل الخروج', s: 'تبقى القوائم والمفضلة محفوظة', ic: IC.lock, type: 'action', act: 'logout', danger: true }
    ] },

    wdisplay: { title: 'العرض', sub: 'خط المصحف وشكل الصفحة', rows: [
      { t: 'حجم خط المصحف', ic: IC.type, type: 'seg', k: 'qFont', v: 'md',
        opts: [{ v: 'sm', l: 'صغير' }, { v: 'md', l: 'عادي' }, { v: 'lg', l: 'كبير' }] },
      { t: 'خلفية المصحف', ic: IC.brush, type: 'seg', k: 'qBg', v: 'dark',
        opts: [{ v: 'dark', l: 'غامق' }, { v: 'sepia', l: 'بني فاتح' }] },
      { t: 'أرقام الآيات', s: 'الرقم في دايرة جوه النص', ic: IC.hash, type: 'switch', k: 'qAyahNums', v: true },
      { t: 'وضع ليلي للمصحف', ic: IC.brush, type: 'switch', k: 'qNight', v: true }
    ] },

    wsound: { title: 'الصوت', sub: 'الأذان والتلاوة والتنبيه', rows: [
      { t: 'صوت الأذان', s: 'الأذان يشتغل في وقته', ic: IC.play, type: 'switch', k: 'adhanOn', v: true },
      { t: 'المؤذن', ic: IC.users, type: 'seg', k: 'muadhin', v: 'eg',
        opts: [{ v: 'eg', l: 'الأذان المصري' }, { v: 'haram', l: 'الحرم' }, { v: 'aqsa', l: 'الأقصى' }] },
      { t: 'تنبيه قبل الأذان', ic: IC.clock, type: 'seg', k: 'preAlert', v: '10',
        opts: [{ v: '5', l: '5 دقايق' }, { v: '10', l: '10 دقايق' }, { v: '15', l: '15 دقيقة' }, { v: '0', l: 'مقفول' }] },
      { t: 'صوت التلاوة', s: 'يعمل داخل التطبيق حتى لو كان الجهاز صامتًا', ic: IC.play, type: 'switch', k: 'qAudio', v: true },
      { t: 'اهتزاز مع التنبيه', ic: IC.gear, type: 'switch', k: 'vibrate', v: false }
    ] },

    wnet: { title: 'الشبكة', sub: 'التحميل والتخزين', rows: [
      { t: 'تحميل التلاوات على الجهاز', s: 'تعمل دون إنترنت بعد التحميل', ic: IC.save, type: 'switch', k: 'qDownload', v: true },
      { t: 'جودة الصوت', ic: IC.cast, type: 'seg', k: 'qQuality', v: 'mid',
        opts: [{ v: 'low', l: 'موفّر' }, { v: 'mid', l: 'متوسط' }, { v: 'high', l: 'عالي' }] },
      { t: 'التحميل على Wi-Fi بس', ic: IC.globe, type: 'switch', k: 'wifiOnly', v: true },
      { t: 'مسح الملفات المحملة', s: 'بيمسح التلاوات المحمّلة بس', ic: IC.refresh, type: 'action', act: 'cache' }
    ] },
  };

  /* A control that saves and changes nothing is worse than a control that is
     missing: it tells him the app did something. Only the settings a screen
     actually reads are live; everything else wears the same chip as an
     unfinished screen. */
  var WIRED = { vodSort: 1, showRate: 1, chSort: 1, recent: 1,
    lang: 1, autoplay: 1, quality: 1, resume: 1, subs: 1, subSize: 1, subPos: 1, subLang: 1,
    showNums: 1, numFmt: 1, hideOff: 1, streamIface: 1, aspect: 1, epgHours: 1,
    qFont: 1, qBg: 1, qNight: 1, qAyahNums: 1,
    startAt: 1, showHome: 1, bigNames: 1, liveBadge: 1, nameSize: 1 };
  var WIRED_ACT = { wa: 1, tel: 1, reload: 1, logout: 1, cache: 1, clearpos: 1, copyver: 1, pinlock: 1, pin: 1, kids: 1, chanlock: 1,
    export: 1, import: 1, report: 1, speed: 1, checklive: 1, epg: 1 };
  function actLive(act) {
    if (!act) return false;
    if (act.indexOf('go:') === 0) return true;
    return !!WIRED_ACT[act];
  }
  function keyLive(k) { return !!WIRED[k]; }

  var PAGE = document.body.getAttribute('data-page');
  var def0 = PAGES[PAGE];
  if (!def0) { location.replace('settings.html'); return; }

  $('#st-title').textContent = def0.title;
  $('#st-sub').textContent = def0.sub;

  function rowHTML(r) {
    var h = '', i, key = r.k || '';
    /* the lock row says what the lock is doing right now, not what it could do */
    if (r.act === 'pinlock') {
      var lk = null;
      try { lk = JSON.parse(localStorage.getItem('aytv.lock.v1') || 'null'); } catch (e) { lk = null; }
      var on = !!(lk && lk.on && lk.h), copy = {}, kk;
      for (kk in r) if (r.hasOwnProperty(kk)) copy[kk] = r[kk];
      copy.t = on ? 'قفل بكلمة سر · مفعّل' : 'قفل بكلمة سر';
      copy.s = on ? 'الكود مطلوب عند كل فتح — اضغط لتغييره أو إيقافه' : 'اضغط لضبط كود من ٤ أرقام';
      r = copy;
    }
    var isSwitch = r.type === 'switch', isSeg = r.type === 'seg';
    var tag = (r.type === 'go' || r.type === 'action') ? 'button' : 'div';
    var live = r.soon ? false : ((isSwitch || isSeg) ? keyLive(key) : actLive(r.act || ('go:' + r.go)));
    var soon = live ? '' : ' data-soon="1"';
    h += '<' + tag + ' class="st-row' + (r.type === 'go' || r.type === 'action' ? ' is-tap' : '') +
      (r.danger ? ' is-danger' : '') + (live ? '' : ' is-soon') + '"' +
      (tag === 'button' ? ' type="button" data-act="' + (r.act || ('go:' + r.go)) + '"' : '') +
      (isSwitch ? ' data-k="' + key + '"' : '') + soon + '>' +
      '<span class="st-row-ic">' + svg(r.ic || IC.info) + '</span>' +
      '<span class="st-row-txt"><span class="st-row-t">' + r.t +
      (r.mark ? '<span class="st-soon">' + r.mark + '</span>' : (live ? '' : '<span class="st-soon">غير جاهز بعد</span>')) + '</span>' +
      (r.s ? '<span class="st-row-s"' + (r.ver ? ' data-ver="1"' : '') + '>' + r.s + '</span>' : '') + '</span>';

    if (isSwitch) {
      /* a switch that does nothing is drawn off, never armed */
      var v = live && def(key, r.v);
      h += '<span class="st-sw' + (v ? ' is-on' : '') + '"></span>';
    } else if (isSeg) {
      h += '<span class="st-seg" data-k="' + key + '"' + soon + '>';
      var cur = String(def(key, r.v));
      for (i = 0; i < r.opts.length; i++) {
        /* a control that does nothing shows nothing as chosen */
        h += '<button class="st-seg-b' + (live && String(r.opts[i].v) === cur ? ' is-on' : '') +
          '" type="button" data-v="' + r.opts[i].v + '">' + r.opts[i].l + '</button>';
      }
      h += '</span>';
    } else if (r.type === 'go') {
      h += '<span class="st-arrow"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></span>';
    }
    return h + '</' + tag + '>';
  }

  var body = '';
  for (var i = 0; i < def0.rows.length; i++) body += rowHTML(def0.rows[i]);
  /* inset card, the same shape the settings index uses */
  $('#st-body').innerHTML = '<div class="st-rows-card">' + body + '</div>';
  fillVer();

  /* the account line stays on every settings page, small, under the title */
  if (pl.user) $('#st-sub').textContent = def0.sub;

  on($('#st-back'), 'click', function () {
    if (history.length > 1) history.back(); else location.href = 'settings.html';
  });

  /* «إعادة تحميل القائمة»: asks the panel again and reports what came back.
     Nothing is written unless an answer actually arrived. */
  function reloadList() {
    var pl = window.AYStore ? window.AYStore.active() : null;
    if (!pl || !window.AYData) { window.AYShell.toast('لا توجد قائمة مفتوحة'); return; }
    window.AYShell.toast('جارٍ التحديث…');
    var out = { live: null, vod: null, series: null }, left = 3, failed = 0;
    function done() {
      if (--left) return;
      if (out.live == null && out.vod == null && out.series == null) {
        window.AYShell.toast('تعذّر التحديث من السيرفر');
        return;
      }
      var c = {};
      try { c = JSON.parse(localStorage.getItem('aytv.counts.v1')) || {}; } catch (e) { c = {}; }
      if (out.live != null) c.live = out.live;
      if (out.vod != null) c.vod = out.vod;
      if (out.series != null) c.series = out.series;
      try { localStorage.setItem('aytv.counts.v1', JSON.stringify(c)); } catch (e) {}
      var bits = [];
      if (out.live != null) bits.push(out.live + ' قناة');
      if (out.vod != null) bits.push(out.vod + ' فيلم');
      if (out.series != null) bits.push(out.series + ' مسلسل');
      window.AYShell.toast('تم التحديث: ' + bits.join(' · '));
    }
    window.AYData.live(pl, function (err, list) { out.live = err ? null : (list || []).length; done(); });
    window.AYData.vod(pl, function (err, list) { out.vod = err ? null : (list || []).length; done(); });
    window.AYData.series(pl, function (err, list) { out.series = err ? null : (list || []).length; done(); });
  }

  /* ---- the rows that do real work ---- */
  function dl(name, text) {
    try {
      var b = new Blob([text], { type: 'application/json' });
      var u = URL.createObjectURL(b), a = document.createElement('a');
      a.href = u; a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(u); if (a.parentNode) a.parentNode.removeChild(a); }, 1200);
      return true;
    } catch (e) { return false; }
  }
  function savedKeys() {
    var out = {}, i, k;
    for (i = 0; i < localStorage.length; i++) {
      k = localStorage.key(i);
      if (k && k.indexOf('aytv.') === 0 && k !== 'aytv.devkey.v1') out[k] = localStorage.getItem(k);
    }
    return out;
  }
  /* الإصدار الحقيقي: من build.json اللي بيتولد مع الـdist، مش رقم مكتوب بالإيد */
  var verInfo = null;
  function loadVer(cb) {
    if (verInfo) { cb(verInfo); return; }
    try {
      fetch('build.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); })
        .then(function (j) {
          verInfo = { v: String(j && j.version || ''), b: (j && j.build != null ? String(j.build) : ''), batch: String(j && j.batch || ''), stamp: String(j && j.stamp || '') };
          cb(verInfo);
        }).catch(function () { cb(null); });
    } catch (e) { cb(null); }
  }
  function verLine(v) {
    if (!v) return 'مش عارفين نجيب رقم الإصدار';
    var parts = [];
    if (v.v) parts.push('إصدار ' + v.v);
    if (v.b) parts.push('بناء ' + v.b);
    return parts.join(' · ') || 'مش عارفين نجيب رقم الإصدار';
  }
  function fillVer() {
    var el = $('#st-body [data-ver]');
    if (!el) return;
    loadVer(function (v) {
      var el2 = $('#st-body [data-ver]');
      if (el2) el2.textContent = verLine(v);
    });
  }
  function doCopyVer() {
    loadVer(function (v) {
      var line = 'Yasin Play — ' + verLine(v) + (v && v.batch ? ' · ' + v.batch : '') +
        ' · ' + (navigator.userAgent || '') + ' · ' + new Date().toISOString();
      /* السطر بيظهر في الصف نفسه، يبقى حتى لو النسخ اتمنع المستخدم يقدر
         يحدده وياخده بالإيد */
      var sub = $('#st-body [data-act="copyver"] .st-row-s');
      if (sub) sub.textContent = line;
      var done = function (ok) { if (window.AYShell && window.AYShell.toast) window.AYShell.toast(ok ? 'اتنسخت معلومات النسخة' : 'السطر ظاهر تحت — حدده وانسخه'); };
      /* الأول الحافظة الحديثة، ولو المنع من الصفحة نستخدم الطريقة القديمة
         (مربع مخفي + execCommand) عشان النسخ يشتغل على http كمان */
      var legacy = function () {
        var ok = false;
        try {
          var ta = document.createElement('textarea');
          ta.value = line;
          ta.setAttribute('readonly', 'readonly');
          ta.style.position = 'fixed';
          ta.style.top = '-1000px';
          document.body.appendChild(ta);
          ta.select();
          ok = document.execCommand && document.execCommand('copy');
          document.body.removeChild(ta);
        } catch (e) { ok = false; }
        done(!!ok);
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(line).then(function () { done(true); }, legacy);
          return;
        }
      } catch (e) {}
      legacy();
    });
  }

  function doExport() {
    var data = { app: 'Yasin Play', kind: 'backup', ts: new Date().toISOString(), keys: savedKeys() };
    window.AYShell.toast(dl('yasin-play-backup-' + Date.now() + '.json', JSON.stringify(data, null, 1))
      ? 'تم التصدير: الإعدادات والمفضلة ومكان التوقف' : 'التصدير مش متاح على الجهاز ده');
  }

  /* الاسترجاع بيدمج مكان التوقف بالأحدث: جهاز تاني مايبقىش يرجّع المشاهدة لورا */
  function mergePos(cur, add) {
    var a = null, b = null;
    try { a = JSON.parse(cur || '{}') || {}; } catch (e) { a = {}; }
    try { b = JSON.parse(add || '{}') || {}; } catch (e) { b = {}; }
    var k;
    for (k in b) {
      if (!b.hasOwnProperty(k)) continue;
      if (!a[k] || Number(b[k].ts || 0) > Number(a[k].ts || 0)) a[k] = b[k];
    }
    return JSON.stringify(a);
  }
  /* المفضلة بتتجمع مش بتتبدّل */
  function mergeIds(cur, add) {
    var out = [], seen = {}, a = [], b = [], i;
    try { a = JSON.parse(cur || '[]') || []; } catch (e) { a = []; }
    try { b = JSON.parse(add || '[]') || []; } catch (e) { b = []; }
    if (!Array.isArray(a)) a = [];
    if (!Array.isArray(b)) b = [];
    for (i = 0; i < b.length; i++) if (!seen[String(b[i])]) { seen[String(b[i])] = 1; out.push(b[i]); }
    for (i = 0; i < a.length; i++) if (!seen[String(a[i])]) { seen[String(a[i])] = 1; out.push(a[i]); }
    return JSON.stringify(out);
  }
  function doImport() {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    /* في الصفحة مش مرمي: من غير كده بعض المتصفحات والتلفزيونات مابتفتحش منتقي الملفات */
    inp.style.display = 'none';
    document.body.appendChild(inp);
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        var o = null;
        try { o = JSON.parse(String(rd.result)); } catch (e) { o = null; }
        if (!o || !o.keys) { window.AYShell.toast('الملف مش ملف إعدادات'); return; }
        var n = 0, k;
        for (k in o.keys) {
          if (!o.keys.hasOwnProperty(k) || k.indexOf('aytv.') !== 0) continue;
          try {
            var v = o.keys[k];
            if (k.indexOf('aytv.pos.v1') === 0) v = mergePos(localStorage.getItem(k), v);
            else if (k.indexOf('aytv.fav.') === 0) v = mergeIds(localStorage.getItem(k), v);
            localStorage.setItem(k, v);
            n++;
          } catch (e) {}
        }
        window.AYShell.toast(n ? 'تم الاسترجاع — ' + String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(Number(d)); }) + ' حاجة' : 'الملف فاضي');
        if (n) setTimeout(function () { location.reload(); }, 900);
      };
      rd.readAsText(f);
      setTimeout(function () { try { inp.parentNode.removeChild(inp); } catch (e) {} }, 60000);
    };
    inp.click();
  }
  function doReport() {
    var pl = window.AYStore ? window.AYStore.active() : null;
    var rep = {
      app: 'Yasin Play', kind: 'report', ts: new Date().toISOString(),
      build: (window.AY_BUILD || ''), ua: navigator.userAgent,
      screen: { w: screen.width, h: screen.height, dpr: window.devicePixelRatio || 1 },
      host: pl ? pl.host : '', user: pl && pl.user ? (String(pl.user).slice(0, 2) + '•••') : '', type: pl ? pl.type : '',
      settings: (function () { try { return JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}'); } catch (e) { return {}; } })(),
      lock: (function () { try { var l = JSON.parse(localStorage.getItem('aytv.lock.v1') || 'null'); return l ? { on: !!l.on } : null; } catch (e) { return null; } })(),
      exit: (function () { try { return (window.AYExit && window.AYExit.log) ? window.AYExit.log() : null; } catch (e) { return null; } })()
    };
    /* التنقيح: أي ظهور حرفي لليوزر أو الباسورد بيتشال من التقرير */
    var _txt = JSON.stringify(rep, null, 1);
    try {
      var _items = (window.AYStore && window.AYStore.list) ? (window.AYStore.list() || []) : [];
      for (var _i = 0; _i < _items.length; _i++) {
        var _pl = _items[_i] || {};
        var _u = String(_pl.user || ''), _p = '';
        try { _p = String(window.AYStore.password(_pl.id) || ''); } catch (e) { _p = ''; }
        if (_u) _txt = _txt.split(_u).join(_u.slice(0, 2) + '•••');
        if (_p) _txt = _txt.split(_p).join('•••');
      }
    } catch (e) {}
    window.AYShell.toast(dl('yasin-play-report-' + Date.now() + '.json', _txt)
      ? 'تم تصدير التقرير' : 'التصدير مش متاح على الجهاز ده');
  }
  function doSpeed() {
    var pl = window.AYStore ? window.AYStore.active() : null;
    if (!pl || !window.AYData || !window.AYData.api) { window.AYShell.toast('محتاج قائمة أول'); return; }
    window.AYShell.toast('بجرب الاتصال...');
    var t0 = Date.now();
    window.AYData.api(pl, 'get_live_categories', function (err) {
      var ms = Date.now() - t0;
      window.AYShell.toast(err ? 'الاتصال فشل بعد ' + ms + ' مللي' : 'السيرفر رد في ' + ms + ' مللي');
    }, { priority: true, budget: 'play', tries: 1 });
  }
  function doCheckLive() {
    var pl = window.AYStore ? window.AYStore.active() : null;
    if (!pl || !window.AYData || !window.AYData.live) { window.AYShell.toast('محتاج قائمة أول'); return; }
    window.AYShell.toast('بفحص القنوات...');
    window.AYData.live(pl, function (err, list) {
      window.AYShell.toast(err ? 'الفحص فشل' : 'القنوات: ' + ((list || []).length));
    });
  }
  function doEpg() {
    try { localStorage.removeItem('aytv.epg.v1'); } catch (e) {}
    window.AYShell.toast('تم تحديث الجدول');
    setTimeout(function () { location.reload(); }, 700);
  }

  on($('#st-body'), 'click', function (e) {
    var t = e.target;
    /* an unfinished control says so and changes nothing */
    var so = t;
    while (so && so !== this && !(so.getAttribute && so.getAttribute('data-soon'))) so = so.parentNode;
    if (so && so !== this) { window.AYShell.toast('غير جاهز بعد'); return; }
    /* segmented control */
    var seg = t.closest ? t.closest('.st-seg') : null;
    if (seg) {
      var b = t.closest('.st-seg-b');
      if (!b) return;
      var k = seg.getAttribute('data-k');
      state[k] = b.getAttribute('data-v');
      save(k, state[k]);
      var kids = seg.querySelectorAll('.st-seg-b'), j;
      for (j = 0; j < kids.length; j++) kids[j].classList.toggle('is-on', kids[j] === b);
      window.AYShell.toast('تم الحفظ');
      return;
    }
    /* switch row */
    var row = t.closest ? t.closest('.st-row') : null;
    if (!row) return;
    var sw = row.querySelector('.st-sw');
    if (sw) {
      var key = row.getAttribute('data-k');
      state[key] = !state[key];
      save(key, state[key]);
      sw.classList.toggle('is-on', !!state[key]);
      window.AYShell.toast(state[key] ? 'تم التشغيل' : 'تم الإيقاف');
      return;
    }
    /* plain buttons */
    var act = row.getAttribute('data-act');
    if (!act) return;
    if (act.indexOf('go:') === 0) {
      var target = act.slice(3);
      var paths = { catlist: 'settings.html', people: 'settings.html', sections: 'st-channels.html',
        films: 'films.html', logs: 'st-advanced.html', net: 'st-advanced.html' };
      location.href = paths[target] || 'settings.html';
      return;
    }
    if (act === 'reload') { reloadList(); return; }
    if (act === 'logout') {
      /* the lists and favourites stay; only the session goes */
      try { if (window.AYStore && window.AYStore.signOut) window.AYStore.signOut(); } catch (e) {}
      location.replace('index.html');
      return;
    }
    if (act === 'cache') {
      /* the temporary files: the cached counts and the timing record. Settings,
         playlists and favourites are never touched by this. */
      try { localStorage.removeItem('aytv.counts.v1'); } catch (e) {}
      try { localStorage.removeItem('aytv.perf.v1'); } catch (e) {}
      var cleaned = function () { window.AYShell.toast('تم مسح الملفات المؤقتة'); };
      if (window.caches && caches.keys) {
        caches.keys().then(function (ks) {
          return Promise.all(ks.map(function (k) { return caches.delete(k); }));
        }).then(cleaned, cleaned);
      } else cleaned();
      return;
    }
    if (act === 'clearpos') {
      /* نقط التوقف بس: المفضلة والقوائم والإعدادات ماتتلمسش */
      try { localStorage.removeItem('aytv.pos.v1'); } catch (e) {}
      try { localStorage.removeItem('aytv.now.v1'); } catch (e) {}
      if (window.AYShell && window.AYShell.toast) window.AYShell.toast('اتمسحت نقط المشاهدة');
      return;
    }
    if (act === 'copyver') { doCopyVer(); return; }
    if (act === 'export') { doExport(); return; }
    if (act === 'import') { doImport(); return; }
    if (act === 'report') { doReport(); return; }
    if (act === 'speed') { doSpeed(); return; }
    if (act === 'checklive') { doCheckLive(); return; }
    if (act === 'epg') { doEpg(); return; }
    if (act === 'pinlock') {
      var lk0 = null;
      try { lk0 = JSON.parse(localStorage.getItem('aytv.lock.v1') || 'null'); } catch (e) { lk0 = null; }
      location.href = (lk0 && lk0.on && lk0.h) ? 'lock.html?off=1' : 'lock.html?set=1';
      return;
    }
    if (act === 'pin') { location.href = 'lock.html?set=1&change=1'; return; }
    if (act === 'chanlock') { location.href = 'chanlock.html'; return; }
    if (act === 'kids') {
      var kk = window.AYKids;
      if (kk && kk.on()) { location.href = 'lock.html?kids=off&next=settings.html'; return; }
      var lk2 = null;
      try { lk2 = JSON.parse(localStorage.getItem('aytv.lock.v1') || 'null'); } catch (e) { lk2 = null; }
      if (!(lk2 && lk2.on && lk2.h)) {
        /* مفيش كود لسّة: القفل بيتكلم بالكود، فنضبطه الأول */
        window.AYShell.toast('اضبط كود التطبيق الأول من «قفل بكلمة سر»، وبعدين قفل الأطفال هيشتغل');
        location.href = 'lock.html?set=1';
        return;
      }
      location.href = 'lock.html?kids=on&next=settings.html';
      return;
    }
    if (act === 'wa') { location.href = 'https://wa.me/201067345171'; return; }
    if (act === 'tel') { location.href = 'tel:+201067345171'; return; }
    window.AYShell.toast('غير جاهز بعد');
  });
})();
