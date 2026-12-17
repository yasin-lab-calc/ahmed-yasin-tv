/* ضغطة مرتين على شاشة المشغّل.
   ملف مستقل، بيتحمّل بعد player.js وبيشتغل بالزراير الموجودة نفسها (btn-play،
   btn-back10، btn-fwd10) — يعني نفس الكود اللي بيشتغل لما يدوس الزرار بإيده،
   من غير أي لمسة على player.js (بصمات اللايف تفضل 35/35).

   مركز = تشغيل/إيقاف · يمين = +10 ثانية · شمال = −10 ثانية، ومؤشر كبير
   بيظهر 0.65 ثانية ويختفي. اللايف مالوش تقديم: لو الزرار مش موجود، الحركة
   مش بتتعمل ومفيش مؤشر كدّاب. */
(function () {
  if (window.__ayTap) return; window.__ayTap = 1;

  var last = null, ind = null, hooked = false;

  function vid() { return document.querySelector('#video video') || document.querySelector('video'); }
  function stage() { return document.getElementById('stage'); }

  function indicator(text) {
    if (!ind) {
      ind = document.createElement('div');
      ind.setAttribute('role', 'status');
      ind.id = 'ay-tap-ind';
      ind.style.cssText = 'position:fixed;inset-inline:0;top:30%;transform:translateY(-50%);margin:0 auto;' +
        'width:max-content;max-width:80vw;z-index:2147483000;pointer-events:none;text-align:center;' +
        'font:700 20px/1.2 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;color:#F3D488;' +
        'background:rgba(10,10,13,.74);border:1px solid rgba(231,180,76,.35);border-radius:999px;' +
        'padding:14px 22px;backdrop-filter:blur(6px);opacity:0;transition:opacity .12s ease';
      document.body.appendChild(ind);
    }
    ind.textContent = text;
    ind.style.opacity = '1';
    clearTimeout(ind.__t);
    ind.__t = setTimeout(function () { ind.style.opacity = '0'; }, 650);
  }

  function press(id) {
    var b = document.getElementById(id);
    if (!b) return false;
    b.click();
    return true;
  }

  function zone(x, w) {
    if (x < w * 0.30) return 'back';   /* شمال */
    if (x > w * 0.70) return 'fwd';    /* يمين */
    return 'play';
  }

  function onUp(e) {
    var st = stage();
    if (!st) return;
    var r = st.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    /* الزراير نفسها ليها ضغطتها، مش إحنا */
    var t = e.target;
    while (t && t !== st) {
      if (t.tagName === 'BUTTON' || t.tagName === 'A' || (t.getAttribute && t.getAttribute('role') === 'slider')) return;
      t = t.parentNode;
    }
    var now = Date.now(), z = zone(e.clientX - r.left, r.width);
    if (last && now - last.t < 320 && last.z === z && Math.abs(e.clientX - last.x) < 70) {
      last = null;
      var v = vid();
      /* يمين وشمال ±10 موجودين أصلاً في player-ui.js بضغطتهم — مش بنعملهم
         تاني هنا. اللي بنكمّله: مركز = تشغيل/إيقاف، ومؤشر كبير للحركة */
      /* المركز فيه زرار التشغيل الأصلي في نص الشاشة، والضغطة بتوصل له —
         فسايبينه هو اللي يشغّل ويوقف (ضغطة واحدة). اللي بنضيفه هنا: ±10
         بمؤشر كبير، بدل التوست الصغير اللي كان بيمرّ. */
      if (z === 'fwd') {
        if (press('btn-fwd10')) indicator('+10 ثانية');
      } else if (z === 'back') {
        if (press('btn-back10')) indicator('−10 ثانية');
      }
      return;
    }
    last = { t: now, x: e.clientX, z: z };
  }

  function hook() {
    if (hooked || !stage()) return;
    document.addEventListener('pointerup', onUp, true);
    hooked = true;
  }
  if (!hook()) {
    var iv = setInterval(function () { hook(); if (hooked) clearInterval(iv); }, 200);
  }
})();
