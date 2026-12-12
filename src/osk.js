/* An on-screen keyboard for the search screen. A television remote has no
   keyboard and a phone keyboard covers the results, so the letters are on the
   screen and the input is driven from here. */
(function () {
  'use strict';

  var box = document.getElementById('sr-keys');
  var input = document.getElementById('sr-input');
  if (!box || !input) return;

  /* The Arabic keyboard as people know it: three rows of the standard layout,
     every letter once. The extras (أ إ آ) sit at the end of the third row, and
     the digits get their own row. */
  var ROWS = [
    ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج'],
    ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط'],
    ['ذ', 'ئ', 'ء', 'ؤ', 'ر', 'ى', 'ة', 'و', 'ز', 'ظ', 'أ', 'إ', 'آ'],
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', ' ']
  ];

  function fire() {
    var ev;
    try { ev = new Event('input', { bubbles: true }); } catch (e) {
      ev = document.createEvent('Event'); ev.initEvent('input', true, true);
    }
    input.dispatchEvent(ev);
  }

  function put(t) {
    input.value = String(input.value || '') + t;
    fire();
  }

  function back() {
    var v = String(input.value || '');
    input.value = v.slice(0, -1);
    fire();
  }

  function paint() {
    var h = '', i, j, row;
    for (i = 0; i < ROWS.length; i++) {
      row = ROWS[i];
      h += '<div class="ok-row">';
      for (j = 0; j < row.length; j++) {
        var k = row[j];
        h += '<button class="ok-key' + (k === ' ' ? ' ok-space' : '') + '" type="button" data-k="' + k + '">' +
          (k === ' ' ? 'مسافة' : k) + '</button>';
      }
      if (i === ROWS.length - 1) {
        h += '<button class="ok-key ok-del" type="button" data-k="__back">⌫</button>';
      }
      h += '</div>';
    }
    box.innerHTML = h;
  }

  box.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-k]') : null;
    if (!b) return;
    var k = b.getAttribute('data-k');
    if (k === '__back') back();
    else if (k === '__clear') { input.value = ''; fire(); }
    else put(k);
  }, false);

  /* typing on a real keyboard is not blocked: the on-screen keys are an extra
     way in, not the only one */
  paint();
})();
