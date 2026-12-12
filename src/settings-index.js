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
    $('#st-acc-name').textContent = pl.name || 'اشتراكي';
    $('#st-acc-host').textContent = String(pl.host || '').replace(/^https?:\/\//, '');
    $('#st-sub').textContent = pl.user ? 'المستخدم ' + pl.user : '—';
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

  function buildIndex() {
    var h = '', i, p;
    for (i = 0; i < PAGES.length; i++) {
      p = PAGES[i];
      h += '<button class="st-idx-row" type="button" data-go="' + p.k + '">' +
        '<span class="st-idx-ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" ' +
        'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + IC[p.k] + '</svg></span>' +
        '<span class="st-idx-txt"><span class="st-idx-t">' + p.t + '</span>' +
        '<span class="st-idx-s">' + p.s + '</span></span>' +
        '<span class="st-idx-arrow"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" ' +
        'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></span></button>';
    }
    $('#st-index').innerHTML = '<div class="st-idx">' + h + '</div>';
  }

  /* the screens that used to sit in the drawer: they live here now, one tap
     from settings, so the drawer can stay five entries */
  var EXTRA = [
    { t: 'الجدول', s: 'دليل البرامج والقنوات', href: 'guide.html', ic: IC.guide },
    { t: 'المفضلة', s: 'قنواتك وأفلامك', href: 'favs.html', ic: '<path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9z"/>' },
    { t: 'الراديو', s: 'المحطات', href: 'radio.html', ic: '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="m7 9 9-4"/><circle cx="8" cy="14.5" r="2.2"/>' },
    { t: 'القرآن والعبادات', s: 'المصحف والمواقيت', href: 'worship.html', ic: '<path d="M12 3v18M8 21h8M9 10a3 3 0 0 1 6 0v11"/>' }
  ];

  function buildExtra() {
    var h = '', i, p, box = document.getElementById('st-extra');
    if (!box) return;
    for (i = 0; i < EXTRA.length; i++) {
      p = EXTRA[i];
      h += '<a class="st-idx-row" href="' + p.href + '">' +
        '<span class="st-idx-ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" ' +
        'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p.ic + '</svg></span>' +
        '<span class="st-idx-txt"><span class="st-idx-t">' + p.t + '</span>' +
        '<span class="st-idx-s">' + p.s + '</span></span>' +
        '<span class="st-idx-arrow"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" ' +
        'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></span></a>';
    }
    box.innerHTML = h ? '<div class="st-idx">' + h + '</div>' : '';
  }

  fillAccount();
  buildIndex();
  buildExtra();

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
