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

  /* ---------- التخزين: IndexedDB مش localStorage ----------
     قايمة ٣٤ ميجا بتتحوّل ٢٩ ميجا JSON، وlocalStorage سقفه ٥–١٠ ميجا، فالحفظ
     كان بيفشل بصمت وكل فتحة تعيد التحميل. IndexedDB بياخد الحجم ده، وبيحفظ
     الحقول كمصفوفات بدل كائنات عشان الحجم ينزل. */
  var DBN = 'aytv-m3u', STORE = 'lists', memCache = {};

  function idb() {
    return new Promise(function (res, rej) {
      if (!g.indexedDB) { rej(new Error('no-idb')); return; }
      var r = g.indexedDB.open(DBN, 1);
      r.onupgradeneeded = function () { try { r.result.createObjectStore(STORE); } catch (e) {} };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error || new Error('idb')); };
    });
  }
  function dbGet1(db, key) {
    return new Promise(function (res) {
      var t = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      t.onsuccess = function () { res(t.result || null); };
      t.onerror = function () { res(null); };
    });
  }
  function dbPut1(db, key, val) {
    return new Promise(function (res) {
      var t = db.transaction(STORE, 'readwrite').objectStore(STORE).put(val, key);
      t.oncomplete = function () { res(true); };
      t.onerror = function () { res(false); };
    });
  }
  var CHUNK = 5000;
  /* القايمة بتتكتب على دفعات ٥٠٠٠ صف، كل دفعة في معاملة لوحدها: الكتابة كلها
     مرة واحدة كانت بتعمل long task نص ثانية والشاشة بتتجمّد */
  function idbGet(id) {
    return idb().then(function (db) {
      return dbGet1(db, id).then(function (meta) {
        if (!meta || !meta.count) return meta && meta.rows ? meta : null;
        var parts = meta.parts || Math.ceil(meta.count / CHUNK), rows = [], i = 0;
        function step() {
          if (i >= parts) return { at: meta.at, etag: meta.etag, lm: meta.lm, rows: rows };
          return dbGet1(db, id + '#' + i).then(function (part) {
            if (part && part.length) { var k; for (k = 0; k < part.length; k++) rows.push(part[k]); }
            i++;
            return step();
          });
        }
        return step();
      });
    }).catch(function () { return null; });
  }
  function idbPut(id, rec) {
    return idb().then(function (db) {
      var rows = rec.rows || [], parts = Math.ceil(rows.length / CHUNK), i = 0;
      var meta = { at: rec.at, etag: rec.etag, lm: rec.lm, count: rows.length, chunk: CHUNK, parts: parts };
      return dbPut1(db, id, meta).then(function () {
        function step() {
          if (i >= parts) return true;
          var at = i;
          i++;
          return dbPut1(db, id + '#' + at, rows.slice(at * CHUNK, (at + 1) * CHUNK)).then(step);
        }
        return step();
      });
    }).catch(function () { return false; });
  }

  /* صف واحد لكل قناة: [الاسم، القسم، اللوجو، الرابط، الرقم] — نفس البيانات
     بمساحة أقل بكتير من كائن بمفاتيح */
  function toRows(list) {
    var out = [], i;
    for (i = 0; i < list.length; i++) {
      var c = list[i];
      out.push([c.name, c.category_name, c.stream_icon, c.url, c.num]);
    }
    return out;
  }
  function fromRows(rows) {
    var out = [], i, id = 5000;
    for (i = 0; i < rows.length; i++) {
      var r = rows[i] || [];
      out.push({
        stream_id: 'm' + (id++), num: r[4] || (i + 1), name: r[0] || ('قناة ' + (i + 1)),
        stream_icon: r[2] || '', category_name: r[1] || 'قنوات', category_id: r[1] || 'قنوات',
        url: r[3] || '', isM3U: true, status: 'on'
      });
    }
    return out;
  }

  /* ---------- قراءة تدفّق ----------
     مفيش r.text() ولا string واحد ٣١ ميجا: بنقرا قطع، وبنفكّها TextDecoder،
     وبنقطّع الأسطر أثناء القراءة. كل قطعة بترجّع التحكّم للمتصفح، فالشاشة
     بتفضل حيّة. */
  function parseLine(st, line, out) {
    line = String(line || '').replace(/^\s+|\s+$/g, '');
    if (!line) return;
    if (/^#EXTINF/i.test(line)) { st.cur = line; return; }
    if (/^#EXTGRP:/i.test(line)) {
      if (st.cur && !attr(st.cur, 'group-title')) st.cur = st.cur + ' group-title="' + line.slice(8).trim() + '"';
      return;
    }
    if (line.charAt(0) === '#') return;
    if (!st.cur) return;
    var url = line;
    if (!/^https?:\/\//i.test(url) && !/^rtmp|^udp|^rtp/i.test(url)) { st.cur = null; return; }
    var nm = nameOf(st.cur);
    var grp = cleanName(attr(st.cur, 'group-title')) || 'قنوات';
    var key = nm + '|' + url;
    if (st.seen[key]) { st.cur = null; return; }
    st.seen[key] = 1;
    var logo = attr(st.cur, 'tvg-logo') || '';
    out.push({
      stream_id: 'm' + (5000 + out.length), num: out.length + 1, name: nm,
      stream_icon: logo, category_name: grp, category_id: grp,
      url: url, isM3U: true, status: 'on'
    });
    /* الصف بيتجهّز أثناء القراءة، مش في لفة تانية على ١١٩ ألف عنصر بعد التحميل */
    if (st.rows) st.rows.push([nm, grp, logo, url, out.length]);
    st.cur = null;
  }

  function streamLoad(url, cb) {
    var ctrl = null, timer = 0, stopped = false;
    try { ctrl = new AbortController(); } catch (e) { ctrl = null; }
    /* مهلة ٦٠ ثانية، وزر إلغاء بيوقفها من غير ما يعلّق الشاشة */
    timer = setTimeout(function () { stopped = true; try { if (ctrl) ctrl.abort(); } catch (e) {} }, 60000);
    function stop() { stopped = true; try { if (ctrl) ctrl.abort(); } catch (e) {} clearTimeout(timer); }
    function run() {
      var opts = { cache: 'no-store' };
      if (ctrl) opts.signal = ctrl.signal;
      return fetch(url, opts).then(function (r) {
        if (!r || !r.ok) { var er = { status: r ? r.status : 0 }; if (!r) er.net = true; throw er; }
        var etag = '', lm = '';
        try { etag = r.headers.get('ETag') || ''; } catch (e) {}
        try { lm = r.headers.get('Last-Modified') || ''; } catch (e) {}
        if (!r.body || !r.body.getReader) {
          /* متصفح قديم مالوش تدفّق: بنقرا النص كامل ونقطّعه سطر سطر */
          return r.text().then(function (txt) {
            var out = [], st = { cur: null, seen: {}, n: 0 };
            var lines = String(txt || '').split(/\r?\n/), i;
            for (i = 0; i < lines.length; i++) parseLine(st, lines[i], out);
            cb(null, out, { done: true, etag: etag, lm: lm });
            return out;
          });
        }
        var reader = r.body.getReader(), dec = new TextDecoder(), buf = '';
        var rows = [];
        var out = [], st = { cur: null, seen: {}, n: 0, rows: rows }, last = 0, first = 0, bytes = 0, chunks = 0;
        function pump() {
          if (stopped) return Promise.resolve(out);
          return reader.read().then(function (chunk) {
            if (chunk.done) {
              /* آخر قطعة ممكن يكون فيها أسطر كتير متجمّدة من الyield: بنفكّها كلها */
              if (buf) {
                var rest = buf.split('\n'), ri;
                for (ri = 0; ri < rest.length; ri++) parseLine(st, rest[ri].replace(/\r$/, ''), out);
                buf = '';
              }
              clearTimeout(timer);
              cb(null, out, { done: true, etag: etag, lm: lm, bytes: bytes, chunks: chunks, rows: rows });
              return out;
            }
            bytes += chunk.value.length; chunks++;
            buf += dec.decode(chunk.value, { stream: true });
            var nl = -1, from = 0, done = 0;
            /* ٤٠٠٠ سطر في المهمة الواحدة وبعدها بنسلّم الشاشة: القطع الكبيرة
               كانت بتعمل مهمة طويلة ٣٠٠ms */
            while ((nl = buf.indexOf('\n', from)) >= 0) {
              parseLine(st, buf.slice(from, nl).replace(/\r$/, ''), out);
              from = nl + 1;
              done++;
              if (done >= 4000) break;
            }
            buf = buf.slice(from);
            if (done >= 4000) {
              var nowY = Date.now();
              if (out.length && (first === 0 || nowY - last > 200)) { first = 1; last = nowY; cb(null, out, { progress: true }); }
              return new Promise(function (r) { setTimeout(r, 0); }).then(pump);
            }
            var now = Date.now();
            /* أول دفعة بتطلع فوراً (٢٠٠ عنصر)، وبعدها تحديث كل ٢٠٠ms */
            if (out.length && (first === 0 || now - last > 200)) {
              first = 1; last = now;
              cb(null, out, { progress: true });
            }
            return pump();
          });
        }
        return pump();
      });
    }
    return run().catch(function (e) {
      clearTimeout(timer);
      if (stopped) { cb({ cancel: true }); return; }
      cb(e && (e.status || e.net) ? e : { net: true });
    });
  }

  /* آخر نتيجة محفوظة بترسم فوراً، والتحديث بيجري في الخلفية والقايمة القديمة
     بتفضل شغالة لحد ما الجديدة تخلص */
  var JOBS = {};
  /* طلب واحد لكل قايمة: شاشة القنوات بتطلب التصنيفات والقنوات في نفس الوقت،
     وكان بيحصل تحميلين متوازيين لنفس الملف بيتنافسوا على الشاشة */
  function load(pl, cb) {
    if (!pl) { cb({ empty: true }); return; }
    if (pl.local) {
      var raw = readText(pl.id), local = raw ? parse(raw) : [];
      if (!local.length) { cb({ empty: true }); return; }
      cb(null, local, { done: true, local: true });
      return;
    }
    var url = String(pl.host || '');
    if (!/^https?:\/\//i.test(url)) { cb({ bad: true }); return; }
    var hit = memCache[pl.id];
    if (hit && hit.list && hit.list.length) { cb(null, hit.list, { done: true, cached: true }); }
    var job = JOBS[pl.id];
    if (!job) { job = JOBS[pl.id] = { subs: [], list: null, done: false, started: false }; }
    job.subs.push(cb);
    /* مشترك وصل متأخر: بياخد اللي اتبنى لحد دلوقتي فوراً */
    if (job.list && job.list.length) { try { cb(null, job.list, { progress: !job.done }); } catch (e) {} }
    if (job.started) return;
    job.started = true;
    function emit(err, list, meta) {
      if (list) { job.list = list; memCache[pl.id] = { list: list }; }
      if (meta && meta.done) job.done = true;
      var i, subs = job.subs.slice();
      for (i = 0; i < subs.length; i++) { try { subs[i](err, list, meta || {}); } catch (e) {} }
    }
    idbGet(pl.id).then(function (rec) {
      if (rec && rec.rows && rec.rows.length) {
        var list = fromRows(rec.rows);
        job.list = list;
        memCache[pl.id] = { list: list };
        emit(null, list, { done: true, cached: true, at: rec.at });
      }
      streamLoad(url, function (err, list2, meta) {
        if (err) { emit(err); return; }
        if (meta && meta.done) {
          idbPut(pl.id, { at: Date.now(), etag: meta.etag || '', lm: meta.lm || '', rows: (meta && meta.rows) || toRows(list2) });
        }
        emit(null, list2, meta || {});
      });
    });
  }

  /* قايمة مستوردة من ملف على الجهاز: النص بيتحفظ جنب القايمة */
  function textKey(id) { return 'aytv.m3utext.v1.' + id; }
  function saveText(id, text) {
    try { localStorage.setItem(textKey(id), String(text || '')); return true; } catch (e) { return false; }
  }
  function readText(id) {
    try { return localStorage.getItem(textKey(id)) || ''; } catch (e) { return ''; }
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
