/* video-early — 終景の動画を早めに読み込んでおく（デザイン案だけ。project.json の js）。
   2026-10-25「スマホでスクロールのガタガタを無くしたい」: runtime は動画を画面の 200px 手前で読み込み・最初のこまの展開をするので、スクロールの途中で 1 度止まった（実測 217ms）。
   画面の 2.5 枚ぶん手前で、runtime と同じ選び方（PC の大きな画面は xl、960px 以下は sp、ほかは pc）の動画を preload="auto" で読み込みだけしておく（再生は runtime のまま）。
   runtime は src が同じなら読み直さないので、二重には読まない */
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || /cds-static/.test(location.search)) return;
  var vids = Array.prototype.slice.call(document.querySelectorAll("#finale video[data-src-pc]")); if (!vids.length || !("IntersectionObserver" in window)) return;
  var mq = window.matchMedia("(max-width: 960px)");
  var pick = function (v) { if (!mq.matches && window.innerWidth * (window.devicePixelRatio || 1) > 2200 && v.getAttribute("data-src-xl")) return v.getAttribute("data-src-xl"); return v.getAttribute("data-src-" + (mq.matches && v.getAttribute("data-src-sp") ? "sp" : "pc")); };
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (!e.isIntersecting) return; var v = e.target, s = pick(v); if (v.getAttribute("src") !== s) { v.preload = "auto"; v.src = s; v.load(); } io.unobserve(v); });
  }, { rootMargin: "250% 0px" });
  vids.forEach(function (v) { io.observe(v); });
})();
