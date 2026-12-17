/* مشغّل صغير بعد الخروج: الـWebView مابيسيبش عنصر فيديو شغال بعد انتقال الصفحة،
   فبدل الوعد بالمستحيل: كارت صغير في أي شاشة بيقول اللي كنت بتشغله ويرجّعك
   عليه من نفس الثانية. الحالة بتتكتب من src/player-ui.js. */
(function () {
  'use strict';
  var KEY = 'aytv.now.v1';
  function read() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }
  function clear() { try { localStorage.removeItem(KEY); } catch (e) {} }
  function ar(t) { return String(t == null ? '' : t).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(Number(d)); }); }
  function clock(s) {
    s = Math.max(0, Math.floor(Number(s) || 0));
    var m = Math.floor(s / 60), ss = s % 60;
    return ar(m) + ':' + ar((ss < 10 ? '0' : '') + ss);
  }
  var page = (location.pathname.split('/').pop() || 'index.html');
  if (page === 'player.html') return;

  var box = null;
  function build(it) {
    box = document.createElement('div');
    box.className = 'ay-mini';
    box.style.cssText = 'position:fixed;inset-inline-start:14px;bottom:14px;z-index:90;display:flex;align-items:center;gap:10px;' +
      'padding:8px 10px;border-radius:14px;background:rgba(16,16,18,.94);border:1px solid rgba(255,255,255,.14);' +
      'box-shadow:0 8px 24px rgba(0,0,0,.45);max-width:min(360px,84vw)';
    var img = document.createElement('div');
    img.style.cssText = 'width:38px;height:52px;border-radius:8px;background:#222 center/cover no-repeat' +
      (it.poster ? ';background-image:url("' + String(it.poster).replace(/"/g, '') + '")' : '');
    var mid = document.createElement('div');
    mid.style.cssText = 'display:flex;flex-direction:column;gap:2px;min-width:0';
    var t = document.createElement('b');
    t.style.cssText = 'font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:210px';
    t.textContent = it.title || 'متابعة المشاهدة';
    var sub = document.createElement('span');
    sub.style.cssText = 'font-size:11.5px;opacity:.7';
    sub.textContent = 'واقف عند ' + clock(it.pos);
    mid.appendChild(t); mid.appendChild(sub);
    var play = document.createElement('button');
    play.type = 'button';
    play.setAttribute('aria-label', 'رجوع للتشغيل');
    play.style.cssText = 'border:0;border-radius:10px;padding:8px 12px;background:rgba(212,175,55,.92);color:#111;font-size:12.5px;font-weight:600';
    play.textContent = 'كمّل';
    play.addEventListener('click', function () { go(it); }, false);
    var x = document.createElement('button');
    x.type = 'button';
    x.setAttribute('aria-label', 'إغلاق');
    x.style.cssText = 'border:0;background:none;color:inherit;opacity:.6;font-size:16px;line-height:1;padding:4px';
    x.textContent = '×';
    x.addEventListener('click', function () { clear(); if (box && box.parentNode) box.parentNode.removeChild(box); box = null; }, false);
    box.appendChild(img); box.appendChild(mid); box.appendChild(play); box.appendChild(x);
    document.body.appendChild(box);
  }
  function go(it) {
    var url = 'player.html?' + (it.live ? 'live=1&' : '') +
      (it.id ? 'id=' + encodeURIComponent(it.id) + '&' : '') +
      (it.ep ? 'ep=1&' : '') + (it.ser ? 'ser=' + encodeURIComponent(it.ser) + '&' : '') +
      'title=' + encodeURIComponent(it.title || '') +
      (it.poster ? '&poster=' + encodeURIComponent(it.poster) : '') +
      (it.pos ? '&pos=' + Math.floor(it.pos) : '');
    location.href = url;
  }
  function refresh() {
    var it = read();
    var old = (it && it.ts && (Date.now() - it.ts) < 6 * 3600 * 1000);
    if (!it || !old) { if (box && box.parentNode) box.parentNode.removeChild(box); box = null; return; }
    if (!box) build(it);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh, false);
  else refresh();
  setInterval(refresh, 4000);
})();
