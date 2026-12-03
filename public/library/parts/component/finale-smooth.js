/* finale-smooth — 終景（#finale）の枠が開く動きを滑らかにする（visual-finale.css と組。デザイン案だけ）
   依頼側 2026-11-08「森の写真のインタラクションのとき、ちょっとかくかくする」:
   原因は 3 つ。① 動きの元の --p は runtime（motion.js）が 0.01 刻みに丸めて書く。終景は送りが長いので（トップ 200svh・Members 70svh）
   --p を 3.3 倍・1.2 倍して使い、枠の開き --q が 1 回で約 6.7%（トップ）ずつ段で飛んでいた。② それを 0.6s の transition で追いかけていたので、
   段が来るたびに transition がやり直しになって詰まる。③ 枠は clip-path で切り抜いていて、開くたびに動画ごと描き直しになっていた。
   ここでは スクロール量から開きを丸めずに求め、毎こま 22% ずつ近づけた値を --qs に書く（visual-finale.css はこれで枠と写真の寄りを動かす）。
   開き切るまでの距離は CSS と同じ（PC は送りの頭から 30svh、SP は 20svh）。枠は clip-path をやめ、transform だけで動く覆いに替えた（visual-finale.css） */
(function () {
  var tr = document.querySelector("#finale .fin__travel"); if (!tr) return;
  if (/cds-static/.test(location.search) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var sp = window.matchMedia("(max-width: 767px)");
  var cur = -1, target = 0, run = false, last = "";
  var measure = function () {
    var r = tr.getBoundingClientRect(), h = window.innerHeight || 1;
    if (r.bottom < -h || r.top > h * 2) return false;
    target = Math.max(0, Math.min(1, -r.top / (h * (sp.matches ? 0.2 : 0.3))));
    return true;
  };
  var write = function () { var v = cur.toFixed(4); if (v !== last) { last = v; tr.style.setProperty("--qs", v); } };
  var tick = function () {
    var near = measure();
    if (cur < 0) cur = target;
    cur += (target - cur) * 0.22;
    if (Math.abs(target - cur) < 0.0005) cur = target;
    write();
    if (near && cur !== target) requestAnimationFrame(tick); else run = false;
  };
  var kick = function () { if (!run) { run = true; requestAnimationFrame(tick); } };
  window.addEventListener("scroll", kick, { passive: true });
  window.addEventListener("resize", kick);
  measure(); cur = target; write();
})();
