/* rule-beat — v1 slot 13-C「規則を時間に通す」を本番の写真枠に下ろしたもの（rule-beat.css と組）
   対象: <figure class="va" data-beat>。中の <img> を升目に割り、拍で開閉させる。
   2026-11-08「v1 のタイルの絵はそのまま使っていい。色も合っている」で、絵と色を v1 に戻した:
     写真は v1 と同じ img/s04-a.jpg（舞台袖の照明。assets/photos/beat-stage.webp）、
     開き 0.12〜0.86 升・升の高さ 0.68・粒子（overlay 9%）も v1 の値。写真に重ねていた暖色・青みは外した（色は写真が持つ）
     地は同日「元々のグレー、オレンジや青が微妙に混じっている色は残す」で、v1 の #07070E ではなく元の地（グレー＋左上オレンジ・右下青み）のまま
   v1 の実装（deploy/index.html IX.beat）から変えているのは 3 つだけ:
     1) 升目を枠の内側に置く（依頼側 2026-11-08「図柄が枠の端で中途半端に切れて見える」）
     2) カーソルの下の罫は出さない（依頼側 2026-11-08「ホバーでアンダーラインが出るのはやめる」）。近さで開きが増えるのは v1 のまま
     3) 毎こま 126 回のフル描画をやめ、写真を一度 1 枚の裏画面に焼いて、升ぶんだけ切り出す
   位相 c*0.38 + r*0.52、拍 t*0.0013、近さの効き（半径 0.30w / 開きに +0.20 升）は v1 のまま */
(function () {
  var figs = Array.prototype.slice.call(document.querySelectorAll("figure.va[data-beat]"));
  if (!figs.length) return;
  var html = document.documentElement;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || /[?&]cds-static(=|&|$)/.test(location.search)) return;

  /* v1 の値: 升目 14×9、開き 0.12＋0.74 升、升の高さ 0.68、粒子 9%（地の #07070E だけは使わない。下の groundFill） */
  var COLS = 14, ROWS = 9, LO = 0.12, SPAN = 0.74, TH = 0.68, GRAIN = 0.09;
  /* 地の色味（同日「写真の角丸の背景の元々のグレー、オレンジや青が微妙に混じっている色は残す」）:
     .va__in の地（黒地 #171724 / 白地 #ebeae7）に、左上へオレンジ rgb(255,170,60) を 15%（2 割の所まで 12.75%）、右下へ青み rgb(64,112,255) を 7% 混ぜて対角に流す。中央は元の地のまま */
  /* 同日「左上のオレンジだけやや弱めて、黒に気持ち近づける。枠が見えなくならないように」:
     黒地は混ぜる量を減らすと紺の地に負けて色相が 17° → 0〜330°（赤紫）へずれるので、量 15% はそのままにして、混ぜた色を 18% 黒へ寄せる（WARM_DIM）。
     左上の角 rgb(58,45,40) → rgb(48,37,33)、色相 17° → 16°。ページの地 #0a0a14 との明るさの比 1.49 → 1.32（枠の中央は 1.11）で、枠の縁は残る。
     白地は黒へ寄せると角だけ暗く濁るので、量だけ 15% → 12%（角 rgb(238,224,205) → rgb(237,226,211)、ページの地 #fcfbf8 との比 1.25 → 1.23、中央は 1.16）
     同日 2 回目「もう気持ちオレンジ、黒に近づける」: 黒へ寄せる量 18% → 30%。角 rgb(48,37,33) → rgb(40,32,28)、色相 20°、ページの地との比 1.32 → 1.23（中央 1.11 より上なので枠の縁は残る） */
  var WARM = [255, 170, 60], WARM_DARK = 0.15, WARM_DIM = 0.30, WARM_LIGHT = 0.12, COOL = [64, 112, 255], COOL_GROUND = 0.07;
  var RG = 1 - TH, SIDE = (1 - LO - SPAN) / 2;   /* 行間（升の高さに対して）と、開ききった升の左右の隙間 */
  var grain = null;
  function grainTile() {   /* v1 の film() と同じ 160 角の粒子。1 回だけ作る */
    var c = document.createElement("canvas"); c.width = c.height = 160;
    var g = c.getContext("2d"), d = g.createImageData(160, 160), s = 7;
    for (var i = 0; i < d.data.length; i += 4) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      var v = 180 + (s >> 16 & 255) * 0.55 | 0;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0); return c;
  }
  var scrollT = 0;
  window.addEventListener("scroll", function () { scrollT = performance.now(); }, { passive: true });

  figs.forEach(function (fig) {
    var host = fig.querySelector(".va__in"), img = fig.querySelector("img");
    if (!host || !img) return;
    if (img.complete && img.naturalWidth) start(); else img.addEventListener("load", start, { once: true });

    function start() {
      var cv = document.createElement("canvas");
      cv.className = "beat"; cv.setAttribute("aria-hidden", "true");
      host.appendChild(cv);
      var ctx = cv.getContext("2d");
      if (!ctx) { cv.remove(); return; }
      fig.classList.add("va--beat");

      var gap = getComputedStyle(host).backgroundColor || "#171724";
      var dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      var off = document.createElement("canvas"), og = off.getContext("2d");
      var w = 0, h = 0, M = 0, gx = 0, gy = 0, cw = 1, ch = 1, ground = gap;
      if (!grain) grain = grainTile();
      var grainFill = ctx.createPattern(grain, "repeat");

      function size() {
        var nw = Math.max(1, Math.round(cv.clientWidth * dpr)), nh = Math.max(1, Math.round(cv.clientHeight * dpr));
        if (nw === w && nh === h) return;
        w = nw; h = nh; cv.width = w; cv.height = h; off.width = w; off.height = h;
        /* 升目を枠の内側に置く（依頼側 2026-11-08「図柄が枠の端で中途半端に切れて見える。少し内側に」）
           外周の余白 M ＝ 行間（升の 0.32）の 1.5 倍（行間：余白 ＝ 2：3）。開ききった升の外側が上下左右とも M になるよう置く */
        ch = h / (ROWS + 2 * RG); M = ch * RG * 1.5;
        cw = (w - 2 * M) / (COLS - 2 * SIDE);
        gx = M - cw * SIDE; gy = M - ch * RG / 2;
        ground = groundFill();
        /* 写真を裏画面に 1 枚だけ焼く（v1 と同じ 1.05 倍の cover。写真には色を足さない） */
        var sc = Math.max(w / img.naturalWidth, h / img.naturalHeight) * 1.05;
        var iw = img.naturalWidth * sc, ih = img.naturalHeight * sc;
        og.clearRect(0, 0, w, h);
        og.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
      }
      function groundFill() {
        var m = /(\d+(?:\.\d+)?)\D+(\d+(?:\.\d+)?)\D+(\d+(?:\.\d+)?)/.exec(gap);
        if (!m) return gap;
        var g = [+m[1], +m[2], +m[3]];
        var dark = (g[0] + g[1] + g[2]) / 3 < 128;
        function mix(to, a, dim) { return "rgb(" + g.map(function (v, i) { return Math.round((v + (to[i] - v) * a) * (1 - (dim || 0))); }).join(",") + ")"; }
        function warm(k) { return dark ? mix(WARM, WARM_DARK * k, WARM_DIM) : mix(WARM, WARM_LIGHT * k); }
        var lg = ctx.createLinearGradient(0, 0, w, h);
        lg.addColorStop(0, warm(1));
        lg.addColorStop(0.2, warm(0.85));
        lg.addColorStop(0.58, gap);
        lg.addColorStop(1, mix(COOL, COOL_GROUND));
        return lg;
      }
      size();
      window.addEventListener("resize", size);

      var px = -1e5, py = -1e5, hv = 0, want = 0;
      fig.addEventListener("pointermove", function (e) {
        var r = cv.getBoundingClientRect(); if (!r.width) return;
        px = (e.clientX - r.left) / r.width * w;
        py = (e.clientY - r.top) / r.height * h;
        want = 1;
      }, { passive: true });
      fig.addEventListener("pointerleave", function () { want = 0; }, { passive: true });

      var t0 = performance.now(), on = false, skip = 0;

      function draw(now) {
        var t = (now - t0) * 0.0013;
        hv += (want - hv) * 0.08;
        var sh = ch * TH;
        ctx.fillStyle = ground; ctx.fillRect(0, 0, w, h);
        for (var r = 0; r < ROWS; r++) {
          var cy = gy + (r + 0.5) * ch, sy = cy - sh / 2;
          for (var c = 0; c < COLS; c++) {
            var o = (Math.sin(t + c * 0.38 + r * 0.52) + 1) / 2;
            var cx = gx + (c + 0.5) * cw;
            var dx = px - cx, dy = py - cy;
            var near = hv > 0.01 ? Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / (w * 0.30)) * hv : 0;
            var sw = cw * (LO + SPAN * o) + cw * 0.20 * near;
            var sx = cx - sw / 2;
            if (sx < M) { sw -= M - sx; sx = M; }   /* カーソルで広がった升も外周の余白には出さない */
            if (sx + sw > w - M) sw = w - M - sx;
            if (sw <= 0.5) continue;
            ctx.drawImage(off, sx, sy, sw, sh, sx, sy, sw, sh);
            /* カーソルの下の罫（升の下に本文色の線）は 2026-11-08「ホバーで反応するのは残しつつ、アンダーラインが出るのはやめる」で外した。近さで開きが増える（near）はそのまま */
          }
        }
        /* v1 の film(ctx, w, h, .09)：面全体に粒子を overlay で 9% */
        if (grainFill) { ctx.globalCompositeOperation = "overlay"; ctx.globalAlpha = GRAIN; ctx.fillStyle = grainFill; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
      }

      function frame(now) {
        if (!on) return;
        if (html.classList.contains("is-static")) { fig.classList.remove("va--beat"); cv.remove(); on = false; return; }
        if (!(now - scrollT < 160 && (++skip & 1))) { size(); draw(now); }
        requestAnimationFrame(frame);
      }
      /* 画面の外では止める。時間は進めたままにして、戻ったとき拍の続きから（media-gl と同じ） */
      new IntersectionObserver(function (es) {
        var v = es[0].isIntersecting;
        if (v && !on) { on = true; requestAnimationFrame(frame); } else if (!v) on = false;
      }).observe(cv);
    }
  });
})();
