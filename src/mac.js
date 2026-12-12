/* Stalker / MAC portal client. ES5 + XHR, same rules as data.js.

   A MAC portal authenticates the device, not a username: the box sends its MAC
   with a handshake, gets a token, then asks for the channel list with that
   token. A page cannot set a cookie for someone else's domain, so the MAC goes
   as a query parameter - portals that insist on the cookie refuse, and then the
   screen says so instead of pretending it worked. Nothing here is invented:
   every list and every stream comes from the portal's own answer. */
(function (g) {
  'use strict';

  var TIMEOUT = 9000;

  function norm(portal) {
    var h = String(portal || '').trim().replace(/\/+$/, '');
    if (h && !/^https?:\/\//i.test(h)) h = 'http://' + h;
    return h;
  }

  /* 00:1A:79:12:34:56 — accept 12 hex digits with any of : - . or nothing */
  function macOk(mac) {
    var m = String(mac || '').trim().replace(/[^0-9a-fA-F]/g, '');
    return m.length === 12;
  }
  function macNorm(mac) {
    var m = String(mac || '').trim().replace(/[^0-9a-fA-F]/g, '').toUpperCase();
    if (m.length !== 12) return '';
    var out = [], i;
    for (i = 0; i < 12; i += 2) out.push(m.substr(i, 2));
    return out.join(':');
  }

  function get(url, cb) {
    var x = new XMLHttpRequest();
    var done = false;
    function fin(err, body) { if (done) return; done = true; cb(err, body); }
    try {
      x.open('GET', url, true);
      x.timeout = TIMEOUT;
      x.onreadystatechange = function () {
        if (x.readyState !== 4) return;
        if (x.status >= 200 && x.status < 300) fin(null, x.responseText || '');
        else fin({ status: x.status || 0 }, '');
      };
      x.ontimeout = function () { fin({ status: 0 }, ''); };
      x.onerror = function () { fin({ status: 0 }, ''); };
      x.send();
    } catch (e) { fin({ status: 0 }, ''); }
  }

  /* Stalker wraps its answers: {"js":{"token":"..."}} */
  function unwrap(body) {
    var j = null;
    try { j = JSON.parse(body); } catch (e) { return null; }
    if (j && j.js !== undefined) return j.js;
    return j;
  }

  function api(portal, params, cb) {
    var q = [];
    for (var k in params) if (params.hasOwnProperty(k)) q.push(k + '=' + encodeURIComponent(params[k]));
    get(portal + '/portal.php?' + q.join('&'), function (err, body) {
      if (err) { cb(err, null); return; }
      var js = unwrap(body);
      if (js === null) { cb({ status: 0, bad: true }, null); return; }
      cb(null, js);
    });
  }

  /* handshake -> profile -> itv list. One at a time, in that order. */
  function connect(portalRaw, macRaw, cb) {
    var portal = norm(portalRaw), mac = macNorm(macRaw);
    if (!portal) { cb({ why: 'portal' }); return; }
    if (!mac) { cb({ why: 'mac' }); return; }
    api(portal, { type: 'stb', action: 'handshake', token: '', mac: mac, JsHttpRequest: '1-xml' }, function (e1, js1) {
      if (e1 || !js1 || !js1.token) { cb({ why: 'no-handshake', status: e1 && e1.status }); return; }
      var token = js1.token;
      api(portal, { type: 'stb', action: 'get_profile', hd: '1', ver: 'ImageDescription: 0.2.18', token: token, mac: mac, JsHttpRequest: '1-xml' }, function (e2, js2) {
        if (e2 || !js2) { cb({ why: 'no-profile', status: e2 && e2.status }); return; }
        var p = js2.profile_info || js2;
        cb(null, {
          portal: portal,
          mac: mac,
          token: token,
          login: String(p.login || p.name || ''),
          exp: p.phone || p.end_date || '',
          raw: p
        });
      });
    });
  }

  /* the channel list: js.data[] with id, name, tv_genre_id, logo, cmd */
  function channels(session, cb) {
    if (!session || !session.token) { cb({ why: 'nosession' }); return; }
    api(session.portal, {
      type: 'itv', action: 'get_ordered_list', force_ch_link_check: '', fav: '0',
      sortby: 'number', hd: '0', token: session.token, mac: session.mac, JsHttpRequest: '1-xml'
    }, function (err, js) {
      if (err || !js || !js.data) { cb({ why: 'nolist', status: err && err.status }); return; }
      var out = [], i, ch;
      for (i = 0; i < js.data.length; i++) {
        ch = js.data[i];
        if (!ch || !ch.cmd) continue;
        out.push({
          stream_id: String(ch.id),
          num: String(ch.number || (i + 1)),
          name: String(ch.name || ''),
          stream_icon: String(ch.logo || ''),
          category_id: String(ch.tv_genre_id || ''),
          cmd: String(ch.cmd || '')
        });
      }
      cb(null, out);
    });
  }

  /* the cmd is «ffmpeg http://…» or a bare url */
  function urlOf(cmd) {
    var s = String(cmd || '').trim();
    var m = s.match(/https?:\/\/\S+/);
    return m ? m[0] : s;
  }

  /* one handshake per list, reused for ten minutes: a portal counts sessions
     and a second handshake can drop the first */
  function session(pl, cb) {
    var key = 'aytv.mac.sess';
    var portal = norm(pl && pl.host), mac = macNorm(pl && pl.mac);
    try {
      var c = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (c && c.portal === portal && c.mac === mac && (Date.now() - (c.at || 0)) < 600000) { cb(null, c); return; }
    } catch (e) {}
    connect(portal, mac, function (err, s) {
      if (err) { cb(err); return; }
      s.at = Date.now();
      try { sessionStorage.setItem(key, JSON.stringify(s)); } catch (e) {}
      cb(null, s);
    });
  }

  g.AYMac = {
    session: session,
    norm: norm,
    macOk: macOk,
    macNorm: macNorm,
    connect: connect,
    channels: channels,
    urlOf: urlOf
  };
})(window);
