/* Yasin player — الريموت من الموبايل على نفس الواي فاي.
   الشكل: التلفاز بيعرض كود من ٩ حروف، والموبايل بيفتح صفحة التحكم ويدخل الكود،
   وكل زرار بيتحول لضغطة كيبورد عادية على صفحة التلفاز — يعني نفس مسار
   أزرار الريموت الحقيقي، من غير ما نلمس أي ملف مجمّد.
   النقل كله ورا واجهة واحدة (poll/send) عشان مسار الـWorker يتحط بعدين
   من غير ما يتغير أي حاجة فوقه. */
(function (g) {
  'use strict';
  var KEY = 'aytv.remote.v1';
  var ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   /* من غير 0/O/1/I */
  var st = { on: false, code: '', base: '' };
  try { var raw = JSON.parse(localStorage.getItem(KEY) || 'null'); if (raw) { st.on = !!raw.on; st.code = String(raw.code || ''); st.base = String(raw.base || ''); } } catch (e) {}

  function save() { try { localStorage.setItem(KEY, JSON.stringify({ on: st.on, code: st.code, base: st.base, ts: Date.now() })); } catch (e) {} }
  function newCode() {
    var s = '', i;
    for (i = 0; i < 9; i++) s += ALPHA.charAt(Math.floor(Math.random() * ALPHA.length));
    return s;
  }
  /* عنوان التلفاز على الشبكة: ١) الجسر بيدّيه، ٢) عنوان كتبه المستخدم،
     ٣) العنوان اللي الصفحة نفسها متقدّمة منه — بشرط يكون عنوان شبكة حقيقي.
     localhost/127.0.0.1 مايتعرضوش أبدًا: الموبايل مش هيوصل بيهم لحاجة. */
  function bridgeUrl() {
    var b = '';
    try {
      var B = window.YasinPair;
      if (B) {
        if (typeof B.url === 'function') b = B.url() || '';
        else if (typeof B.url === 'string') b = B.url;
      }
    } catch (e) { b = ''; }
    return String(b || '');
  }
  function hostIsReal(h) { return !!h && !/^(localhost|127\.|0\.0\.0\.0|::1|\[::1\])$/i.test(String(h)); }
  function tvBase() {
    var b = bridgeUrl();
    if (!b && st.base) b = st.base;
    if (!b && /^https?:$/.test(location.protocol) && hostIsReal(location.hostname)) {
      b = location.origin + location.pathname.replace(/[^\/]*$/, '');
    }
    if (b && !/^https?:\/\//i.test(b)) b = 'http://' + b;
    b = String(b || '').replace(/\/+$/, '');
    return b ? b + '/' : '';
  }
  function base() { return tvBase(); }

  /* ---- النقل: واجهة واحدة، وتحتيها أكتر من طريقة ---- */
  function lanTransport() {
    return {
      name: 'lan',
      ready: function () { return /^https?:/.test(location.protocol) || !!(window.YasinPair && window.YasinPair.url); },
      poll: function (code, cb) {
        var url = base() + 'remote/poll?code=' + encodeURIComponent(code) + '&t=' + Date.now();
        fetch(url, { cache: 'no-store' })
          .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .then(function (j) {
            if (!j || j.ok !== true) throw new Error('رد مرفوض');
            cb(null, (j && j.keys) || []);
          })
          .catch(function (e) { cb(e || { net: 1 }); });
      },
      send: function (code, key, cb) {
        fetch(base() + 'remote/send', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: code, key: key })
        })
          .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .then(function (j) { if (!j || j.ok !== true) throw new Error('التلفاز رفض'); if (cb) cb(null, j); })
          .catch(function (e) { if (cb) cb(e || { net: 1 }); });
      }
    };
  }
  /* مسار الـWorker: معلّق لحد ما بروتوكوله يبقى معروف — نفس الواجهة بالظبط */
  function workerTransport() {
    return {
      name: 'worker', ready: function () { return false; },
      poll: function (code, cb) { cb({ pending: 1 }); },
      send: function (code, key, cb) { if (cb) cb({ pending: 1 }); }
    };
  }
  var TR = { lan: lanTransport(), worker: workerTransport() };
  var current = TR.lan;

  var timer = null, lastErr = '', lastKey = '', lastAt = 0, sent = 0, recv = 0;
  function dispatch(k) {
    var map = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', ok: 'Enter',
      back: 'Escape', play: ' ', home: 'Home', menu: 'm', volup: 'AudioVolumeUp', voldown: 'AudioVolumeDown', mute: 'AudioVolumeMute' };
    var key = map[k] || k;
    var opts = { key: key, code: key === ' ' ? 'Space' : key, bubbles: true, cancelable: true };
    try { document.dispatchEvent(new KeyboardEvent('keydown', opts)); } catch (e) { return false; }
    try { document.dispatchEvent(new KeyboardEvent('keyup', opts)); } catch (e) {}
    lastKey = k; lastAt = Date.now(); recv++;
    return true;
  }
  function tick() {
    if (!st.on || !st.code) return;
    current.poll(st.code, function (err, keys) {
      if (err) { lastErr = (err && (err.message || (err.net ? 'الشبكة' : 'خطأ'))) || 'خطأ'; return; }
      lastErr = '';
      for (var i = 0; i < (keys || []).length; i++) dispatch(keys[i]);
    });
  }
  function start() {
    if (timer) return;
    timer = setInterval(tick, 900);
    tick();
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }

  g.AYRemote = {
    code: function () { if (!st.code) { st.code = newCode(); save(); } return st.code; },
    on: function () { return !!st.on; },
    enable: function () { st.on = true; this.code(); save(); start(); return st.code; },
    disable: function () { st.on = false; save(); stop(); },
    transport: function (name) { if (name && TR[name]) current = TR[name]; return current.name; },
    /* عنوان التلفاز على الشبكة: فاضي معناه إن التطبيق مش عارف عنوانه ولازم
       المستخدم يكتبه أو الجسر يوفّره */
    base: tvBase,
    setBase: function (v) {
      st.base = String(v || '').trim().replace(/\/+$/, '');
      save();
      return tvBase();
    },
    send: function (key, cb) {
      var self = this;
      current.send(self.code(), key, function (e, r) { sent++; if (cb) cb(e, r); });
    },
    rx: function () { if (st.on && st.code) start(); },
    status: function () {
      return { on: !!st.on, code: st.code, transport: current.name, polling: !!timer,
        lastKey: lastKey, lastAt: lastAt, err: lastErr, sent: sent, recv: recv, base: base() };
    },
    /* للاختبار فقط: تنفيذ زرار من غير شبكة */
    _dispatch: dispatch
  };
  try { if (st.on && st.code) start(); } catch (e) {}
})(window);
