/* world-arrival — 名前の由来の世界へ「この画面が暗くなって、手前から奥へ入っていく」（デザイン案だけ。project.json の js / css。world-arrival.css と組）。
   依頼側 2026-10-26「lusion.co のように周りがふわっと暗くなって、この世界に遠くから徐々に奥へ入っていき、到着するように」
   → 同日「この画面の下にあるのではなく、この画面が暗くなって、次のセクションの部屋に手前から奥に入っていくような感じに」:
   世界が下から上がってくるのをやめた。Purpose〜Vision の固定（.pmv-pin）の末尾に暗転の送り 100svh を足し（.pmv-pin--tail）、世界の面をその送りに重ねる（margin-top）。
     ① 暗転（送り 100svh）: Purpose〜Vision はその場に固定されたまま、1 → 0 に暗くなる（--pre）。世界はまだ見えない（下から上がってくる途中は隠す）
     ② 入る（世界が固定されてからの送りの前半 45%）: 真っ暗な画面の奥に、世界が 0.62 倍の小さな姿で現れ、近づいて 1 倍に。まわりの暗い縁が晴れ、光が入る（--ap、cubicOut）
     ③ 到着（--ap 0.98）: 文字が光りながら出る（creed-world.js）。戻れば逆に小さく暗く、Purpose〜Vision が戻る
   参考の実測（lusion.co）: 前の面は消えて地は黒、世界は z −80 → 0 で近づく、値はスクロールに直結し 1 こまに 18% ずつ近づける。
   Purpose〜Vision が固定されない画面（低い画面で .pmv-pin--off）では重ねず、世界は従来どおり下から来て ② だけ */
(function () {
  var sec = document.querySelector(".creed__name--world"); if (!sec) return;
  var purpose = sec.closest("section") || document.querySelector("#purpose");
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches || /cds-static/.test(location.search);
  sec.setAttribute("data-arrival", "");
  if (reduced) { sec.style.setProperty("--ap", "1"); sec.__ap = 1; sec.classList.add("is-arrived", "is-pinned"); return; }
  var pin = null, overlap = false;
  /* 重ね: 世界の面の上端を、Purpose〜Vision の固定の末尾（足した 100svh の始まり）に合わせる */
  var layout = function () {
    pin = document.querySelector(".pmv-pin");
    var on = !!(pin && !pin.classList.contains("pmv-pin--off"));
    if (pin) pin.classList.toggle("pmv-pin--tail", on);
    overlap = on; sec.classList.toggle("wa-overlap", on);
    /* 重ねる量は計算で決める（測り直しのために一度外すと、そのあいだページの長さが変わり、スクロールの位置が飛んでいた。2026-10-26）:
       世界の面と固定の枠のあいだは .creed の行の間（row-gap）だけ */
    var gap = parseFloat(getComputedStyle(sec.parentElement).rowGap) || 0;
    sec.style.marginTop = on ? "calc(-100svh - " + gap + "px)" : "";
    kick();
  };
  var cur = 0, pre = 0, run = false, shownAp = -1, shownPre = -1;
  var tick = function () {
    var r = sec.getBoundingClientRect(), vh = window.innerHeight, travel = Math.max(1, sec.offsetHeight - vh);
    var tPre = Math.max(0, Math.min(1, (vh - r.top) / vh));                       /* 暗転: 世界の面の上端が画面の下端 → 上端（重ねているときは Purpose〜Vision が固定されたまま） */
    var k = Math.max(0, Math.min(1, -r.top / (vh * 0.7)));                         /* 入る: 世界が固定されてから画面 0.7 枚ぶん。残りは到着したまま留まる（滞留） */
    var tAp = 1 - (1 - k) * (1 - k) * (1 - k);                                    /* cubicOut */
    sec.classList.toggle("is-pinned", r.top <= 0.5);                              /* 世界の面が画面の上端に着いた（下から上がる途中は見せない。値はなめらかにせず、その場で） */
    cur += (tAp - cur) * 0.18; pre += (tPre - pre) * 0.28;
    if (Math.abs(tAp - cur) < 0.001) cur = tAp; if (Math.abs(tPre - pre) < 0.002) pre = tPre;
    var a = Math.round(cur * 1000) / 1000, p = Math.round(pre * 100) / 100;
    if (a !== shownAp) { shownAp = a; sec.style.setProperty("--ap", String(a)); sec.__ap = a; }
    if (p !== shownPre && purpose) { shownPre = p; purpose.style.setProperty("--pre", String(p)); }
    if (cur >= 0.98 && !sec.classList.contains("is-arrived")) sec.classList.add("is-arrived");
    if (cur !== tAp || pre !== tPre) requestAnimationFrame(tick); else run = false;
  };
  var kick = function () { if (!run) { run = true; requestAnimationFrame(tick); } };
  window.addEventListener("scroll", kick, { passive: true });
  var lw = window.innerWidth; window.addEventListener("resize", function () { if (window.innerWidth !== lw) { lw = window.innerWidth; setTimeout(layout, 60); } else kick(); });   /* Purpose〜Vision の固定の判定（pmv-ribbons.js）のあとで */
  setTimeout(layout, 0);
})();
