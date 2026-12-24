/* Yasin player — «فكّرني لما يبدأ».
   المفكرة بتتحفظ على الجهاز وبتتنادى قبل ميعاد البرنامج، والمفكرة ماتبقى في الدرج بعد ما تبدأ. */
(function (g) {
  'use strict';
  var KEY = 'aytv.remind.v1';
  var LEAD = 2 * 60 * 1000;

  function get() { try { return JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; } }
  function put(list) { try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 40))); } catch (e) {} }

  function add(r) {
    var list = get(), i, t = Number(r && r.t);
    if (!t || t < Date.now()) return false;
    for (i = 0; i < list.length; i++) if (list[i].id === String(r.id)) return false;
    list.push({ id: String(r.id), ch: String(r.ch || ''), title: String(r.title || ''), t: t, fired: 0 });
    put(list);
    if (g.Notification && Notification.permission === 'default') { try { Notification.requestPermission(); } catch (e) {} }
    return true;
  }
  function has(id) {
    var list = get(), i;
    for (i = 0; i < list.length; i++) if (list[i].id === String(id)) return true;
    return false;
  }
  function remove(id) {
    var list = get().filter(function (x) { return x.id !== String(id); });
    put(list);
  }
  function list() { return get(); }

  /* المراجعة كل ٢٠ ثانية: ماينفعش نتنادى مرة واحدة بس، لأن الصفحة قد تكون مقفولة وقت الميعاد */
  function tick() {
    var list = get(), now = Date.now(), i, r, out = [], changed = false;
    for (i = 0; i < list.length; i++) {
      r = list[i];
      if (!r.fired && now >= r.t - LEAD && now < r.t + 3 * 3600000) {
        r.fired = 1;
        changed = true;
        var msg = (r.ch ? 'بدأ «' + r.title + '» على ' + r.ch : 'بدأ «' + r.title + '»');
        if (g.AYShell && g.AYShell.toast) { try { g.AYShell.toast(msg); } catch (e) {} }
        if (g.Notification && Notification.permission === 'granted') {
          try { new Notification('Yasin player', { body: msg, tag: r.id }); } catch (e) {}
        }
      }
      /* القديم بيتشال لوحده: مفيش داعي نحفظ تنبيه من أسبوع */
      if (r.t > now - 3 * 3600000) out.push(r);
      else changed = true;
    }
    if (changed) put(out);
  }

  g.AYRemind = { add: add, has: has, remove: remove, list: list, tick: tick, LEAD: LEAD };
  setInterval(tick, 20000);
  if (document.readyState !== 'loading') setTimeout(tick, 1200);
  else document.addEventListener('DOMContentLoaded', function () { setTimeout(tick, 1200); }, false);
})(window);
