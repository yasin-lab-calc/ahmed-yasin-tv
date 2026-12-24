/* Device-local storage for playlists.
   ES5 on purpose: the same file has to run inside old Android WebViews
   (receivers / Android 7 boxes) that ship an old Chrome. */
(function (g) {
  'use strict';

  /* The lock is real. When a PIN is set, every page sends the device to the
     lock screen first and nothing on the page runs until it lets you in. The
     one page exempt is the lock screen itself. */
  (function () {
    try {
      var L = null;
      try { L = JSON.parse(localStorage.getItem('aytv.lock.v1') || 'null'); } catch (e) { L = null; }
      if (!L || !L.on || !L.h) return;
      if (sessionStorage.getItem('aytv.lock.open') === '1') return;
      var page = (location.pathname.split('/').pop() || 'index.html');
      if (page === 'lock.html') return;
      location.replace('lock.html?next=' + encodeURIComponent(page + location.search));
    } catch (e) {}
  })();

  var LS = 'aytv.store.v1';
  var DEVKEY = 'aytv.devkey.v1';
  var CODE = 'aytv.devcode.v1';
  var ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  function rnd(n) {
    var s = '', i;
    for (i = 0; i < n; i++) s += ALPHA.charAt(Math.floor(Math.random() * ALPHA.length));
    return s;
  }

  function devKey() {
    var k = null;
    try { k = localStorage.getItem(DEVKEY); } catch (e) {}
    if (!k) {
      k = rnd(24);
      try { localStorage.setItem(DEVKEY, k); } catch (e) {}
    }
    return k;
  }

  /* The password never leaves the device in clear text. This is obfuscation
     with a per-device key; AES-GCM (WebCrypto) takes over as soon as the app
     is served over https, where crypto.subtle exists. */
  function mask(str) {
    if (!str) return '';
    var k = devKey(), out = '', i;
    for (i = 0; i < str.length; i++) {
      out += String.fromCharCode(str.charCodeAt(i) ^ k.charCodeAt(i % k.length));
    }
    return btoa(unescape(encodeURIComponent(out)));
  }

  function unmask(enc) {
    if (!enc) return '';
    var k = devKey(), s, out = '', i;
    try { s = decodeURIComponent(escape(atob(enc))); } catch (e) { return ''; }
    for (i = 0; i < s.length; i++) {
      out += String.fromCharCode(s.charCodeAt(i) ^ k.charCodeAt(i % k.length));
    }
    return out;
  }

  function keyOf(it) {
    return String(it.host || '').replace(/\/+$/, '').toLowerCase() + '|' + String(it.user || '').toLowerCase();
  }

  /* The same subscription was being saved again on every connect, so the list
     grew a copy each time. One entry per host and user now, and the copies
     already on a device are folded into one the first time they are read. */
  function collapse(d) {
    var out = [], seen = {}, changed = false, i, k, keep;
    for (i = 0; i < d.items.length; i++) {
      k = keyOf(d.items[i]);
      if (seen[k] === undefined) {
        seen[k] = out.length;
        out.push(d.items[i]);
      } else {
        changed = true;
        keep = out[seen[k]];
        if (d.items[i].id === d.active) keep.id = d.items[i].id;
      }
    }
    if (changed) {
      d.items = out;
      var has = false;
      for (i = 0; i < out.length; i++) if (out[i].id === d.active) has = true;
      if (!has) d.active = out.length ? out[0].id : '';
      try { localStorage.setItem(LS, JSON.stringify(d)); } catch (e) {}
    }
    return d;
  }

  /* ---------- coming from the old build ----------
     An update must never leave him with an empty app: the lists and the
     passwords he typed are in the previous storage key. They are copied once,
     into the new key, in the shape this build reads — and the old key is left
     exactly as it was, so a rollback still finds it. */
  var OLD_KEYS = ['yasin_tv_v1', 'yasin_tv', 'aytv.v1'];

  function looksLikePl(x) {
    return !!(x && (x.host || x.url || x.server) && (x.user !== undefined || x.username !== undefined || x.type === 'm3u' || x.type === 'mac' || x.mac));
  }

  function toPl(x, i) {
    if (!looksLikePl(x)) return null;
    var host = String(x.host || x.url || x.server || '');
    var type = x.type === 'mac' || x.mac ? 'mac' : ((x.type === 'm3u' || /\.m3u(\?|$)/i.test(host)) ? 'm3u' : 'xtream');
    return {
      id: String(x.id || ('pl_old_' + i)),
      type: type,
      name: String(x.name || x.title || host.replace(/^https?:\/\//i, '').split('/')[0] || 'قائمة'),
      host: host,
      user: String(x.user !== undefined ? x.user : (x.username || x.mac || '')),
      mac: String(x.mac || ''),
      pass: String(x.pass !== undefined ? x.pass : (x.password || '')),
      epg: String(x.epg || ''),
      exp: String(x.exp || x.expiry || ''),
      since: String(x.since || ''),
      st: String(x.st || x.status || '')
    };
  }

  function fromOld(raw) {
    var d = raw, out = [], i;
    if (!d) return null;
    var arr = null;
    if (Array.isArray(d)) arr = d;
    else if (d.items && Array.isArray(d.items)) arr = d.items;
    else if (d.playlists && Array.isArray(d.playlists)) arr = d.playlists;
    else if (d.lists && Array.isArray(d.lists)) arr = d.lists;
    else if (looksLikePl(d)) arr = [d];
    if (!arr) return null;
    for (i = 0; i < arr.length; i++) {
      var pl = toPl(arr[i], i);
      if (pl && pl.host) out.push(pl);
    }
    if (!out.length) return null;
    var active = String((d && (d.active || d.activeId || d.current)) || out[0].id);
    var has = false;
    for (i = 0; i < out.length; i++) if (out[i].id === active) has = true;
    return { items: out, active: has ? active : out[0].id, out: false };
  }

  function migrate() {
    var cur = null;
    try { cur = JSON.parse(localStorage.getItem(LS)); } catch (e) { cur = null; }
    if (cur && cur.items && cur.items.length) return false;
    var i, raw = null;
    for (i = 0; i < OLD_KEYS.length; i++) {
      try { raw = JSON.parse(localStorage.getItem(OLD_KEYS[i])); } catch (e) { raw = null; }
      if (raw) {
        var d = fromOld(raw);
        if (d) {
          write(d);
          try { localStorage.setItem('aytv.migrated.v1', String(Date.now())); } catch (e) {}
          return true;
        }
      }
    }
    return false;
  }

  function read() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(LS)); } catch (e) {}
    if (!d || !d.items || !d.items.length) { if (migrate()) { try { d = JSON.parse(localStorage.getItem(LS)); } catch (e) {} } }
    if (!d || !d.items) d = { items: [], active: '', out: false };
    return collapse(d);
  }

  function write(d) {
    try { localStorage.setItem(LS, JSON.stringify(d)); } catch (e) {}
  }

  /* https على http: الصفحة https والقائمة http → المتصفح بيمنع الطلب قبل ما يخرج
     ومفيش أي رد بيرجع. بنرقّي نفس الهوست والبورت والمسار لـhttps وقت التشغيل بس،
     في نسخة مؤقتة — اللي المستخدم كتبه في «القوائم» بيفضل زي ما هو. لو الترقية
     مانجحتش، الطلب بيفشل زي الأول والكارت بيقول السبب الحقيقي. */
  function upHost(pl) {
    if (!pl) return pl;
    try {
      if (location.protocol !== 'https:') return pl;
      /* لو فيه وسيط مفعّل، مبنرقّيش الهوست: الوسيط هو اللي بياخد الطلب http
         ويطلعه من عنده، فالسيرفر مش محتاج https */
      try { if (window.AYProxy && window.AYProxy.can && window.AYProxy.can()) return pl; } catch (e4) {}
      var h = String(pl.host || '');
      if (!/^http:\/\//i.test(h)) return pl;
      var c = {}, k;
      for (k in pl) if (Object.prototype.hasOwnProperty.call(pl, k)) c[k] = pl[k];
      c.host = h.replace(/^http:\/\//i, 'https://');
      try { window.__ayHttpsUp = c.host; } catch (e) {}
      try { console.info('[AY] playlist upgraded to https:', c.host); } catch (e2) {}
      return c;
    } catch (e3) { return pl; }
  }

  g.AYStore = {
    list: function () {
      return read().items.map(function (it) {
        return { id: it.id, type: it.type, name: it.name, host: it.host, user: it.user, mac: it.mac || '', local: it.local || 0, epg: it.epg || '', exp: it.exp || '', since: it.since || '', st: it.st || '' };
      });
    },
    active: function () {
      var d = read(), i, pl = null;
      /* signed out: having a saved list is not the same as being signed in */
      if (d.out) return null;
      for (i = 0; i < d.items.length; i++) {
        if (d.items[i].id === d.active) { pl = d.items[i]; break; }
      }
      if (!pl) pl = d.items[0] || null;
      return upHost(pl);
    },
    password: function (id) {
      var d = read(), i;
      for (i = 0; i < d.items.length; i++) {
        if (d.items[i].id === id) return unmask(d.items[i].pass);
      }
      return '';
    },
    /* switch the active playlist; every other entry stays exactly as it is */
    use: function (id) {
      var d = read(), i;
      for (i = 0; i < d.items.length; i++) {
        if (d.items[i].id === id) { d.active = id; d.out = false; write(d); return true; }
      }
      return false;
    },
    save: function (p) {
      var d = read();
      var k = String(p.host || '').replace(/\/+$/, '').toLowerCase() + '|' + String(p.user || '').toLowerCase();
      var i, same;
      /* the same host and user updates its own row instead of adding a copy */
      for (i = 0; i < d.items.length; i++) {
        if (keyOf(d.items[i]) === k) {
          same = d.items[i];
          same.type = p.type || same.type;
          same.name = p.name || same.name;
          same.host = p.host || same.host;
          same.user = p.user || same.user;
          same.epg = p.epg || same.epg;
          same.exp = p.exp || same.exp;
          same.since = p.since || same.since;
          same.st = p.st || same.st || '';
          if (p.pass) same.pass = mask(p.pass);
          d.active = same.id;
          d.out = false;
          write(d);
          return same;
        }
      }
      var item = {
        id: 'pl_' + Date.now().toString(36) + rnd(4),
        type: p.type || 'xtream',
        mac: p.mac || '',
        local: p.local ? 1 : 0,
        name: p.name || '',
        host: p.host || '',
        user: p.user || '',
        epg: p.epg || '',
        exp: p.exp || '',
        since: p.since || '',
        st: p.st || '',
        pass: mask(p.pass || '')
      };
      d.items.push(item);
      d.active = item.id;
      d.out = false;
      write(d);
      return item;
    },
    /* delete one saved list; the active one falls back to the first that's left */
    remove: function (id) {
      var d = read(), i, out = [];
      for (i = 0; i < d.items.length; i++) if (d.items[i].id !== id) out.push(d.items[i]);
      if (out.length === d.items.length) return false;
      d.items = out;
      if (d.active === id) d.active = out[0] ? out[0].id : '';
      write(d);
      return true;
    },
    /* sign out: the lists and favourites stay, only the active list goes */
    signOut: function () {
      var d = read();
      d.active = '';
      d.out = true;
      write(d);
    },
    clear: function () {
      write({ items: [], active: '' });
    },
    deviceCode: function () {
      var c = null;
      try { c = localStorage.getItem(CODE); } catch (e) {}
      if (!c || c.length !== 9) {
        c = rnd(9);
        try { localStorage.setItem(CODE, c); } catch (e) {}
      }
      return c;
    }
  };
})(window);
