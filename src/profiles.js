/* Yasin player — one device, several people.
   Each profile keeps its own favourites, its own «كمّل مشاهدة» and its own
   history. The three stores that belong to a person are the only ones scoped:
   the playlist, the settings and the cache stay shared, because a subscription
   is the house's, not a person's. */
(function (g) {
  'use strict';
  var PROF = 'aytv.profiles.v1';
  /* the stores that belong to one person */
  var KEYS = ['aytv.pos.v1', 'aytv.fav.ch.v1', 'aytv.fav.work.v1', 'aytv.recent.v1'];

  var data = null;
  try { data = JSON.parse(localStorage.getItem(PROF) || 'null'); } catch (e) { data = null; }
  if (!data || !Array.isArray(data.list) || !data.list.length) {
    data = { list: [{ id: 'p1', name: 'أحمد', mark: 'أ' }], active: 'p1' };
    try { localStorage.setItem(PROF, JSON.stringify(data)); } catch (e) {}
  }
  if (!data.active || !find(data.active)) data.active = data.list[0].id;

  function find(id) {
    var i;
    for (i = 0; i < data.list.length; i++) if (data.list[i].id === id) return data.list[i];
    return null;
  }
  function save() {
    try { localStorage.setItem(PROF, JSON.stringify(data)); } catch (e) {}
  }
  function scoped(k) {
    return KEYS.indexOf(String(k)) > -1 ? String(k) + '.' + data.active : String(k);
  }

  /* the first run on a device that already has data: what is there belongs to
     the first profile, so it is copied over instead of disappearing */
  (function migrate() {
    var i, k, old;
    for (i = 0; i < KEYS.length; i++) {
      k = KEYS[i];
      try {
        if (localStorage.getItem(k + '.' + data.active) !== null) continue;
        old = localStorage.getItem(k);
        if (old !== null) localStorage.setItem(k + '.' + data.active, old);
      } catch (e) {}
    }
  })();

  /* every read and write of those stores goes through the active profile */
  var rawGet = localStorage.getItem.bind(localStorage);
  var rawSet = localStorage.setItem.bind(localStorage);
  var rawDel = localStorage.removeItem.bind(localStorage);
  try {
    localStorage.getItem = function (k) { return rawGet(scoped(k)); };
    localStorage.setItem = function (k, v) { return rawSet(scoped(k), v); };
    localStorage.removeItem = function (k) { return rawDel(scoped(k)); };
  } catch (e) {}

  function mark(name) {
    var t = String(name || '').replace(/^[\s\u064B-\u0652]+/, '');
    return t ? t.charAt(0) : '•';
  }

  /* أول ما التطبيق يفتح: البروفايل النشط أطفال؟ يبقى وضع الأطفال شغّال */
  try { if (window.AYKids) window.AYKids.set(!!(find(data.active) || {}).kids); } catch (e) {}

  g.AYProfiles = {
    list: function () { return data.list.slice(); },
    active: function () { return find(data.active) || data.list[0]; },
    activeId: function () { return data.active; },
    setActive: function (id) {
      if (!find(id)) return false;
      data.active = id;
      save();
      return true;
    },
    add: function (name) {
      var nm = String(name || '').trim();
      if (!nm) return null;
      var p = { id: 'p' + Date.now().toString(36), name: nm, mark: mark(nm) };
      data.list.push(p);
      save();
      return p;
    },
    rename: function (id, name) {
      var p = find(id);
      if (!p || !String(name || '').trim()) return false;
      p.name = String(name).trim();
      p.mark = mark(p.name);
      save();
      return true;
    },
    remove: function (id) {
      if (data.list.length < 2) return false;
      var i, out = [];
      for (i = 0; i < data.list.length; i++) if (data.list[i].id !== id) out.push(data.list[i]);
      data.list = out;
      if (data.active === id) data.active = out[0].id;
      save();
      return true;
    },
    /* بروفايل الأطفال: علامة على البروفايل نفسه. لما يبقى هو النشط، وضع
       الأطفال بيتفعّل تلقائيًا، والخروج منه محتاج الكود */
    isKids: function (id) { var p = find(id || data.active); return !!(p && p.kids); },
    setKids: function (id, on) {
      var p = find(id || data.active);
      if (!p) return false;
      p.kids = !!on;
      save();
      try { if (window.AYKids) window.AYKids.set(!!on && p.id === data.active); } catch (e) {}
      return true;
    },
    /* a switch changes which stores are read, so the screen reloads */
    use: function (id) {
      if (!this.setActive(id)) return false;
      location.reload();
      return true;
    }
  };
})(window);
