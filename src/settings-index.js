/* Settings home: who is signed in, then the twelve settings pages as one list. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn, false); };

  var pl = window.AYStore ? window.AYStore.active() : null;
  if (!pl) { location.replace('index.html'); return; }

  window.AYShell.init('settings');
  var arNum = window.AYShell.arNum;
  var IC = {
    general: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    appearance: '<path d="M4 20c3 0 4-2 4-4 0-1.1-.9-2-2-2s-2 .9-2 2c0 1.6-1 2-2 2.4M9.5 14 19 4.5a2 2 0 0 1 2.8 2.8L12.4 16.8"/>',
    channels: '<rect x="4" y="6" width="18" height="13" rx="2"/><path d="m8 3 4 3 4-3"/>',
    guide: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M9 10v9"/>',
    catalog: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 12h18"/>',
    playback: '<path d="M8 5.5v13l11-6.5z"/>',
    subs: '<path d="M5 6h14M5 12h9M5 18h12"/>',
    remote: '<rect x="7" y="3" width="10" height="18" rx="3"/><path d="M12 7v3M10 14h4"/>',
    parental: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10"/>',
    backup: '<path d="M5 4h11l3 3v13H5z"/><path d="M8.5 4v5h6V4M8 20v-6h8v6"/>',
    about: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8.2v.1"/>',
    advanced: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.2-1.6l2-1.4-2-3.4-2.2.9a7 7 0 0 0-2.8-1.6L13.4 3h-2.8l-.4 2.4A7 7 0 0 0 7.4 7l-2.2-.9-2 3.4 2 1.4A7 7 0 0 0 5 12c0 .5.1 1.1.2 1.6l-2 1.4 2 3.4 2.2-.9c.8.7 1.7 1.3 2.8 1.6l.4 2.4h2.8l.4-2.4c1-.3 2-.9 2.8-1.6l2.2.9 2-3.4-2-1.4c.1-.5.2-1.1.2-1.6z"/>'
  };

  var PAGES = [
    { k: 'general',    t: 'عام',                  s: 'القوائم وبداية التشغيل' },
    { k: 'appearance', t: 'المظهر',               s: 'الأقسام الظاهرة وأسماء المحتوى' },
    { k: 'channels',   t: 'القنوات',              s: 'الأقسام وأرقام القنوات' },
    { k: 'guide',      t: 'الدليل',               s: 'إعدادات الجدول والتحديث' },
    { k: 'catalog',    t: 'أفلام ومسلسلات',       s: 'إعدادات الكتالوج' },
    { k: 'playback',   t: 'التشغيل',              s: 'طريقة عرض الصورة وواجهة التشغيل' },
    { k: 'parental',   t: 'الرقابة الأبوية',      s: 'القفل وكلمة السر' },
    { k: 'backup',     t: 'النسخ الاحتياطي',      s: 'تصدير واستعادة الإعدادات' },
    { k: 'about',      t: 'حول التطبيق',          s: 'الإصدار والتواصل' },
    { k: 'advanced',   t: 'متقدم',                s: 'الجهاز والفحص والتسجيل' }
  ];

  function fillAccount() {
    var exp = Number(pl.exp || 0);
    /* اسم المالك، مش اسم القائمة: كان بيحط اسم القائمة مكان اسمه، ولو القائمة اسمها حرف واحد كان بيبان حرف غريب جوّه */
    $('#st-acc-name').textContent = 'أحمد ياسين';
    $('#st-acc-host').textContent = String(pl.host || '').replace(/^https?:\/\//, '');
    /* the account name, never the panel's user id: that is a credential-ish
       string and it has no business on the screen */
    /* تحت العنوان ملخص يقول حاجة: عدد المجموعات واسم القائمة لو اسم معقول */
    var gcount = (window.AY_SETTINGS_GROUPS || []).length;
    var pname = String(pl.name || '').trim();
    $('#st-sub').textContent = arNum(gcount) + ' مجموعات' + (pname.length > 1 ? ' · ' + pname : '');
    if (exp > 0) {
      var days = Math.ceil((exp * 1000 - Date.now()) / 86400000);
      var d = new Date(exp * 1000);
      var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
      var el = $('#st-acc-days');
      el.textContent = days > 0 ? arNum(days) + ' يوم' : 'منتهي';
      if (days <= 7) el.className = 'st-acc-v st-warn';
      $('#st-acc-exp').textContent = arNum(d.getFullYear() + '/' + p2(d.getMonth() + 1) + '/' + p2(d.getDate()));
    } else {
      $('#st-acc-days').textContent = '—';
      $('#st-acc-exp').textContent = '—';
    }
  }

  /* Six sections, each a tile with an icon, a name and one line. The pages
     themselves live one level in, on a screen of large icon tiles. */
  function buildIndex() {
    var G = window.AY_SETTINGS_GROUPS || [], h = '', i, g;
    for (i = 0; i < G.length; i++) {
      g = G[i];
      h += '<a class="st-tile" data-g="' + g.k + '" href="st-group.html?s=' + g.k + '">' +
        '<span class="st-tile-ic"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" ' +
        'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + g.ic + '</svg></span>' +
        '<span class="st-tile-t">' + g.t + '</span>' +
        '<span class="st-tile-s">' + g.s + '</span>' +
        '<span class="st-tile-n">' + arNum(g.items.length) + ' خيارات</span></a>';
    }
    $('#st-tiles').innerHTML = '<div class="st-tiles">' + h + '</div>';
  }

  fillAccount();
  buildIndex();

  on($('#st-back'), 'click', function () {
    if (history.length > 1) history.back(); else location.href = 'home.html';
  });

  on($('#st-index'), 'click', function (e) {
    var t = e.target;
    while (t && t !== this && !t.getAttribute('data-go')) t = t.parentNode;
    if (!t || t === this) return;
    location.href = 'st-' + t.getAttribute('data-go') + '.html';
  });
})();
