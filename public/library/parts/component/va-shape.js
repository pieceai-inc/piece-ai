/* va-shape — 写真枠（.va）を「円から角丸の四角」へ開く合図（形と秒は va-shape.css）。デザイン案だけ（project.json の js）。
   参考 hello.ai/ja の実測（2026-10-24）: カードの列の上端が「画面の高さ − 100px」を越えたら開く（IntersectionObserver、rootMargin 10000% 0px -100px 0px）。
   監視は読み込みの 500ms 後から。PC は同時に開く枠を 100ms ずつずらし（左から）、SP はずらさない。上へ戻して発火線より下へ出ると閉じる（下へ通り過ぎても閉じない）。
   ここでは枠そのものの上端（縮んでいても中心は動かないので、中心 − 高さ/2）で判定する。親の組（見出しを含む塊）で見ると、枠がまだ画面の下にあるうちに開き始めていた（2026-10-24「動きが遅い・スムーズでない」）。
   中身の写真の視差（参考は speed × 枠の上端 ÷ 画面の高さ）は、写真が入るまで付けない（いまは VISUAL ASSETS の面だけ） */
(function () {
  if (/cds-static/.test(location.search) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var vas = Array.prototype.slice.call(document.querySelectorAll(".va:not(.va--fill), .uxs"));   /* 写真枠と図解の枠（中の図解の動きはそのまま） */
  if (!vas.length) return;
  vas.forEach(function (va) { va.classList.add("va-sh"); });
  document.documentElement.classList.add("va-shape");
  var pc = window.matchMedia("(min-width: 768px)");
  var top = function (va) { var r = va.getBoundingClientRect(); return r.top + r.height / 2 - va.offsetHeight / 2; };
  var check = function () {
    var line = window.innerHeight - 100, on = [];
    vas.forEach(function (va) {
      var t = top(va), active = va.classList.contains("is-va-on");
      if (t <= line && !active) on.push({ va: va, t: t, l: va.getBoundingClientRect().left });
      else if (t > line && active) { va.classList.remove("is-va-on"); va.classList.add("is-va-off"); }
    });
    on.sort(function (a, b) { return (Math.round(a.t / 24) - Math.round(b.t / 24)) || (a.l - b.l); });
    var row = null, k = 0;
    on.forEach(function (o) {
      var r = Math.round(o.t / 24); k = r === row ? k + 1 : 0; row = r;   /* ずらしは同じ段の中だけ（段が変われば 0 から） */
      o.va.style.setProperty("--va-d", (pc.matches ? k * 0.06 : 0) + "s");   /* 2026-11-08「もう少し俊敏に」: 列のずらし 0.1s → 0.06s */
      o.va.classList.remove("is-va-off"); o.va.classList.add("is-va-on");
    });
  };
  var queued = false;
  var onScroll = function () { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; check(); }); };
  setTimeout(function () { check(); window.addEventListener("scroll", onScroll, { passive: true }); window.addEventListener("resize", onScroll); }, 500);
})();
