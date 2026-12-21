/* التحديد: القنوات والأفلام والمسلسلات اللي أحمد بيختارها عشان تبقى مجموعته
   اللي بتظهر في الشبكة. بيتحفظ في الجهاز، فبيكمل بعد قفل التطبيق وفتحه. */
(function () {
  'use strict';
  var KEY = 'aytv.sel.v1';

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function write(o) {
    try { localStorage.setItem(KEY, JSON.stringify(o)); return true; } catch (e) { return false; }
  }
  function ids(kind) {
    var o = read();
    return (o[kind] || []).map(String);
  }
  function has(kind, id) { return ids(kind).indexOf(String(id)) > -1; }
  function count(kind) { return ids(kind).length; }
  function toggle(kind, id) {
    var o = read(), a = (o[kind] || []).map(String), s = String(id);
    var i = a.indexOf(s);
    if (i > -1) a.splice(i, 1); else a.push(s);
    o[kind] = a;
    write(o);
    return i === -1;                    /* true = اتضاف */
  }
  function setAll(kind, list) {
    var o = read();
    o[kind] = (list || []).map(String);
    write(o);
  }
  function clear(kind) {
    var o = read();
    o[kind] = [];
    write(o);
  }

  window.AYSel = { read: read, ids: ids, has: has, count: count, toggle: toggle, setAll: setAll, clear: clear, KEY: KEY };
})();
