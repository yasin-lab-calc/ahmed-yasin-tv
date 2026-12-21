/* اختيار القنوات من شاشة «إدارة القنوات» بيتطبّق على شبكة اللايف.
   live.js متجمّد ومابنلمسوش، فالفلتر هنا: بنلفّ AYData.live وبنقطّع
   الكاش المحفوظ قبل ما live.js يقراه، فالشبكة والعدّاد والموضع كلهم
   بيحسبوا على الاختيار من غير أي تعديل في اللايف نفسه. */
(function () {
  var KEY_CACHE = 'aytv.livecache.v1';

  function sel() {
    try { return (window.AYSel && window.AYSel.ids) ? window.AYSel.ids('live') : []; } catch (e) { return []; }
  }

  function cut(list, ids) {
    if (!ids.length || !list || !list.length) return list;
    return list.filter(function (ch) { return ids.indexOf(String(ch.stream_id)) !== -1; });
  }

  /* الكاش بيتعرض قبل الشبكة، فلازم يتقطّع هو كمان وإلا الشاشة هتفلّت
     الاختيار للحظة أول ما تفتح */
  try {
    var ids0 = sel();
    if (ids0.length) {
      var raw = localStorage.getItem(KEY_CACHE);
      if (raw) {
        var arr = JSON.parse(raw);
        var cutArr = cut(arr, ids0);
        /* لو الاختيار مابقاش ليه قناة موجودة (الليستة اتغيّرت من السيرفر)
           منمسحش الكاش ولا منعرضش شاشة فاضية: بنسيب الليستة زي ما هي */
        if (cutArr && cutArr.length) localStorage.setItem(KEY_CACHE, JSON.stringify(cutArr));
      }
    }
  } catch (e) {}

  var D = window.AYData;
  if (D && typeof D.live === 'function') {
    var rawLive = D.live;
    D.live = function (pl, cb) {
      return rawLive.call(D, pl, function (err, list, meta) {
        if (err || !list || !list.length) return cb(err, list, meta);
        var ids = sel();
        if (!ids.length) return cb(err, list, meta);
        var out = cut(list, ids);
        if (!out || !out.length) return cb(err, list, meta);
        return cb(err, out, meta);
      });
    };
  }

  var btn = document.getElementById('lv-manage');
  if (btn) btn.addEventListener('click', function () { location.href = 'manage.html'; });
})();
