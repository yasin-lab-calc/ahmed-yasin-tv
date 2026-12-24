/* Yasin Player - login screen.
   ES5 on purpose (old Android WebViews). No layout is created or measured in
   JS: every element exists in the HTML from the first frame with a fixed
   height, so nothing moves when the keyboard opens or content arrives. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var STR = {
    ar: {
      owner: 'أحمد ياسين',
      feats: ['قنوات مباشرة وأفلام ومسلسلات من اشتراكك.',
        'تبقى بياناتك على جهازك.',
        'شغال على التابلت والتليفزيون والموبايل.'],
      qrHead: 'أو امسح الرمز بالموبايل',
      qrNoteLan: 'الربط من الموبايل — نفس شبكة الواي فاي',
      qrNotePublic: 'امسح الرمز — يفتح فورم الإضافة على الموبايل',
      paste: 'لصق',
      show: 'إظهار',
      hide: 'إخفاء',
      test: 'اختبار الاتصال',
      tabs: ['Xtream', 'M3U', 'هاتفك', 'تلفاز', 'ماك', 'ملف'],
      fPick: 'اختيار ملف من الجهاز',
      fHint: 'اقبل ملف قائمة (m3u أو m3u8) أو ملف بيانات اشتراك بصيغة JSON. الملف بيتقرأ على جهازك ومش بيتبعت لأي حتة.',
      fName: 'اسم القائمة (اختياري)',
      eFile: 'الملف ده مش قائمة ولا بيانات اشتراك. جرّب ملف m3u أو m3u8 أو JSON.',
      eFileBig: 'الملف كبير أكتر من مساحة الجهاز. جرّب ملف أصغر.',
      fRead: 'بنقرا الملف…',
      macPortal: 'رابط البوابة',
      macAddr: 'عنوان الماك',
      macHint: 'بنجرّب على البوابة، ولو البوابة ما قبلتش التفعيل بالماك بنقولك على طول.',
      macName: 'اسم القائمة (اختياري)',
      macGen: 'كود جهازي',
      macGenOk: 'ده كود جهازك الثابت. ابعته للمزوّد يفعّله، وبعدها ادخل بيه.',
      macGenCopy: 'الكود اتنسخ',
      eMacPortal: 'اكتب رابط البوابة زي ما الموزّع بعتهالك.',
      eMacAddr: 'عنوان الماك 12 خانة بالحروف والأرقام، زي 00:1A:79:00:00:00.',
      eMacNo: 'البوابة ما قبلتش التفعيل بالماك. التفعيل بالماك محتاج السيرفر يدعمه — جرّب تاب Xtream ببيانات الدخول.',
      nameOpt: 'اسم القائمة (اختياري)',
      host: 'رابط السيرفر',
      hostHint: 'مثال: <bdi dir="ltr">http://example.com:8080</bdi>',
      user: 'اسم المستخدم',
      pass: 'كلمة المرور',
      m3uUrl: 'رابط M3U / M3U8',
      xmltv: 'تفعيل XMLTV',
      epg: 'رابط دليل البرامج (XMLTV)',
      tvCode: 'رمز التلفاز (9 حروف)',
      cancel: 'إلغاء',
      go: 'دخول',
      refresh: 'تحديث الرمز',
      link: 'ربط',
      steps: [
        'افتح الكاميرا أو قارئ الرمز على هاتفك.',
        'صوّر الرمز الظاهر على الشاشة.',
        'اكتب بيانات الاشتراك في الصفحة التي ستُفتح.',
        'اضغط «حفظ وتصدير إلى الشاشة».'
      ],
      eHost: 'اكتب رابط السيرفر',
      eHostBad: 'عنوان السيرفر غير صحيح. اكتبه بالشكل http://example.com:8080',
      ePortHint: 'لو سيرفرك على منفذ معين، اكتبه بعد النقطتين، مثال: <bdi dir="ltr">:8080</bdi>',
      eServer: 'السيرفر ردّ بخطأ. تحقّق من العنوان والمنفذ ثم حاول مرة أخرى.',
      eUser: 'اكتب اسم المستخدم',
      ePass: 'اكتب كلمة المرور',
      eM3u: 'اكتب رابط M3U',
      eTv: 'رمز التلفاز 9 حروف',
      eSelf: 'هذا رمز هذا الجهاز.',
      ePair: 'الربط بين تلفازين يحتاج سيرفر الربط.',
      connecting: 'بنتصل بالسيرفر…',
      ok: 'تم. حُفظت القائمة على الجهاز.',
      eAuth: 'بيانات الدخول غير صحيحة. تحقّق من السيرفر واسم المستخدم وكلمة المرور.',
      eNet: 'مفيش اتصال بالسيرفر. اتأكد من الرابط والشبكة.',
      eM3uEmpty: 'لم يُرجع الرابط أي قنوات.',
      note: 'بياناتك بتتحفظ على جهازك، ومش بتتبعت لأي حتة غير سيرفرك.',
      brandLine: 'مشغّل IPTV ببيانات اشتراكك على جميع أجهزتك.',
      cleared: 'تم المسح.',
      pairGot: 'القائمة وصلت من الموبايل واتحفظت.'
    },
    en: {
      owner: 'Ahmed Yasin',
      feats: ['Live channels, films and series from your own subscription.',
        'Your details stay on your device.',
        'Works on tablet, TV and phone.'],
      qrHead: 'Or scan the code with your phone',
      qrNoteLan: 'Pairing from your phone — same Wi-Fi network',
      qrNotePublic: 'Scan the code — the add form opens on your phone',
      paste: 'Paste',
      show: 'Show',
      hide: 'Hide',
      test: 'Test connection',
      tabs: ['Xtream', 'M3U', 'Phone', 'TV', 'MAC', 'File'],
      fPick: 'Choose a file from this device',
      fHint: 'A playlist file (m3u or m3u8) or a JSON subscription file. It is read on your device and never uploaded.',
      fName: 'Playlist name (optional)',
      eFile: 'That file is neither a playlist nor subscription data. Try an m3u, m3u8 or JSON file.',
      eFileBig: 'The file is bigger than the device storage allows. Try a smaller one.',
      fRead: 'Reading the file…',
      macPortal: 'Portal address',
      macAddr: 'MAC address',
      macHint: 'We try it on your portal; if the portal does not accept MAC activation we say so.',
      macName: 'Playlist name (optional)',
      eMacPortal: 'Enter the portal address your reseller gave you.',
      eMacAddr: 'A MAC address is 12 hex characters, like 00:1A:79:00:00:00.',
      eMacNo: 'The portal did not accept MAC activation. That needs a server that supports it — use the Xtream tab with your login.',
      nameOpt: 'Playlist name (optional)',
      host: 'Server URL',
      hostHint: 'Example: <bdi dir="ltr">http://example.com:8080</bdi>',
      user: 'Username',
      pass: 'Password',
      m3uUrl: 'M3U / M3U8 URL',
      xmltv: 'Enable XMLTV',
      epg: 'EPG (XMLTV) URL',
      tvCode: 'TV code (9 letters)',
      cancel: 'Cancel',
      go: 'Sign in',
      refresh: 'Refresh code',
      link: 'Link',
      steps: [
        'Open the camera or a QR reader on your phone.',
        'Point it at the code on this screen.',
        'Fill in your subscription on the page that opens.',
        'Tap "Save and send to screen".'
      ],
      eHost: 'Enter the server URL',
      eHostBad: 'The server address is not valid. Use the form http://example.com:8080',
      ePortHint: 'If your server runs on a port, type it after the colon, for example <bdi dir="ltr">:8080</bdi>',
      eServer: 'The server answered with an error. Check the address and port, then try again.',
      eUser: 'Enter the username',
      ePass: 'Enter the password',
      eM3u: 'Enter the M3U URL',
      eTv: 'The TV code is 9 letters',
      eSelf: 'That is this device\'s own code.',
      ePair: 'TV-to-TV linking needs the pairing relay.',
      connecting: 'Connecting to the server…',
      ok: 'Done. The playlist is saved on this device.',
      eAuth: 'Wrong details. Check the server, username and password.',
      eNet: 'No connection to the server. Check the URL and the network.',
      eM3uEmpty: 'That URL came back with no channels.',
      note: 'Your details stay on this device and go only to your own server.',
      brandLine: 'An IPTV player for your own subscription, on all your devices.',
      cleared: 'Cleared.',
      macGen: 'Device code',
      macGenOk: 'This is your fixed device code. Send it to your provider to activate it, then sign in with it.',
      macGenCopy: 'Code copied',
      pairGot: 'The playlist arrived from your phone and was saved.'
    }
  };

  /* ?add=1 opens this form to add a second playlist from the playlists panel;
     cancel then returns to the app instead of clearing the form */
  var ADD = /[?&]add=1/.test(location.search);
  /* اللغة المحفوظة بتتقرا من أول فتحة: الصفحة دي مش بتحمّل الشِل، فكانت
     بتفتح عربي كل مرة حتى لو المستخدم اختار إنجليزي */
  var lang = (function () {
    try {
      var st = JSON.parse(localStorage.getItem('aytv.settings.v1') || '{}') || {};
      return String(st.lang || 'ar') === 'en' ? 'en' : 'ar';
    } catch (e) { return 'ar'; }
  })();
  var tab = 'xtream';
  var busy = false;

  /* المساعد المشترك (src/i18n.js) هو المسؤول عن fallback الترجمة وكتابة
     النص؛ لو الملف ماوصلش لأي سبب، ده نفس المنطق محليًا */
  function t(k) {
    if (window.AYI18n) return AYI18n.t(STR[lang], k) || AYI18n.t(STR.ar, k);
    var v = STR[lang] && STR[lang][k];
    if (v === undefined || v === null || v === '') v = STR.ar[k];
    return v === undefined || v === null ? '' : v;
  }
  function setTxt(el, v) {
    if (window.AYI18n) { AYI18n.setTxt(el, v); return; }
    if (!el || v === undefined || v === null || v === '') return;
    el.textContent = v;
  }

  var PANEL = { xtream: 'p-xtream', m3u: 'p-m3u', phone: 'p-phone', tv: 'p-tv', mac: 'p-mac', file: 'p-file' };
  var STATUS = { xtream: 'st-xtream', m3u: 'st-m3u', phone: 'st-phone', tv: 'st-tv' };

  /* ---------- language ---------- */
  function applyLang() {
    var s = STR[lang];
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
    try { document.body.classList.toggle('is-en', lang === 'en'); } catch (e) {}
    var _ow = $('#owner'); if (_ow) _ow.textContent = s.owner;
    $('#lang').textContent = lang === 'ar' ? 'EN' : 'ع';
    $$('.tab').forEach(function (b, i) { b.textContent = s.tabs[i]; });
    $('#l-x-name').textContent = s.nameOpt;
    $('#l-m-name').textContent = s.nameOpt;
    $('#l-x-host').textContent = s.host;
    $('#h-x-host').innerHTML = s.hostHint;
    $('#l-x-user').textContent = s.user;
    $('#l-x-pass').textContent = s.pass;
    $('#l-m-url').textContent = s.m3uUrl;
    $('#l-m-xmltv').textContent = s.xmltv;
    $('#l-m-epg').textContent = s.epg;
    $('#l-t-code').textContent = s.tvCode;
    $('#btn-cancel').textContent = s.cancel;
    var labels = { xtream: s.go, m3u: s.go, phone: s.refresh, tv: s.link, mac: s.go, file: s.go };
    if (s.fPick) {
      $('#l-f-pick').textContent = s.fPick;
      $('#h-f-input').textContent = s.fHint;
      $('#l-f-name').textContent = s.fName;
    }
    if (s.macPortal) {
      $('#l-mac-portal').textContent = s.macPortal;
      $('#l-mac-addr').textContent = s.macAddr;
      $('#h-mac-addr').textContent = s.macHint;
      $('#l-mac-name').textContent = s.macName;
      if ($('#mac-gen')) $('#mac-gen').textContent = s.macGen;
    }
    $('#btn-go').textContent = labels[tab];
    $$('.steps li').forEach(function (li, i) { li.textContent = s.steps[i]; });
    $('#note').textContent = s.note;
    $('#foot-line').textContent = s.brandLine;
    /* الميزات التلاتة جانب اللوجو */
    var feats = document.querySelectorAll('#brand-feats li');
    var featsAr = t('feats');
    if (feats.length && featsAr && featsAr.length) {
      for (var fi = 0; fi < feats.length && fi < featsAr.length; fi++) setTxt(feats[fi], featsAr[fi]);
    }
    /* بلوك الـQR الجانب الفورم */
    setTxt($('#h-qr-side'), t('qrHead'));
    var pasteBtns = document.querySelectorAll('[data-paste]');
    for (var pi = 0; pi < pasteBtns.length; pi++) {
      setTxt(pasteBtns[pi], t('paste'));
      if (t('paste')) pasteBtns[pi].setAttribute('aria-label', t('paste'));
    }
    var eyeB = $('#x-pass-eye');
    if (eyeB) {
      var eyeWord = ($('#x-pass') && $('#x-pass').type === 'password') ? t('show') : t('hide');
      setTxt(eyeB, eyeWord);
      if (eyeWord) eyeB.setAttribute('aria-label', eyeWord);
    }
    setTxt($('#x-test-btn'), t('test'));
    /* ملاحظة الـQR بتتكتب في drawCodes، فبنعيد رسمها باللغة الجديدة */
    try { drawCodes(); } catch (e) {}
    if (lang === 'en') document.body.dir = 'ltr'; else document.body.dir = 'rtl';
    /* قلب الاتجاه بيغيّر مكان عمود الفورم، فالسطر والأزرار (اللي بياخدوا
       مكانه بالقياس) لازم يتحسبوا من جديد بعد القلب — قبل كده كانوا بيفضلوا
       على إزاحة قديمة فتطلع برة الشاشة على الديسكتوب */
    try { fitActions(); } catch (e) {}
  }

  /* ---------- tabs ---------- */
  function setTab(name) {
    tab = name;
    Object.keys(PANEL).forEach(function (k) {
      var p = document.getElementById(PANEL[k]);
      var b = document.querySelector('.tab[data-tab="' + k + '"]');
      var on_ = k === name;
      if (p) { p.hidden = !on_; p.className = 'card panel' + (on_ ? ' is-on' : ''); }
      if (b) {
        b.className = 'tab' + (on_ ? ' is-on' : '');
        b.setAttribute('aria-selected', on_ ? 'true' : 'false');
        b.tabIndex = on_ ? 0 : -1;
      }
    });
    $('#btn-go').textContent = { xtream: t('go'), m3u: t('go'), phone: t('refresh'), tv: t('link'), mac: t('go'), file: t('go') }[name];
    var panel = $('#panels');
    if (panel) panel.scrollTop = 0;
    if (name === 'phone' || name === 'tv') drawCodes();
  }

  var LOGKEY = 'aytv.log.v1';
  function logEvent(ev, data) {
    try {
      var raw = localStorage.getItem(LOGKEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (!(arr instanceof Array)) arr = [];
      arr.push({ t: new Date().toISOString(), ev: ev, d: data || null });
      while (arr.length > 40) arr.shift();
      localStorage.setItem(LOGKEY, JSON.stringify(arr));
    } catch (e) {}
    try { if (window.console) console.info('[aytv]', ev, data); } catch (e) {}
  }
  window.AYLog = { read: function () { try { return JSON.parse(localStorage.getItem(LOGKEY) || '[]'); } catch (e) { return []; } },
                   clear: function () { try { localStorage.removeItem(LOGKEY); } catch (e) {} } };

  function setStatus(kind, text) {
    var el = document.getElementById(STATUS[tab]);
    if (!el) return;
    el.innerHTML = text || '';
    el.className = 'status' + (kind ? ' ' + kind : '');
  }

  /* ---------- helpers ---------- */
  /* Arabic-Indic digits and a full-width colon are common on an Arabic keyboard:
     turn them into ASCII so "host:8080" works. The port is never stripped. */
  var AR_D = '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669';
  var FA_D = '\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9';
  function asciiDigits(v) {
    return String(v).replace(/[\u0660-\u0669]/g, function (d) { return String(AR_D.indexOf(d)); })
                    .replace(/[\u06f0-\u06f9]/g, function (d) { return String(FA_D.indexOf(d)); })
                    .replace(/[\uff1a\ufe55]/g, ':');
  }

  var HOST_RE = /^https?:\/\/(?:\[[0-9a-f:.]+\]|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*)(?::(\d{1,5}))?(?:\/[\x21-\x7e]*)?$/i;

  function normServer(v) {
    v = asciiDigits(v || '').trim().replace(/\s+/g, '');
    if (!v) return '';
    if (!/^https?:\/\//i.test(v)) v = 'http://' + v;
    return v.replace(/\/+$/, '');
  }

  function hostProblem(host) {
    if (!HOST_RE.test(host)) return 'shape';
    var m = host.match(/^https?:\/\/[^\/]*?:(\d{1,5})(?:\/|$)/i);
    if (m && (parseInt(m[1], 10) < 1 || parseInt(m[1], 10) > 65535)) return 'port';
    return '';
  }

  function req(url, cb) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.timeout = 15000;
    xhr.onload = function () {
      if (xhr.status >= 200 && xhr.status < 300) cb(null, xhr.responseText);
      else cb({ status: xhr.status }, null);
    };
    xhr.onerror = function () { cb({ status: 0 }, null); };
    xhr.ontimeout = function () { cb({ status: 0 }, null); };
    xhr.send();
  }

  function setBusy(b) {
    busy = b;
    $('#btn-go').disabled = b;
    $('#btn-cancel').disabled = b;
  }

  /* ---------- QR ----------
     The QR always carries a real, openable link to the pairing page, never the
     bare code. The APK supplies the address through window.YasinPair.url; a
     plain browser falls back to the address this page was served from. */
  function pairBase() {
    var b = '';
    var B = window.YasinPair;
    try {
      if (B) {
        if (typeof B.url === 'function') b = B.url() || '';
        else if (typeof B.url === 'string') b = B.url;
        if (!b && typeof B.link === 'string') b = B.link;
        else if (!b && typeof B.link === 'function') b = B.link() || '';
      }
    } catch (e) { b = ''; }
    if (!b && /^https?:$/.test(location.protocol)) {
      b = location.origin + location.pathname.replace(/[^\/]*$/, '') + 'pair/';
    }
    return String(b || '').replace(/\/+$/, '') + '/';
  }

  function drawCodes() {
    var code = window.AYStore ? window.AYStore.deviceCode() : 'ABCDEFGHJ';
    var bridge = pairBridge();
    var base = pairBase();
    /* اللينك: جلسة الـWorker لو موجودة، وإلا مسار الـPairServer المحلي.
       على الويب من غير جلسة مابنعرضش لينك وهمي — المسار اليدوي شغال */
    var link = pairLink || (bridge && base ? base + '?code=' + encodeURIComponent(code) : '');
    var note = '';
    if (!link) {
      note = lang === 'en' ? 'Direct pairing needs the app on the same Wi-Fi network. Use the manual path for now.' : 'الربط المباشر يحتاج نسخة التطبيق على نفس شبكة الواي فاي. استخدم المسار اليدوي الآن.';
    } else if (!bridge) {
      /* اللينك اللي على النت بيفتح من أي جهاز: جملة «نفس الشبكة» كانت غلط
         معاه. بنقولها بس لو العنوان عنوان شبكة محلية */
      /* الجلسة السحابية بتفتح من أي نت، فالحكم على اللينك نفسه مش على عنوان الصفحة */
      var lanOnly = /^https?:\/\/(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.|127\.|localhost)/i.test(String(pairLink || base || ''));
      note = lanOnly
        ? (lang === 'en' ? 'Direct pairing needs the app on the same Wi-Fi network. You can type the address shown in the phone browser, or use the manual path.' : 'الربط المباشر يحتاج نسخة التطبيق على نفس شبكة الواي فاي. يمكنك كتابة العنوان الظاهر في متصفح الهاتف، أو استخدام المسار اليدوي.')
        : (lang === 'en' ? 'Open the link from any device — nothing needs the same network.' : 'افتح اللينك من أي جهاز — مفيش حاجة محتاجة نفس الشبكة.');
    }
    ['phone', 'tv', 'add'].forEach(function (id) {
      var box = document.getElementById('qr-' + id);
      /* التابين بيعملوا حاجتين مختلفين: هاتفك = امسح الرمز، تلفاز = اكتب
         الكود اللي على الشاشة التانية. فمربع الرمز في تاب التلفاز مالوش لازمة */
      if (id === 'tv' && box && box.parentNode) { box.parentNode.style.display = 'none'; }
      var lnk = document.getElementById('link-' + id);
      var nt = document.getElementById('note-' + id);
      /* تلفاز = إدخال كود بس، فسطر اللينك مايتطبعش فيه (هو في «هاتفك») */
      if (id === 'tv' && lnk) { lnk.textContent = ''; lnk.style.display = 'none'; }
      else if (lnk) lnk.textContent = link;
      /* الـQR جانب الفورم: أحمد عايز الاتنين مع بعض — اللي يكتب يكتب، واللي
         يمسح يمسح. بيظهر على الشاشات الكبيرة بس، لأن الموبايل هو اللي بيمسح */
      if (id === 'add') {
        var side = document.getElementById('qr-side');
        var codeEl = document.getElementById('code-add');
        var ntA = document.getElementById('note-add');
        /* في فرع الويب الكود مابيتكتبش في أي مكان — الموبايل بيمسح الرمز وبس،
           فعرضه كان بيوهم إن حد لازم يكتبه */
        if (codeEl) {
          codeEl.textContent = pairLink ? '' : code;
          codeEl.style.display = pairLink ? 'none' : '';
        }
        /* سطر واحد جانب الفورم: الشرح الطويل بيكبّر البلوك ويزحم الشاشة */
        if (ntA) {
          ntA.textContent = lanOnly ? t('qrNoteLan') : t('qrNotePublic');
        }
        if (side) side.hidden = !link;
      }
      if (nt && id !== 'add') nt.textContent = note;
      if (!box) return;
      if (!link) { box.innerHTML = ''; box.style.display = 'none'; return; }
      box.style.display = '';
      if (!window.qrcode) return;
      try {
        var qr = window.qrcode(0, 'M');
        qr.addData(link);
        qr.make();
        box.innerHTML = qr.createSvgTag({ cellSize: (id === 'add' ? 3 : 4), margin: 0, scalable: true });
      } catch (e) {}
    });
  }

  /* ---------- استقبال قائمة الموبايل (الاقتران) ----------
     الموبايل بيبعت القائمة على POST /api/pair بالكود، والشاشة بتسأل بنفس
     الكود على GET /api/pair?code=… — لو فيه قائمة مستنية بتتحفظ هنا وتظهر
     في القائمة على طول. السؤال كل ٤ ثواني، وبيقف أول ما يحصل خطأ متكرر. */
  var PAIR_WORKER = 'https://yasin-play-qr.yasinplaytv.workers.dev';
  var PAIR_SESSION_MS = 300000;   /* الجلسة ٣٠٠ ثانية على الـWorker */
  var pairLink = '';              /* اللينك اللي بيتحول لـQR */
  var pairTimer = null, pairBusy = false, pairDone = '', pairTries = 0, pairHard = 0, pairSoft = 0;
  var pairSession = null;         /* {sid, token, t0} — جلسة الـWorker */
  var PAIR_MAX_TRIES = 45;

  function pairBridge() {
    try { return !!(window.YasinPair && (window.YasinPair.url || window.YasinPair.link)); } catch (e) { return false; }
  }
  /* عنوان الـPairServer المحلي جوه تطبيق الأندرويد */
  function pairApiBase() {
    var b = '';
    try {
      var B = window.YasinPair;
      if (B) {
        if (typeof B.url === 'function') b = B.url() || '';
        else if (typeof B.url === 'string') b = B.url;
        if (!b && typeof B.link === 'string') b = B.link;
        else if (!b && typeof B.link === 'function') b = B.link() || '';
      }
    } catch (e) { b = ''; }
    b = String(b || '').replace(/\/+$/, '');
    if (/^https?:\/\//i.test(b)) return b;
    if (/^https?:$/.test(location.protocol)) return location.origin;
    return '';
  }
  function pairStop() {
    if (pairTimer) { clearInterval(pairTimer); pairTimer = null; }
  }
  function pairSave(pl, code) {
    if (!pl || typeof pl !== 'object') return false;
    var host = pl.host || pl.m3u || pl.url || '';
    if (!host) return false;
    pairDone = code || 'web';
    pairStop();
    try {
      window.AYStore.save({
        type: pl.type === 'm3u' ? 'm3u' : 'xtream',
        name: pl.name || host.replace(/^https?:\/\//, ''),
        /* الـWorker بيرجّع username/password، والمسار المحلي user/pass —
           قائمة من غير بيانات دخول مش بتشغّل ولا قناة */
        host: host,
        user: pl.user || pl.username || '',
        pass: pl.pass || pl.password || '',
        epg: pl.epg || ''
      });
    } catch (e0) { return false; }
    /* شاشة الإضافة مابتحمّلش shell.js، فالتوست هنا لوحده لو AYShell مش موجود */
    try {
      var msg = t('pairGot');
      if (msg) {
        if (window.AYShell && AYShell.toast) AYShell.toast(msg);
        else {
          var d = document.createElement('div');
          d.className = 'toast is-on';
          d.textContent = msg;
          d.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#1b1b1f;color:#f5e6c8;border:1px solid rgba(212,175,55,.5);border-radius:12px;padding:10px 16px;font:600 14px/1.5 system-ui,Tahoma,sans-serif;z-index:9999;box-shadow:0 8px 24px rgba(0,0,0,.45);max-width:90vw;text-align:center';
          document.body.appendChild(d);
          setTimeout(function () { try { d.remove(); } catch (e3) {} }, 4000);
        }
      }
    } catch (e1) {}
    setTimeout(function () { try { location.replace('home.html'); } catch (e2) {} }, 1600);
    return true;
  }

  /* ---------- الفرع المحلي: تطبيق الأندرويد على نفس الواي فاي ---------- */
  function pairPollLocal() {
    if (pairBusy || pairDone || !window.AYStore) return;
    var base = pairApiBase();
    if (!base) { pairStop(); return; }
    var code = window.AYStore.deviceCode();
    if (!code || (code.length !== 9 && code.length !== 6)) return;
    if (++pairTries > PAIR_MAX_TRIES) { pairStop(); return; }
    pairBusy = true;
    var done = function () { pairBusy = false; };
    try {
      fetch(base + '/api/pair?code=' + encodeURIComponent(code), { cache: 'no-store' })
        .then(function (r) {
          if (r.status === 404 || r.status === 405 || r.status === 501) { pairHard += 3; return null; }
          if (!r.ok) { pairHard++; return null; }
          pairHard = 0;
          return r.json();
        })
        .then(function (j) {
          done();
          if (pairHard >= 3) { pairStop(); return; }
          if (!j || typeof j !== 'object') { if (++pairSoft >= 3) pairStop(); return; }
          pairSoft = 0;
          var pl = j.playlist || j.pair || j.data || null;
          if (!pl || typeof pl !== 'object') return;
          if (pl.code && String(pl.code).toUpperCase() !== code) return;
          pairSave(pl, code);
        })
        .catch(function () { done(); if (++pairHard >= 3) pairStop(); });
    } catch (e) { done(); }
  }
  function pairStartLocal() {
    if (pairTimer || pairDone) return;
    var base = pairApiBase();
    if (!base) return;
    try { pairPollLocal(); } catch (e) {}
    pairTimer = setInterval(pairPollLocal, 4000);
  }

  /* ---------- فرع الويب: جلسة على الـWorker + استطلاع بـX-Poll-Token ---------- */
  function pairEndSession() {
    if (!pairSession) return;
    var s0 = pairSession; pairSession = null;
    try { fetch(PAIR_WORKER + '/qr/session/' + encodeURIComponent(s0.sid), { method: 'DELETE', headers: { 'X-Poll-Token': s0.token } }); } catch (e) {}
  }
  function pairPollWeb() {
    if (pairBusy || pairDone || !pairSession) return;
    if (Date.now() - pairSession.t0 > PAIR_SESSION_MS) { pairStop(); pairEndSession(); return; }
    pairBusy = true;
    var done = function () { pairBusy = false; };
    try {
      fetch(PAIR_WORKER + '/qr/session/' + encodeURIComponent(pairSession.sid), {
        cache: 'no-store', headers: { 'X-Poll-Token': pairSession.token }
      })
        .then(function (r) {
          /* الجلسة خلصت أو اتمسحت: نقف بهدوء */
          if (r.status === 404 || r.status === 410 || r.status === 401 || r.status === 403) { pairHard = 99; return null; }
          if (!r.ok) { pairHard++; return null; }
          pairHard = 0;
          return r.json();
        })
        .then(function (j) {
          done();
          if (pairHard >= 12) { pairStop(); pairEndSession(); return; }
          if (!j || typeof j !== 'object') return;
          var stt = String(j.status || '');
          if (stt === 'gone' || stt === 'expired') { pairStop(); pairEndSession(); return; }
          if (stt === 'ready' && j.playlist) { pairSave(j.playlist, 'web'); }
        })
        .catch(function () { done(); if (++pairHard >= 12) { pairStop(); pairEndSession(); } });
    } catch (e) { done(); }
  }
  function pairStartWeb() {
    if (pairTimer || pairDone || pairSession) return;
    if (!/^https?:$/.test(location.protocol)) return;   /* ملف محلي: مفيش نت */
    pairBusy = true;
    try {
      fetch(PAIR_WORKER + '/qr/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) {
          pairBusy = false;
          if (!j || !j.session_id || !j.poll_token) { pairStop(); return; }
          pairSession = { sid: String(j.session_id), token: String(j.poll_token), t0: Date.now() };
          if (j.qr_url) { pairLink = String(j.qr_url); try { drawCodes(); } catch (e) {} }
          pairTimer = setInterval(pairPollWeb, 4000);
          try { pairPollWeb(); } catch (e) {}
        })
        .catch(function () { pairBusy = false; pairStop(); });
    } catch (e) { pairBusy = false; }
  }

  function pairStart() {
    if (pairTimer || pairDone) return;
    if (pairBridge()) { pairStartLocal(); return; }
    pairStartWeb();      /* لو فشل: مفيش QR، والشاشة والكتابة اليدوية زي ما هما */
  }
  try {
    window.addEventListener('pagehide', function () { try { pairEndSession(); } catch (e) {} });
  } catch (e) {}

  /* The connection test: exactly the call that saving makes, without saving,
     so he knows the panel answers before he commits the list. Green when it
     answers and the credentials are accepted, red when either fails. */
  function testXtream() {
    var out = $('#x-test');
    if (!out) return;
    var host = normServer($('#x-host').value || '');
    var user = ($('#x-user').value || '').trim();
    var pass = $('#x-pass').value || '';
    if (!host || !user || !pass) {
      out.className = 'x-test is-err';
      out.textContent = 'املأ السيرفر والمستخدم وكلمة المرور أولًا';
      return;
    }
    out.className = 'x-test is-busy';
    out.textContent = 'بنختبر…';
    var url = host + '/player_api.php?username=' + encodeURIComponent(user) + '&password=' + encodeURIComponent(pass);
    req(url, function (err, body) {
      if (err) {
        out.className = 'x-test is-err';
        out.textContent = err.status ? 'فشل — السيرفر رد ' + err.status : 'فشل — مفيش رد من السيرفر';
        return;
      }
      var j = null;
      try { j = JSON.parse(body); } catch (e) {}
      if (!j || !j.user_info || String(j.user_info.auth) !== '1') {
        out.className = 'x-test is-err';
        out.textContent = 'السيرفر رد لكن بيانات الدخول مرفوضة';
        return;
      }
      var exp = Number(j.user_info.exp_date || 0);
      /* تاريخ بايظ (سنة قبل 2000 أو نهاية قبل البداية) مش تاريخ: بنقول
         «الاتصال ناجح» وبس، بدل ما نكتب 1968 */
      var eD = exp ? new Date(exp * 1000) : null;
      var eY = eD && !isNaN(eD.getTime()) ? eD.getFullYear() : 0;
      var cD = Number(j.user_info.created_at || 0);
      if (eD && cD && exp < cD) { eD = null; eY = 0; }
      var expOk = !!(eD && eY >= 2000 && eY <= 2100);
      out.className = 'x-test is-ok';
      out.textContent = 'الاتصال ناجح' + (expOk ? ' — ينتهي ' + (function(d){return String(d.getDate()).replace(/[0-9]/g,function(x){return String(x)})+' '+['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'][d.getMonth()]+' '+String(d.getFullYear()).replace(/[0-9]/g,function(x){return String(x)})})(eD) : '');
    });
  }
  on($('#x-test-btn'), 'click', testXtream);

  /* ---------- submit ---------- */
  function submitXtream() {
    var hostRaw = $('#x-host').value || '';
    var host = normServer(hostRaw);
    var user = ($('#x-user').value || '').trim();
    var pass = $('#x-pass').value || '';
    var name = ($('#x-name').value || '').trim();
    /* keep the exact text the field held: if a keyboard ever eats the digits after
       the colon again, the log shows what actually arrived. No password is logged. */
    logEvent('login.try', { raw: hostRaw, len: hostRaw.length, norm: host });
    if (!host) { setStatus('err', t('eHost')); $('#x-host').focus(); return; }
    var bad = hostProblem(host);
    if (bad) { setStatus('err', bad === 'port' ? t('ePort') : t('eHostBad')); $('#x-host').focus(); return; }
    if (!user) { setStatus('err', t('eUser')); $('#x-user').focus(); return; }
    if (!pass) { setStatus('err', t('ePass')); $('#x-pass').focus(); return; }

    setBusy(true);
    setStatus('busy', t('connecting'));
    var url = host + '/player_api.php?username=' + encodeURIComponent(user) + '&password=' + encodeURIComponent(pass);
    req(url, function (err, body) {
      if (err) {
        setBusy(false);
        logEvent('login.fail', { raw: hostRaw, norm: host, status: err.status || 0 });
        var noPort = !/:\d{1,5}(?:\/|$)/.test(host);
        setStatus('err', err.status ? t('eServer') : (noPort ? t('ePortHint') : t('eNet')));
        return;
      }
      var j = null;
      try { j = JSON.parse(body); } catch (e) {}
      if (!j || !j.user_info || String(j.user_info.auth) !== '1') {
        setBusy(false);
        setStatus('err', t('eAuth'));
        return;
      }
      window.AYStore.save({ type: 'xtream', name: name || host.replace(/^https?:\/\//, ''), host: host, user: user, pass: pass, exp: String(j.user_info.exp_date || ''), since: String(j.user_info.created_at || ''), st: String(j.user_info.status || '') });
      setBusy(false);
      setStatus('ok', t('ok'));
      signedIn();
    });
  }

  function submitM3u() {
    var url = ($('#m-url').value || '').trim();
    var name = ($('#m-name').value || '').trim();
    var epg = ($('#m-epg').value || '').trim();
    if (!/^https?:\/\//i.test(url)) { setStatus('err', t('eM3u')); $('#m-url').focus(); return; }
    setBusy(true);
    setStatus('busy', t('connecting'));
    req(url, function (err, body) {
      if (err) { setBusy(false); setStatus('err', t('eNet')); return; }
      var n = (body.match(/#EXTINF/gi) || []).length;
      if (!n) { setBusy(false); setStatus('err', t('eM3uEmpty')); return; }
      window.AYStore.save({ type: 'm3u', name: name || 'M3U', host: url, user: '', pass: '', epg: epg });
      setBusy(false);
      setStatus('ok', t('ok') + ' (' + n + ')');
      signedIn();
    });
  }

  /* MAC activation: a real attempt against the portal - handshake, profile,
     then the channel list. If the portal refuses, the screen says so in plain
     Arabic; nothing is saved and nothing is shown as if it worked. */
  function submitMac() {
    var portal = window.AYMac ? window.AYMac.norm($('#mac-portal').value) : '';
    var mac = window.AYMac ? window.AYMac.macNorm($('#mac-addr').value) : '';
    var name = ($('#mac-name').value || '').trim();
    $('#mac-addr').value = mac || $('#mac-addr').value;
    if (!portal) { setMacStatus('err', t('eMacPortal')); $('#mac-portal').focus(); return; }
    if (!mac) { setMacStatus('err', t('eMacAddr')); $('#mac-addr').focus(); return; }
    if (!window.AYMac) { setMacStatus('err', t('eNet')); return; }
    setBusy(true);
    setMacStatus('busy', t('connecting'));
    window.AYMac.connect(portal, mac, function (err, sess) {
      if (err) {
        setBusy(false);
        logEvent('mac.fail', { portal: portal, why: err.why, status: err.status || 0 });
        setMacStatus('err', t('eMacNo'));
        return;
      }
      window.AYMac.channels(sess, function (err2, list) {
        setBusy(false);
        if (err2 || !list || !list.length) {
          logEvent('mac.nolist', { portal: portal, why: err2 && err2.why });
          setMacStatus('err', t('eMacNo'));
          return;
        }
        window.AYStore.save({ type: 'mac', name: name || (sess.login || portal.replace(/^https?:\/\//, '')), host: portal, user: '', pass: '', mac: sess.mac, exp: String(sess.exp || ''), token: sess.token });
        /* the login page has no shell (and so no number helper): the count
           stays out of the sentence, the list itself is the proof */
        setMacStatus('ok', t('ok'));
        signedIn();
      });
    });
  }

  /* ---------- a list from a file on the device ---------- */
  function setFileStatus(kind, text) {
    var el = $('#st-file');
    if (!el) return;
    el.className = 'status' + (kind ? ' ' + kind : '');
    el.textContent = text || '';
  }

  function importJson(j, name) {
    var ui = j && j.user_info ? j.user_info : null;
    if (ui) {
      var si = j.server_info || {};
      var host = si.url || si.server || '';
      if (!host && si.host) host = (si.protocol || 'http') + '://' + si.host + (si.port ? ':' + si.port : '');
      var user = ui.username || j.username || '';
      var pass = ui.password || j.password || '';
      if (!host || !user) { setFileStatus('err', t('eFile')); return; }
      window.AYStore.save({ type: 'xtream', name: name || host.replace(/^https?:\/\//, ''), host: host, user: user, pass: pass, exp: String(ui.exp_date || ''), since: String(ui.created_at || ''), st: String(ui.status || '') });
      setFileStatus('ok', t('ok'));
      signedIn();
      return;
    }
    var arr = Array.isArray(j) ? j : (j && (j.items || j.playlists || j.lists));
    if (arr && arr.length) {
      var x = arr[0] || {};
      var host2 = String(x.host || x.url || x.server || '');
      if (!host2) { setFileStatus('err', t('eFile')); return; }
      var type = (x.type === 'm3u' || /\.m3u(\?|$)/i.test(host2)) ? 'm3u' : 'xtream';
      window.AYStore.save({
        type: type, name: name || String(x.name || ''),
        host: host2, user: String(x.user || x.username || ''), pass: String(x.pass || x.password || ''),
        epg: String(x.epg || ''), exp: String(x.exp || ''), since: String(x.since || '')
      });
      setFileStatus('ok', t('ok'));
      signedIn();
      return;
    }
    setFileStatus('err', t('eFile'));
  }

  /* the file is read here, on the device: nothing is uploaded. A playlist is
     turned into channels by the same parser the M3U tab uses, and the text is
     kept with the list so the app never needs the file again. */
  function handleFile(f) {
    if (!f) return;
    if (busy) return;
    setBusy(true);
    setFileStatus('busy', t('fRead'));
    var r = new FileReader();
    r.onload = function () {
      setBusy(false);
      var text = String(r.result || '');
      var name = ($('#f-name').value || '').trim() || String(f.name || '').replace(/\.[a-z0-9]+$/i, '');
      var j = null;
      try { j = JSON.parse(text); } catch (e) { j = null; }
      if (j) { importJson(j, name); return; }
      if (/#EXTINF/i.test(text) && window.AYM3U) {
        var list = window.AYM3U.parse(text);
        if (!list.length) { setFileStatus('err', t('eFile')); return; }
        var pl = window.AYStore.save({ type: 'm3u', name: name || 'ملف', host: '', user: '', pass: '', local: 1 });
        if (!window.AYM3U.saveText(pl.id, text)) { setFileStatus('err', t('eFileBig')); return; }
        setFileStatus('ok', t('ok'));
        signedIn();
        return;
      }
      setFileStatus('err', t('eFile'));
    };
    r.onerror = function () { setBusy(false); setFileStatus('err', t('eFile')); };
    r.readAsText(f);
  }

  /* كود الجهاز: عنوان MAC ثابت بيتولّد مرة واحدة ويفضل محفوظ.
     الهدف إن المزوّد يفعّل نفس الجهاز كل مرة من غير ما المستخدم يخترع أرقام. */
  var DEVKEY = 'aytv.mac.v1';
  function deviceMac() {
    var m = '';
    try { m = localStorage.getItem(DEVKEY) || ''; } catch (e) { m = ''; }
    if (window.AYMac && window.AYMac.macNorm(m)) return window.AYMac.macNorm(m);
    var b = [], i, r;
    b.push('00', '1A', '79');
    for (i = 0; i < 3; i++) {
      r = Math.floor(Math.random() * 256).toString(16).toUpperCase();
      b.push(r.length < 2 ? '0' + r : r);
    }
    m = b.join(':');
    try { localStorage.setItem(DEVKEY, m); } catch (e) {}
    return m;
  }
  function onDeviceCode() {
    var m = deviceMac();
    $('#mac-addr').value = m;
    var copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(m);
        copied = true;
      }
    } catch (e) { copied = false; }
    setMacStatus('ok', t(copied ? 'macGenCopy' : 'macGenOk'));
  }

  function setMacStatus(kind, text) {
    var el = $('#st-mac');
    if (!el) return;
    el.className = 'status' + (kind ? ' ' + kind : '');
    el.textContent = text || '';
  }

  function submitTv() {
    var v = ($('#t-code').value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    $('#t-code').value = v;
    if (v.length !== 9) { setStatus('err', t('eTv')); $('#t-code').focus(); return; }
    if (v === window.AYStore.deviceCode()) { setStatus('err', t('eSelf')); return; }
    setStatus('err', t('ePair'));
  }

  function signedIn() {
    document.body.setAttribute('data-state', 'signed-in');
    if (typeof window.AYOnSignedIn === 'function') window.AYOnSignedIn(window.AYStore.active());
    /* the login page leaves no history entry behind */
    location.replace('home.html');
  }

  function submit() {
    if (busy) return;
    if (tab === 'xtream') submitXtream();
    else if (tab === 'm3u') submitM3u();
    else if (tab === 'mac') submitMac();
    else if (tab === 'file') {
      var fi = $('#f-input');
      if (fi && fi.files && fi.files[0]) handleFile(fi.files[0]);
      else if (fi) fi.click();
    }
    else if (tab === 'tv') submitTv();
    else drawCodes();
  }

  function cancel() {
    if (ADD) { location.replace('home.html'); return; }
    if (tab === 'xtream') {
      ['x-name', 'x-host', 'x-user', 'x-pass'].forEach(function (id) { $('#' + id).value = ''; });
    } else if (tab === 'm3u') {
      ['m-name', 'm-url', 'm-epg'].forEach(function (id) { $('#' + id).value = ''; });
      setXmltv(false);
    } else if (tab === 'file') {
      ['f-name'].forEach(function (id) { $('#' + id).value = ''; });
      setFileStatus('', '');
      $('#f-input').value = '';
    } else if (tab === 'mac') {
      ['mac-portal', 'mac-addr', 'mac-name'].forEach(function (id) { $('#' + id).value = ''; });
      $('#st-mac').textContent = '';
      $('#st-mac').className = 'status';
    } else if (tab === 'tv') {
      $('#t-code').value = '';
      setStatus('', '');
      setTab('xtream');
      return;
    } else if (tab === 'phone') {
      setTab('xtream');
      return;
    }
    setStatus('', '');
  }

  /* ---------- XMLTV switch ---------- */
  function setXmltv(on_) {
    var sw = $('#m-xmltv');
    sw.setAttribute('aria-checked', on_ ? 'true' : 'false');
    $('#m-epg-field').hidden = !on_;
  }

  /* ---------- wiring ---------- */
  $$('.tab').forEach(function (b) {
    on(b, 'click', function () { setTab(b.getAttribute('data-tab')); });
    on(b, 'keydown', function (e) {
      var keys = { ArrowLeft: -1, ArrowRight: 1 };
      if (!(e.key in keys)) return;
      var tabs = $$('.tab');
      var i = tabs.indexOf(b) + (document.body.dir === 'ltr' ? keys[e.key] : -keys[e.key]);
      var n = tabs[(i + tabs.length) % tabs.length];
      setTab(n.getAttribute('data-tab'));
      n.focus();
    });
  });

  on($('#lang'), 'click', function () { lang = lang === 'ar' ? 'en' : 'ar'; applyLang(); });
  on($('#btn-go'), 'click', submit);
  if ($('#mac-gen')) on($('#mac-gen'), 'click', onDeviceCode);
  on($('#f-pick'), 'click', function () { var fi = $('#f-input'); if (fi) fi.click(); });
  on($('#f-input'), 'change', function () { handleFile(this.files && this.files[0]); });
  on($('#btn-cancel'), 'click', cancel);
  on($('#m-xmltv'), 'click', function () {
    setXmltv($('#m-xmltv').getAttribute('aria-checked') !== 'true');
  });
  $$('.input').forEach(function (i) {
    on(i, 'keydown', function (e) { if (e.key === 'Enter') submit(); });
  });
  on($('#t-code'), 'input', function () {
    var v = this.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 9);
    if (this.value !== v) this.value = v;
  });

  /* ---------- CLS meter (load phase only) ---------- */
  window.__cls = 0;
  window.__clsLoad = 0;
  try {
    new PerformanceObserver(function (list) {
      list.getEntries().forEach(function (e) {
        if (!e.hadRecentInput) window.__cls += e.value;
      });
    }).observe({ type: 'layout-shift', buffered: true });
  } catch (e) {}

  /* ---------- probe used by the measuring harness ---------- */
  window.__probe = function () {
    var R = function (el) {
      if (!el) return null;
      var r = el.getBoundingClientRect();
      return { x: +r.left.toFixed(2), y: +r.top.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2), b: +r.bottom.toFixed(2), r: +r.right.toFixed(2) };
    };
    var fields = [];
    $$('.card.is-on .field').forEach(function (f, i) {
      var l = f.querySelector('label'), inp = f.querySelector('input');
      var lr = l ? l.getBoundingClientRect() : null;
      var ir = inp ? inp.getBoundingClientRect() : null;
      fields.push({
        i: i,
        label: lr ? { y: +lr.top.toFixed(2), b: +lr.bottom.toFixed(2) } : null,
        input: ir ? { y: +ir.top.toFixed(2), b: +ir.bottom.toFixed(2) } : null,
        gap: lr && ir ? +(ir.top - lr.bottom).toFixed(2) : null,
        overlap: !!(lr && ir && ir.top < lr.bottom - 0.5)
      });
    });
    var panel = $('#panels');
    var c = $('#btn-cancel').getBoundingClientRect();
    var g = $('#btn-go').getBoundingClientRect();
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      docScrollW: document.documentElement.scrollWidth,
      bodyScrollH: document.body.scrollHeight,
      tab: tab,
      lang: lang,
      rects: {
        brand: R($('#brand')),
        tabs: R($('.tabs')),
        panels: R(panel),
        card: R($('.card.is-on')),
        status: R(document.getElementById(STATUS[tab])),
        note: R($('#note')),
        actions: R($('.actions')),
        cancel: R($('#btn-cancel')),
        go: R($('#btn-go'))
      },
      fields: fields,
      panel: panel ? { top: +panel.scrollTop.toFixed(2), h: panel.clientHeight, sh: panel.scrollHeight } : null,
      actionsRow: {
        sameRow: Math.abs(c.top - g.top) < 1,
        noOverlap: c.right <= g.left + 0.5 || g.right <= c.left + 0.5,
        insideViewport: Math.round(Math.max(c.bottom, g.bottom)) <= window.innerHeight
      },
      focusId: (document.activeElement && document.activeElement.id) || '',
      cls: +window.__cls.toFixed(4)
    };
  };

  /* ---------- boot ---------- */
  if (/[?&]layout=top\b/.test(location.search)) document.body.setAttribute('data-layout', 'top');
  /* the tablet group is centered inside the panel box. The height is read from
     the live box, so with the keyboard open the group simply sits at the top of
     the smaller box instead of being clipped. */
  var panelsEl = $('#panels');
  function syncPanelH() {
    fitActions();
    if (!panelsEl) return;
    if (window.innerWidth < 900) {
      document.documentElement.style.removeProperty('--panel-h');
      return;
    }
    document.documentElement.style.setProperty('--panel-h', panelsEl.clientHeight + 'px');
  }
  syncPanelH();
  on(window, 'resize', syncPanelH);
  on(window, 'orientationchange', syncPanelH);
  if (window.visualViewport) on(window.visualViewport, 'resize', syncPanelH);

  /* The note line and the two buttons are their own rows of the fixed frame,
     so on a wide screen they run the full width while the form is a 420
     column: the buttons look wider than the form they submit. Here they take
     the card's exact width and the card's x, measured from the live box. On a
     phone nothing is touched: there they are the page's width, as designed. */
  var noteEl = $('#note'), actEl = $('#actions'), colEl = $('.login-col');
  function fitActions() {
    if (!noteEl || !actEl || !colEl) return;
    noteEl.style.width = ''; noteEl.style.transform = '';
    actEl.style.width = ''; actEl.style.transform = '';
    if (window.innerWidth < 900) return;
    var c = colEl.getBoundingClientRect();
    if (!c.width) return;
    var fix = function (el) {
      /* width first, then read where the box actually landed (in RTL a box
         with an explicit width settles on the right edge), then move it onto
         the card's x. */
      el.style.width = Math.round(c.width) + 'px';
      var r = el.getBoundingClientRect();
      var dx = Math.round(c.left - r.left);
      /* حراسة: إزاحة تطلّع الصندوق برة الشاشة معناها قياس غلط — سيبها زي ما هي */
      if (!isFinite(dx) || Math.abs(dx) > window.innerWidth) { el.style.width = ''; el.style.transform = ''; return; }
      el.style.transform = 'translateX(' + dx + 'px)';
    };
    fix(noteEl);
    fix(actEl);
  }
  fitActions();

  /* الشاشة بتتغير (نافذة أصغر/أكبر، دوران الموبايل): نعيد القياس */
  var fitT = 0;
  window.addEventListener('resize', function () {
    clearTimeout(fitT);
    fitT = setTimeout(function () { try { fitActions(); } catch (e) {} }, 120);
  }, false);
  window.addEventListener('orientationchange', function () {
    setTimeout(function () { try { fitActions(); } catch (e) {} }, 250);
  }, false);

  applyLang();
  setTab('xtream');
  drawCodes();
  try { pairStart(); } catch (e) {}
  setTimeout(function () { window.__clsLoad = +window.__cls.toFixed(4); }, 900);
})();

  /* تعديل قائمة محفوظة: بنجهّز نفس الخانات بقيمها. الباسورد مابيتحطش في الخانة
     (مخزّن مقنّع) — لو المستخدم سيبه فاضي بيفضل زي ما هو. */
  function editPrefill() {
    try {
      var m = /[?&]edit=([^&]+)/.exec(location.search || '');
      if (!m) return;
      if (!window.AYStore || typeof window.AYStore.list !== 'function') { setTimeout(editPrefill, 150); return; }
      var id = decodeURIComponent(m[1]), list = (window.AYStore && window.AYStore.list()) || [], it = null, i;
      for (i = 0; i < list.length; i++) if (list[i].id === id) it = list[i];
      if (!it) return;
      var isM3u = (it.type === 'm3u');
      var tab = document.querySelector('.tab[data-tab="' + (isM3u ? 'm3u' : 'xtream') + '"]');
      if (tab) tab.click();
      var set = function (sel, v) { var el = document.querySelector(sel); if (el && v) el.value = v; };
      if (isM3u) {
        set('#m-url', it.host); set('#m-name', it.name); set('#m-epg', it.epg);
      } else {
        set('#x-host', it.host); set('#x-user', it.user); set('#x-name', it.name);
      }
      try { window.AYShell && window.AYShell.toast('بتعدّل «' + (it.name || 'قائمة') + '»'); } catch (e) {}
    } catch (e2) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', editPrefill, false); else editPrefill();
