/* An M3U list is a text file, not a panel: no player_api, no user, no
   password. The app used to send /player_api.php at it and get a 404, so a
   pasted M3U link produced an empty app. This reads the file itself and turns
   every #EXTINF entry into a channel the rest of the app already understands. */
(function (g) {
  'use strict';

  var KEY = 'aytv.m3u.v1.';
  var TTL = 10 * 60 * 1000;

  function attr(line, name) {
    /* attributes live inside quotes, and a quoted value can carry commas of its
       own (a User-Agent string, a list of groups) */
    var m = new RegExp(name + '\\s*=\\s*"([^"]*)"', 'i').exec(line);
    return m ? m[1] : '';
  }

  /* The name is what comes after the last comma that is not inside quotes.
     Splitting on the first comma put the User-Agent and the attribute list
     inside the channel name: «…Safari/537.36" group-title="News",101tv Malaga». */
  function splitName(line) {
    var inQ = false, cut = -1, i, ch;
    for (i = 0; i < line.length; i++) {
      ch = line.charAt(i);
      if (ch === '"') inQ = !inQ;
      else if (ch === ',' && !inQ) cut = i;
    }
    if (cut < 0) return '';
    return line.slice(cut + 1);
  }

  function cleanName(n) {
    var s = String(n || '');
    /* a name that still carries the attributes is not a name */
    s = s.replace(/[a-z-]+\s*=\s*"[^"]*"/gi, ' ');
    s = s.replace(/group-title|tvg-id|tvg-logo|tvg-name/gi, ' ');
    s = s.replace(/["']/g, '');
    s = s.replace(/\s*\((1080p|720p|480p|360p|HD|SD|4K|FHD)\)\s*/gi, ' ');
    s = s.replace(/\s*\[[^\]]*\]\s*/g, ' ');
    s = s.replace(/\s{2,}/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '');
    return s;
  }

  function nameOf(line) {
    var n = cleanName(splitName(line));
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
      /* a group name can carry the same pollution; it is a label, not markup */
      var grp = cleanName(attr(cur, 'group-title')) || 'قنوات';
      if (!nm || seen[nm + '|' + url]) { cur = null; continue; }
      seen[nm + '|' + url] = 1;
      var group = grp;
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
  /* a list imported from a file on the device: the text is kept next to the
     playlist, so the app reads it the same way it reads a link - and the file
     itself is never needed again */
  function textKey(id) { return 'aytv.m3utext.v1.' + id; }
  function saveText(id, text) {
    try { localStorage.setItem(textKey(id), String(text || '')); return true; } catch (e) { return false; }
  }
  function readText(id) {
    try { return localStorage.getItem(textKey(id)) || ''; } catch (e) { return ''; }
  }

  function load(pl, cb) {
    if (!pl) { cb({ empty: true }); return; }
    var hit = cacheGet(pl);
    if (hit) { cb(null, hit); }
    if (pl.local) {
      var raw = readText(pl.id);
      var local = raw ? parse(raw) : [];
      if (!local.length) { if (!hit) cb({ empty: true }); return; }
      cacheSet(pl, local);
      if (!hit) cb(null, local);
      return;
    }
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

  g.AYM3U = { parse: parse, load: load, groups: groups, saveText: saveText, readText: readText };
})(window);
