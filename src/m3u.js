/* An M3U list is a text file, not a panel: no player_api, no user, no
   password. The app used to send /player_api.php at it and get a 404, so a
   pasted M3U link produced an empty app. This reads the file itself and turns
   every #EXTINF entry into a channel the rest of the app already understands. */
(function (g) {
  'use strict';

  var KEY = 'aytv.m3u.v1.';
  var TTL = 10 * 60 * 1000;

  function attr(line, name) {
    var m = new RegExp(name + '="([^"]*)"', 'i').exec(line);
    return m ? m[1] : '';
  }

  function nameOf(line) {
    var i = line.indexOf(',');
    if (i < 0) return '';
    var n = line.slice(i + 1).trim();
    /* providers append the quality and a note after the name */
    n = n.replace(/\s*\((1080p|720p|480p|HD|SD|4K)\)\s*/i, ' ').replace(/\s*\[[^\]]*\]\s*$/, '').trim();
    return n || 'قناة';
  }

  /* #EXTINF:-1 tvg-id="…" tvg-logo="…" group-title="…",Name\nurl */
  function parse(text) {
    var lines = String(text || '').split(/\r?\n/);
    var out = [], seen = {}, i, cur = null, id = 5000;
    for (i = 0; i < lines.length; i++) {
      var line = lines[i].replace(/^\s+|\s+$/g, '');
      if (!line) continue;
      if (/^#EXTINF/i.test(line)) { cur = line; continue; }
      if (line.charAt(0) === '#') continue;
      if (!cur) continue;
      var url = line;
      if (!/^https?:\/\//i.test(url) && !/^rtmp|^udp|^rtp/i.test(url)) { cur = null; continue; }
      var nm = nameOf(cur);
      if (!nm || seen[nm + '|' + url]) { cur = null; continue; }
      seen[nm + '|' + url] = 1;
      var group = attr(cur, 'group-title') || 'قنوات';
      out.push({
        stream_id: 'm' + (id++),
        num: out.length + 1,
        name: nm,
        stream_icon: attr(cur, 'tvg-logo') || '',
        category_name: group,
        category_id: group,
        url: url,
        isM3U: true,
        status: 'on'
      });
      cur = null;
    }
    return out;
  }

  function cacheGet(pl) {
    try {
      var rec = JSON.parse(localStorage.getItem(KEY + pl.id) || 'null');
      if (rec && rec.ts && (Date.now() - rec.ts) < TTL && rec.list && rec.list.length) return rec.list;
    } catch (e) {}
    return null;
  }

  function cacheSet(pl, list) {
    try { localStorage.setItem(KEY + pl.id, JSON.stringify({ ts: Date.now(), list: list })); } catch (e) {}
  }

  /* the list is fetched once and kept for ten minutes: a channel list does not
     change between two taps, and the player must not wait on it */
  function load(pl, cb) {
    if (!pl) { cb({ empty: true }); return; }
    var hit = cacheGet(pl);
    if (hit) { cb(null, hit); }
    var url = String(pl.host || '');
    if (!/^https?:\/\//i.test(url)) { if (!hit) cb({ bad: true }); return; }
    var x = new XMLHttpRequest();
    x.open('GET', url, true);
    x.timeout = 20000;
    x.onload = function () {
      var list = parse(x.responseText || '');
      if (!list.length) { if (!hit) cb({ empty: true }); return; }
      cacheSet(pl, list);
      if (!hit) cb(null, list);
    };
    x.onerror = function () { if (!hit) cb({ net: true }); };
    x.ontimeout = function () { if (!hit) cb({ net: true }); };
    try { x.send(); } catch (e) { if (!hit) cb({ net: true }); }
  }

  function groups(list) {
    var seen = {}, out = [], i;
    for (i = 0; i < list.length; i++) {
      var k = String(list[i].category_name || 'قنوات');
      if (seen[k]) continue;
      seen[k] = 1;
      out.push({ category_id: k, category_name: k });
    }
    return out;
  }

  g.AYM3U = { parse: parse, load: load, groups: groups };
})(window);
