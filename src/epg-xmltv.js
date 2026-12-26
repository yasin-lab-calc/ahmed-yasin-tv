/* دليل البرامج من ملف XMLTV لو القائمة فيها رابط.
   القاعدة: بنحمّل نافذة اليوم الحالي ± ١٢ ساعة بس — مش الملف كله في الذاكرة،
   عشان قوائم فيها آلاف البرامج ماتبطّأش الشاشة. لو مفيش رابط أو الملف فشل،
   بترجع null والباقي بيستخدم get_short_epg زي الأول. */
(function (g) {
  'use strict';
  var KEY = 'aytv.epgx.v1';
  var WINDOW = 36 * 3600;        /* ٣٦ ساعة: ± ١٨ ساعة حول دلوقتي */
  var cache = {};                /* pl.id -> { at, data } */
  var inflight = {};

  function urlOf(pl) {
    var u = pl && (pl.epg || pl.xmltv || '');
    u = String(u || '').trim();
    if (/^https?:\/\//i.test(u)) return u;
    /* قائمة Xtream عندها دليل على نفس السيرفر: xmltv.php بنفس بيانات الدخول.
       من غير كده الرئيسية مابتلاقيش دليل أصلًا وهي مش هتطلب من المستخدم
       يدخل رابط دليل بإيده. الطلب بيخرج من الوسيط زي أي طلب بيانات. */
    if (pl && String(pl.type || 'xtream') === 'xtream' && pl.host && pl.user) {
      var h = String(pl.host).replace(/\/+$/, '');
      var pw = '';
      try { pw = (window.AYStore && window.AYStore.password) ? (window.AYStore.password(pl.id) || '') : (pl.pass || ''); } catch (e) { pw = pl.pass || ''; }
      if (!pw) pw = pl.pass || '';
      if (h && pw) return h + '/xmltv.php?username=' + encodeURIComponent(pl.user) + '&password=' + encodeURIComponent(pw);
    }
    return '';
  }
  /* الوقت في XMLTV بييجي بشكلين: 20261222080000 +0000 أو 2026-12-22 08:00:00 +0000.
     لو فيه إزاحة بنحسبها، ولو مفيش بنقراه بالتوقيت المحلي. */
  function tsOf(s) {
    if (!s) return 0;
    var t = String(s).trim();
    var om = /([+-])(\d{2})(\d{2})\s*$/.exec(t);
    var m = /^(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?(\d{2})?/.exec(t);
    if (!m) m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(t);
    if (!m) return 0;
    if (!om) {
      var d0 = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
      return Math.floor(d0.getTime() / 1000);
    }
    var off = (om[1] === '-' ? -1 : 1) * (parseInt(om[2], 10) * 3600 + parseInt(om[3], 10) * 60);
    var d = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    return Math.floor(d / 1000) - off;
  }
  function txt(el) { return el ? String(el.textContent || '').trim() : ''; }

  function parse(text) {
    var doc;
    try { doc = new DOMParser().parseFromString(text, 'text/xml'); } catch (e) { return null; }
    if (!doc || doc.getElementsByTagName('parsererror').length) return null;
    var now = Math.floor(Date.now() / 1000);
    var lo = now - WINDOW / 2, hi = now + WINDOW / 2;
    var by = {}, names = {}, i;
    var ps = doc.getElementsByTagName('programme');
    for (i = 0; i < ps.length; i++) {
      var p = ps[i], ch = p.getAttribute('channel'), st = tsOf(p.getAttribute('start'));
      if (!ch || !st || st < lo || st > hi) continue;
      var en = tsOf(p.getAttribute('stop')) || (st + 3600);
      var list = by[ch] || (by[ch] = []);
      /* نفس شكل get_short_epg بالظبط: الدليل بيقرا start_timestamp/stop_timestamp */
      list.push({ id: ch + '-' + st, epg_id: ch, title: txt(p.getElementsByTagName('title')[0]), description: txt(p.getElementsByTagName('desc')[0]),
        start: String(st), end: String(en), start_timestamp: String(st), stop_timestamp: String(en), channel_id: ch });
    }
    var cs = doc.getElementsByTagName('channel');
    for (i = 0; i < cs.length; i++) {
      var id = cs[i].getAttribute('id');
      if (id) names[id] = txt(cs[i].getElementsByTagName('display-name')[0]);
    }
    return { by: by, names: names };
  }

  function load(pl, cb) {
    var u = urlOf(pl);
    if (!u) { cb(null); return; }
    var key = String(pl.id || u);
    var hit = cache[key];
    if (hit && (Date.now() - hit.at) < 30 * 60 * 1000) { cb(hit.data); return; }
    if (inflight[key]) { inflight[key].push(cb); return; }
    inflight[key] = [cb];
    var done = function (data) {
      cache[key] = { at: Date.now(), data: data };
      var list = inflight[key] || [];
      delete inflight[key];
      for (var i = 0; i < list.length; i++) { try { list[i](data); } catch (e) {} }
    };
    try {
      fetch(u, { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; })
        .then(function (t) { done(t ? parse(t) : null); })
        .catch(function () { done(null); });
    } catch (e) { done(null); }
  }

  g.AYEpgXmltv = {
    has: function (pl) { return !!urlOf(pl); },
    /* بيرجّع مصفوفة البرامج للقناة، أو null لو مفيش */
    forChannel: function (pl, ch, cb) {
      load(pl, function (d) {
        if (!d) { cb(null); return; }
        var ids = [];
        try {
          if (ch.epg_channel_id) ids.push(String(ch.epg_channel_id));
          if (ch.tvg_id) ids.push(String(ch.tvg_id));
          if (ch.name) {
            ids.push(String(ch.name));
            for (var k in d.names) { if (d.names[k] === String(ch.name)) ids.push(k); }
          }
          if (ch.stream_id != null) ids.push(String(ch.stream_id));
        } catch (e) {}
        for (var i = 0; i < ids.length; i++) {
          var list = d.by[ids[i]];
          if (list && list.length) { cb(list); return; }
        }
        cb(null);
      });
    }
  };
})(window);
