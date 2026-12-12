/* The six sections of settings. Each one is a screen of large icon tiles with
   a name and a short line under it, not a long list of equal rows: the length
   was what made the old settings page read as weak. */
(function () {
  'use strict';

  window.AY_SETTINGS_GROUPS = [
    {
      k: 'general', t: 'عام', s: 'اللغة والحساب والرقابة', ic: '<path d="M4 7h16M4 12h16M4 17h10"/>',
      items: [
        { t: 'عام', s: 'القوائم وبداية التشغيل', href: 'st-general.html', ic: '<path d="M4 7h16M4 12h16M4 17h10"/>' },
        { t: 'الرقابة الأبوية', s: 'القفل وكلمة السر', href: 'st-parental.html', ic: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10"/>' },
        { t: 'الملف الشخصي', s: 'الاسم والاشتراك', href: 'account.html', ic: '<circle cx="12" cy="8" r="3.4"/><path d="M5 20a7 7 0 0 1 14 0"/>' },
        { t: 'قوائم التشغيل', s: 'إضافة قائمة وتبديلها', href: 'index.html?add=1', ic: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h10M7 14h6"/>' },
        { t: 'الأشخاص المسموح لهم', s: 'من يستطيع المشاهدة', href: 'people.html', ic: '<circle cx="9" cy="9" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 7a3 3 0 0 1 0 6M21 20a6 6 0 0 0-4-5.6"/>' },
        { t: 'ربط الشاشة والموبايل', s: 'الاقتران برمز', href: 'install.html', ic: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 21h6"/>' },
        { t: 'التركيب على الأجهزة', s: 'الهاتف والتلفاز', href: 'install.html', ic: '<path d="M12 4v11M8 11l4 4 4-4M5 20h14"/>' }
      ]
    },
    {
      k: 'playback', t: 'التشغيل', s: 'الصورة والترجمة والريموت', ic: '<path d="M8 5.5v13l11-6.5z"/>',
      items: [
        { t: 'التشغيل', s: 'طريقة عرض الصورة وواجهة التشغيل', href: 'st-playback.html', ic: '<path d="M8 5.5v13l11-6.5z"/>' },
        { t: 'الترجمة', s: 'الحجم والمكان واللغة', href: 'st-subs.html', ic: '<path d="M5 6h14M5 12h9M5 18h12"/>' },
        { t: 'الريموت', s: 'أزرار التحكم والفوكس', href: 'st-remote.html', ic: '<rect x="7" y="3" width="10" height="18" rx="3"/><path d="M12 7v3M10 14h4"/>' }
      ]
    },
    {
      k: 'display', t: 'الصورة والصوت', s: 'الأقسام الظاهرة والشكل', ic: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 12h18"/>',
      items: [
        { t: 'المظهر', s: 'الأقسام الظاهرة وأسماء المحتوى', href: 'st-appearance.html', ic: '<path d="M4 20c3 0 4-2 4-4 0-1.1-.9-2-2-2s-2 .9-2 2c0 1.6-1 2-2 2.4M9.5 14 19 4.5a2 2 0 0 1 2.8 2.8L12.4 16.8"/>' },
        { t: 'شكل الصورة', s: 'النسبة والملء', href: 'st-wdisplay.html', ic: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 9h8v6H8z"/>' },
        { t: 'الصوت', s: 'مستوى الصوت والأذان', href: 'w_sound.html', ic: '<path d="M4 9v6h3l4 4V5L7 9z"/><path d="M16 9a4 4 0 0 1 0 6"/>' }
      ]
    },
    {
      k: 'lists', t: 'القوايم', s: 'القنوات والدليل والكتالوج', ic: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h10M7 14h6"/>',
      items: [
        { t: 'القنوات', s: 'الأقسام وأرقام القنوات', href: 'st-channels.html', ic: '<rect x="4" y="6" width="18" height="13" rx="2"/><path d="m8 3 4 3 4-3"/>' },
        { t: 'الدليل', s: 'إعدادات الجدول والتحديث', href: 'st-guide.html', ic: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M9 10v9"/>' },
        { t: 'أفلام ومسلسلات', s: 'إعدادات الكتالوج', href: 'st-catalog.html', ic: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 12h18"/>' }
      ]
    },
    {
      k: 'network', t: 'الشبكة والبيانات', s: 'الاتصال والنسخ والفحص', ic: '<path d="M4 12a8 8 0 0 1 16 0"/><path d="M7.5 15a5 5 0 0 1 9 0"/><circle cx="12" cy="18.5" r="1.4"/>',
      items: [
        { t: 'الشبكة', s: 'الاتصال والتحميل', href: 'st-wnet.html', ic: '<path d="M4 12a8 8 0 0 1 16 0"/><path d="M7.5 15a5 5 0 0 1 9 0"/><circle cx="12" cy="18.5" r="1.4"/>' },
        { t: 'النسخ الاحتياطي', s: 'تصدير واستعادة الإعدادات', href: 'st-backup.html', ic: '<path d="M5 4h11l3 3v13H5z"/><path d="M8.5 4v5h6V4M8 20v-6h8v6"/>' },
        { t: 'متقدم', s: 'الجهاز والفحص والتسجيل', href: 'st-advanced.html', ic: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.2-1.6l2-1.4-2-3.4-2.2.9a7 7 0 0 0-2.8-1.6L13.4 3h-2.8l-.4 2.4A7 7 0 0 0 7.4 7l-2.2-.9-2 3.4 2 1.4A7 7 0 0 0 5 12c0 .5.1 1.1.2 1.6l-2 1.4 2 3.4 2.2-.9c.8.7 1.7 1.3 2.8 1.6l.4 2.4h2.8l.4-2.4c1-.3 2-.9 2.8-1.6l2.2.9 2-3.4-2-1.4c.1-.5.2-1.1.2-1.6z"/>' }
      ]
    },
    {
      k: 'about', t: 'عن التطبيق', s: 'الإصدار والمساعدة', ic: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8.2v.1"/>',
      items: [
        { t: 'حول التطبيق', s: 'الإصدار والتواصل', href: 'st-about.html', ic: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8.2v.1"/>' },
        { t: 'مساعدة', s: 'طريقة التشغيل', href: 'about.html', ic: '<circle cx="12" cy="12" r="8"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.4"/>' },
        { t: 'تثبيت التطبيق', s: 'على الهاتف والتلفاز', href: 'install.html', ic: '<path d="M12 4v11M8 11l4 4 4-4M5 20h14"/>' }
      ]
    },
    {
      k: 'extra', t: 'أقسام إضافية', s: 'الجدول والمفضلة والراديو والعبادات', ic: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
      items: [
        { t: 'الجدول', s: 'دليل البرامج', href: 'guide.html', ic: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M9 10v9"/>' },
        { t: 'المفضلة', s: 'قنواتك وأفلامك', href: 'favs.html', ic: '<path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9z"/>' },
        { t: 'الراديو', s: 'المحطات', href: 'radio.html', ic: '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="m7 9 9-4"/><circle cx="8" cy="14.5" r="2.2"/>' },
        { t: 'القرآن والعبادات', s: 'المصحف والمواقيت', href: 'worship.html', ic: '<path d="M12 3v18M8 21h8M9 10a3 3 0 0 1 6 0v11"/>' }
      ]
    }
  ];
})();
