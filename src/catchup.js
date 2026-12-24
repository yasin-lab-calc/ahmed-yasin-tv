/* الكاتش-أب (إعادة البرامج اللي فاتت): قراءة قدرة القناة من البانل أو من وسوم M3U،
   وبناء رابط الإعادة بالصيغ الثلاثة المعروفة. المنطق هنا بس — الواجهة في guide.js.
   المصدر: مواصفات Xtream (tv_archive/tv_archive_duration) ووسوم M3U الشائعة
   (catchup / catchup-days / catchup-source / tvg-rec / timeshift). */
(function (g) {
  'use strict';

  var MAX_DAYS = 30;            /* سقف main: ٣٠ يوم */

  function activePl() {
    try { return (g.AYStore && g.AYStore.active && g.AYStore.active()) || null; } catch (e) { return null; }
  }
  function hostOf(pl) {
    var h = String((pl && pl.host) || '').replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(h)) h = 'http://' + h;
    return h;
  }
  function cred(pl) { return String((pl && (pl.pass || pl.password)) || ''); }
  function user(pl) { return String((pl && pl.user) || ''); }

  /* الأيام المتاحة للإعادة: من البانل رقم، ومن M3U وسم. السقف ٣٠. */
  function days(ch) {
    var d = 0;
    if (ch && ch.tv_archive_duration != null) d = Number(ch.tv_archive_duration) || 0;
    if (!d && ch && ch.attrs) d = Number(ch.attrs['catchup-days'] || ch.attrs['timeshift'] || 0) || 0;
    if (!d && ch && ch.catchup_days != null) d = Number(ch.catchup_days) || 0;
    if (!isFinite(d) || d < 0) d = 0;
    return Math.min(d, MAX_DAYS);
  }

  /* هل القناة بتدعم الإعادة أصلاً */
  function can(ch) {
    if (!ch) return false;
    var a = ch.attrs || {};
    if (ch.tv_archive === 1 || ch.tv_archive === '1' || ch.tv_archive === true) return days(ch) > 0;
    if (a.catchup && String(a.catchup) !== '0' && String(a.catchup).toLowerCase() !== 'none') return true;
    if (a['catchup-source']) return true;
    if (a['tvg-rec'] && String(a['tvg-rec']) !== '0') return true;
    if (a.timeshift && String(a.timeshift) !== '0') return true;
    if (ch.catchup === true) return true;
    return false;
  }

  /* هل اللحظة دي جوه نافذة الإعادة */
  function inWindow(ch, startSec) {
    if (!can(ch)) return false;
    var d = days(ch);
    if (!d) return false;
    var now = Math.floor(Date.now() / 1000);
    return startSec <= now && startSec >= now - d * 86400;
  }

  /* Xtream بياخد الوقت كنص محلي YYYY-MM-DD:HH:mm أو كـunix — بنبعت unix
     لأنه مافيش لبس فيه، ولأن الصيغة النصية بتتغير من بانل لبانل */
  function startParam(sec) { return String(Math.floor(sec)); }

  /* قالب M3U: {utc} بداية UTC، {utcend} نهاية، {start}/{end} نفس البداية،
     {duration} بالدقايق، {timestamp} زي {utc}. */
  function fillTemplate(tpl, startSec, durMin, id) {
    var utc = Math.floor(startSec), end = utc + durMin * 60;
    return String(tpl)
      .replace(/\{utc\}/g, String(utc))
      .replace(/\{utcend\}/g, String(end))
      .replace(/\{lutc\}/g, String(Math.floor(Date.now() / 1000)))
      .replace(/\{start\}/g, String(utc))
      .replace(/\{end\}/g, String(end))
      .replace(/\{timestamp\}/g, String(utc))
      .replace(/\{duration\}/g, String(durMin))
      .replace(/\{id\}/g, String(id == null ? '' : id));
  }

  /* الرابط النهائي. ثلاث صيغ:
     ١) /timeshift/<user>/<pass>/<dur>/<start>/<id>.ts
     ٢) <live>.m3u8 ← <id>-<start>-<dur>.m3u8
     ٣) <live>.ts  ← timeshift_abs-<start>.ts (بدل الاسم)
     ولو القناة M3U ومعاها catchup-source بنستخدم قالبها هي. */
  function url(ch, startSec, durMin, plIn) {
    var pl = plIn || activePl();
    var dur = Math.max(1, Math.round(Number(durMin) || 60));
    var start = Math.floor(Number(startSec) || 0);
    if (!pl || !ch || !start) return '';
    /* قناة ملهاش أرشيف مايتبنيش لها رابط إعادة أصلاً */
    if (!can(ch)) return '';
    var a = ch.attrs || {};
    var host = hostOf(pl);

    /* قناة M3U بقالب جاهز: القالب بيتبني عليه مباشرة */
    if (a['catchup-source']) {
      var tpl = String(a['catchup-source']);
      var base = /^https?:\/\//i.test(tpl) ? tpl : host + (tpl.charAt(0) === '/' ? '' : '/') + tpl;
      return fillTemplate(base, start, dur, ch.id != null ? ch.id : ch.stream_id);
    }

    var id = ch.stream_id != null ? ch.stream_id : ch.id;
    /* رابط القناة الحالي بيحدد شكل الإعادة */
    var live = String(ch.url || '');
    var isHls = /\.m3u8(\?|$)/i.test(live);

    if (isHls && live) {
      /* ٢) نفس المسار بامتداد m3u8 مع البداية والمدة */
      return live.replace(/(\.m3u8)(\?|$)/i, '-' + start + '-' + dur + '$1$2');
    }
    if (live && /\.ts(\?|$)/i.test(live)) {
      /* ٣) timeshift_abs-<start>.ts بدل اسم الملف */
      return live.replace(/\/[^\/]+\.ts(\?|$)/i, '/timeshift_abs-' + start + '.ts$1');
    }
    /* ١) الشكل العام للبانل */
    return host + '/timeshift/' + encodeURIComponent(user(pl)) + '/' +
      encodeURIComponent(cred(pl)) + '/' + dur + '/' + startParam(start) + '/' + id + '.ts';
  }

  /* عنوان يظهر للمستخدم في التفاصيل: «إعادة متاحة N يوم» */
  function label(ch) {
    var d = days(ch);
    if (!can(ch) || !d) return '';
    return d;
  }

  g.AYCatchup = { can: can, days: days, inWindow: inWindow, url: url, label: label, MAX_DAYS: MAX_DAYS };
})(window);
