/* الضغطة الواحدة: الفيلم يفتح ويشتغل.
   المتصفح بيمنع تشغيل الصوت في صفحة جديدة من غير لمسة جوّاها (NotAllowedError)،
   وده اللي كان بيخلي المشغّل يفتح واقف ويستنى دوسة تانية. هنا بنكمّل من غير أي
   لمس لـplayer.js: بنحاول نشغّل، ولو اتمنعنا نشغّل صامت ونعرض شريط ذهبي
   «دوس للتشغيل بالصوت» — أول لمسة في الشاشة بترجّع الصوت وبتشيل الشريط.
   لو المتصفح سامح بالصوت من الأول، مفيش أي حاجة بتحصل. */
(function () {
  if (window.__ayAuto) return; window.__ayAuto = 1;

  var tries = 0, MAXTRIES = 3, done = false, el = null, chip = null, mutedByUs = false;
  var t0 = Date.now();

  function vid() {
    var vs = document.querySelectorAll('video');
    for (var i = 0; i < vs.length; i++) if (vs[i].readyState >= 1 || vs[i].currentSrc) return vs[i];
    return vs[0] || null;
  }

  function chipShow() {
    if (chip) return;
    chip = document.createElement('button');
    chip.type = 'button';
    chip.setAttribute('aria-label', 'تشغيل الصوت');
    chip.textContent = 'الصوت مقفول · دوس للتشغيل بالصوت';
    chip.style.cssText = 'position:fixed;inset-inline:0;bottom:96px;margin:0 auto;width:max-content;' +
      'max-width:86vw;z-index:2147483000;font:600 15px/1 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;' +
      'color:#0A0A0D;background:linear-gradient(180deg,#F3D488,#E7B44C);border:0;border-radius:999px;' +
      'padding:12px 20px;box-shadow:0 10px 26px -10px rgba(231,180,76,.6),0 2px 6px rgba(0,0,0,.5);cursor:pointer';
    chip.addEventListener('click', function (e) { e.stopPropagation(); unmute(); }, true);
    document.body.appendChild(chip);
  }
  function chipHide() { if (chip && chip.parentNode) chip.parentNode.removeChild(chip); chip = null; }

  function unmute() {
    var v = vid(); if (!v) return;
    mutedByUs = false;
    try { v.muted = false; } catch (e) { }
    var p;
    try { p = v.play(); } catch (e) { p = null; }
    if (p && p.catch) {
      p.catch(function () {
        /* لو المتصفح رفض الصوت تاني: نرجع صامت ونفضل شغالين، والشريط يفضل
           مكانه — الصورة ما تقفش عشان الصوت */
        try { v.muted = true; } catch (x) { }
        mutedByUs = true;
        var p2 = v.play(); if (p2 && p2.catch) p2.catch(function () { });
        chipShow();
      });
    }
    chipHide();
  }

  function attempt() {
    var v = vid();
    if (!v) return;
    if (v !== el) { el = v; }
    if (done) return;
    if (!v.paused) { done = true; chipHide(); return; }          /* شغّال خلاص */
    if (v.readyState < 2) return;                                 /* لسه بيحمّل */
    if (v.currentTime > 0.05) { done = true; return; }             /* هو اللي وقفه */
    if (tries >= MAXTRIES) { done = true; return; }
    tries++;
    var p;
    try { p = v.play(); } catch (e) { done = true; return; }
    if (!p || !p.then) { done = true; return; }
    p.then(function () { done = true; chipHide(); }).catch(function (e) {
      var name = (e && e.name) || '';
      if (name === 'NotAllowedError') {
        mutedByUs = true;
        try { v.muted = true; } catch (x) { }
        var p2 = v.play();
        if (p2 && p2.then) p2.then(function () { done = true; chipShow(); }).catch(function () { });
      } else { done = true; }
    });
  }

  /* أول لمسة حقيقية في الشاشة: الصوت يرجع والشريط يمشي */
  function gesture() {
    if (mutedByUs) unmute();
  }
  document.addEventListener('pointerdown', gesture, true);
  document.addEventListener('keydown', gesture, true);

  var iv = setInterval(function () {
    if (Date.now() - t0 > 12000) { clearInterval(iv); return; }
    attempt();
    if (done && !mutedByUs) clearInterval(iv);
  }, 250);
})();
