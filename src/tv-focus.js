/* ريموت التلفزيون: الأسهم بتحرّك التركيز بين العناصر اللي بتتعمل فعلًا،
   Enter بيدوس اللي تحته، وEscape/رجوع بيرجع خطوة. مفيش اختراع: لو مفيش
   عنصر في الاتجاه، الزرار مايعملش حاجة، والصفحة بتتمرر زي ما هي.

   مش بيتحمّل في المشغّل: المشغّل عنده مفاتيحه الخاصة (±10، سرعة، شغل/إيقاف). */
(function (g) {
  'use strict';
  if (/player\.html$/i.test(location.pathname)) return;

  var SEL = 'a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"]),input:not([type="hidden"]),select,textarea';

  /* العنصر اللي على الشاشة فعلًا: مش مخفي، ومش بره حدود الشاشة.
     الدرج المقفول مثلًا لسه في الصفحة بس مزحوم برّه، فمايتنقلش عليه. */
  function visible(el) {
    if (!el || el.disabled) return false;
    if (el.getAttribute('aria-hidden') === 'true') return false;
    var p = el;
    while (p && p !== document.body) {
      if (p.hidden || p.getAttribute('aria-hidden') === 'true') return false;
      p = p.parentNode;
    }
    var r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    if (r.bottom <= 2 || r.top >= g.innerHeight - 2 || r.right <= 2 || r.left >= g.innerWidth - 2) return false;
    var cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity || 1) <= 0.05) return false;
    /* مش مغطّى بحاجة تانية (درج مفتوح، طبقة، شريط): نقطة النص لازم تكون هي */
    var hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
    if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) return false;
    return true;
  }

  function all() {
    return Array.prototype.filter.call(document.querySelectorAll(SEL), visible);
  }

  function cur() {
    var a = document.activeElement;
    if (a && a !== document.body && visible(a)) return a;
    return null;
  }

  function pick(from, dir) {
    var list = all(), best = null, bestScore = Infinity, i, el, r, dx, dy, score;
    var fr = from ? from.getBoundingClientRect() : null;
    for (i = 0; i < list.length; i++) {
      el = list[i];
      if (el === from) continue;
      if (from && from.contains(el)) continue;
      r = el.getBoundingClientRect();
      if (dir === 'down') {
        if (r.top < fr.bottom - 6) continue;
        dy = r.top - fr.bottom;
        dx = Math.abs((r.left + r.right) / 2 - (fr.left + fr.right) / 2);
      } else if (dir === 'up') {
        if (r.bottom > fr.top + 6) continue;
        dy = fr.top - r.bottom;
        dx = Math.abs((r.left + r.right) / 2 - (fr.left + fr.right) / 2);
      } else if (dir === 'right') {
        if (r.left < fr.right - 6) continue;
        dx = r.left - fr.right;
        dy = Math.abs((r.top + r.bottom) / 2 - (fr.top + fr.bottom) / 2);
      } else {
        if (r.right > fr.left + 6) continue;
        dx = fr.left - r.right;
        dy = Math.abs((r.top + r.bottom) / 2 - (fr.top + fr.bottom) / 2);
      }
      /* الأولوية لعنصر في نفس العمود/الصف: الانزياح الجانبي بيغلب لو
         مفيش تداخل، عشان الريموت مايقفزش لآخر الشاشة */
      var overlap = (dir === 'down' || dir === 'up')
        ? Math.min(r.right, fr.right) - Math.max(r.left, fr.left)
        : Math.min(r.bottom, fr.bottom) - Math.max(r.top, fr.top);
      if (overlap <= 0) score = (dir === 'down' || dir === 'up' ? dy * 1.6 + dx : dx * 1.6 + dy) + 4000;
      else score = (dir === 'down' || dir === 'up') ? dy * 1.6 + dx : dx * 1.6 + dy;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    return best;
  }

  function move(dir) {
    var from = cur();
    if (!from) {
      var first = all()[0];
      if (first) { first.focus({ preventScroll: true }); try { first.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {} }
      return !!first;
    }
    var to = pick(from, dir);
    if (!to) return false;
    to.focus({ preventScroll: true });
    try { to.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
    return true;
  }

  function typing(el) {
    if (!el) return false;
    var t = String(el.tagName || '').toUpperCase();
    return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || el.isContentEditable;
  }

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var k = e.key;
    if (typing(e.target) && (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight')) {
      /* الكتابة في خانة: الأسهم تخصّ الكتابة، مش التنقل */
      return;
    }
    if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'ArrowLeft' || k === 'ArrowRight') {
      if (move({ ArrowDown: 'down', ArrowUp: 'up', ArrowLeft: 'left', ArrowRight: 'right' }[k])) e.preventDefault();
      return;
    }
    if (k === 'Enter' || k === ' ') {
      var a = cur();
      if (!a) return;
      if (typing(a) && k === ' ') return;
      e.preventDefault();
      a.click();
      return;
    }
    if (k === 'Escape' || k === 'Backspace') {
      if (typing(e.target)) return;
      e.preventDefault();
      if (history.length > 1) history.back(); else location.href = 'home.html';
    }
  }, true);

  g.AYTvFocus = { move: move };
})(window);
