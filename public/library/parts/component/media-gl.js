/* media-gl — Owned Media の 3 記事の面に、動くグラフィック（デザイン案だけ。project.json の js / css）。
   依頼側 2026-10-25「ここは写真ではなく、添付のようなグラフィックを動きもつけて入れる。参考サイトを忠実に。参考 tech.garage.co.jp」
   参考の実測（OGL、事業の 3 つの正方形）: 形はテクスチャ画像を shader で流す・回すだけ。ここでは画像は使わず、同じ見え方を式で描く:
     facets（緑）… 立方体の面の並び（等角）。#16a283〜#27dd95。左下へ 15px/s ずつ流れる（1 周約 27s）
     bars（シアン）… 上 #63dae4・中 #2caacb・下 #69cdeb の縦のグラデーションに、白の縦棒の束で十字（横の帯は高さの 15%・23 本、縦は 7 本、
                     不透明度 0.33〜0.70 で中央ほど濃い）。棒だけ左へ 12px/s
     circles（紫）… 地 #6b3bb2 に、円錐のグラデーションの大きな円（縁はぼける）、くっきりした桃色の球、右下の斜めの半透明の面。
                     それぞれ時計回りに 4.7 / 10.96 / 1.2°/s
   粒: 灰の止まった粒を 5% で。カーソル・スクロールには反応しない（参考どおり）。画面の外では止める。
   記事との対応: 最初の 3 年で身につける（積み上がる）＝ facets、広く浅く、そして深く（横の広さと縦の深さ）＝ bars、東洋的な協力（重なり合う円）＝ circles
   色（同日「色が派手すぎるので、モノトーン・ゴールド系で色数をやや抑える」）: 緑・シアン・紫をやめ、灰の濃淡とシャンパンゴールド（#cdb38c、WAITLIST と同じ金）だけに。
   circles（同日「ホバー後に加えて自動で動きが欲しい。ゴールドを少しだけ減らす」）: 斜めの面 1.2 → 7.2°/s・円 4.7 → 9°/s で回り、球は小さな円を描いて漂う。金は灰に寄せたシャンパン（彩度を約 4 割下げる）
   facets ＝ 灰の立方体、bars ＝ 灰の地に銀の棒（同日「ここだけ茶系なので、最初の 3 年のイラストの色味に近づける」で暗い温かな黒と金の棒から）、circles ＝ 炭の地に灰と金の円錐の円・銀灰の球・金から灰へ抜ける斜めの面 */
(function () {
  var TYPES = ["facets", "bars", "circles"];
  var frames = Array.prototype.slice.call(document.querySelectorAll("#media .va")).slice(0, 3); if (!frames.length) return;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches || /cds-static/.test(location.search);
  var VS = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";
  var HEAD = [
    "precision highp float;",
    "uniform vec2 uRes; uniform float uT, uPx;",
    "float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }",
    "vec3 hex(float r, float g, float b){ return vec3(r, g, b) / 255.0; }",
    "vec3 grain(vec3 c, vec2 fc){ return c + (hash(floor(fc / uPx)) - 0.5) * 0.1 * 0.5; }"
  ].join("\n");
  var BODY = {
    /* 等角の立方体: とがった頂点が上下の六角形ごとに 1 個の立方体（上の面・左の面・右の面）。面ごとの濃淡と、面の中のゆるい明暗 */
    facets: [
      "void main(){ vec2 fc = gl_FragCoord.xy; vec2 css = fc / uPx; float H = uRes.y / uPx;",
      "  vec2 p = (css + vec2(uT * 15.0, uT * 15.0)) / (H * 0.36);",   /* 左下へ流れる（地が右上へずれて見えないよう、座標を足す） */
      "  vec2 s = vec2(1.0, 1.7320508); vec4 hc = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;",
      "  vec4 h = vec4(p - hc.xy * s, p - (hc.zw + 0.5) * s); vec2 v, id;",
      "  if (dot(h.xy, h.xy) < dot(h.zw, h.zw)) { v = h.xy; id = hc.xy; } else { v = h.zw; id = hc.zw + 0.5; }",
      "  float a = degrees(atan(v.y, v.x)); if (a < 0.0) a += 360.0;",
      "  float face = (a >= 30.0 && a < 150.0) ? 0.0 : ((a >= 150.0 && a < 270.0) ? 1.0 : 2.0);",
      "  float r = hash(id), r2 = hash(id + 7.3);",
      "  vec3 top = mix(hex(156.0, 157.0, 162.0), hex(138.0, 139.0, 144.0), r), lef = mix(hex(92.0, 93.0, 99.0), hex(104.0, 105.0, 110.0), r2), rig = mix(hex(56.0, 57.0, 62.0), hex(66.0, 67.0, 72.0), r);",
      "  vec3 c = face < 0.5 ? top : (face < 1.5 ? lef : rig);",
      "  c *= 0.93 + 0.12 * (v.y + 0.5);",   /* 面の中のゆるい明暗（上ほど明るい） */
      "  c = mix(c, c * 1.06, smoothstep(0.0, 0.6, length(v)) * (face < 0.5 ? 1.0 : 0.0));",
      "  gl_FragColor = vec4(grain(c, fc), 1.0); }"
    ].join("\n"),
    /* 十字の縦棒の束: 横の帯（高さの 15%、23 本、中央に太い 1 本）と縦の束（7 本）。棒の位置は 1 周 ＝ 面の幅で、左へ 12px/s */
    bars: [
      "float barSet(float x, float n, float span, float wMin, float wMax, float mid){ float best = 0.0;",
      "  for (int i = 0; i < 23; i++) { float fi = float(i); if (fi >= n) break; float k = 1.0 - abs(fi - (n - 1.0) * 0.5) / ((n - 1.0) * 0.5);",
      "    float cx = 0.5 + (fi - (n - 1.0) * 0.5) * span / (n - 1.0); float w = mix(wMin, wMax, k * k) + (abs(fi - (n - 1.0) * 0.5) < 0.5 ? mid : 0.0);",
      "    float d = abs(x - cx) - w * 0.5; float on = 1.0 - smoothstep(0.0, 0.0025, d); best = max(best, on * mix(0.33, 0.7, k)); }",
      "  return best; }",
      "void main(){ vec2 fc = gl_FragCoord.xy; vec2 uv = fc / uRes; float W = uRes.x / uPx;",
      "  float y = 1.0 - uv.y;",
      "  vec3 bg = y < 0.5 ? mix(hex(98.0, 99.0, 105.0), hex(60.0, 61.0, 67.0), y / 0.5) : mix(hex(60.0, 61.0, 67.0), hex(90.0, 91.0, 97.0), (y - 0.5) / 0.5);",
      "  float x = fract(uv.x + uT * 12.0 / W - 0.06);",
      "  float hb = (1.0 - smoothstep(0.072, 0.078, abs(y - 0.47))) * barSet(x, 23.0, 0.86, 0.0017, 0.017, 0.06);",
      "  float vb = (1.0 - smoothstep(0.36, 0.37, abs(y - 0.5))) * barSet(x, 7.0, 0.26, 0.004, 0.024, 0.0);",
      "  float o = max(hb, vb);",
      "  gl_FragColor = vec4(grain(mix(bg, hex(226.0, 227.0, 230.0), o), fc), 1.0); }"
    ].join("\n"),
    /* 重なる円: 地 → 円錐のグラデーションの円（縁 0.39〜0.60 でぼける）→ 桃色の球（くっきり、光は少し片寄る）→ 右下の斜めの半透明の面。中心まわりに時計回り */
    circles: [
      "vec2 rot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }",
      "vec3 conic(float t){ t = fract(t) * 8.0; float i = floor(t), f = fract(t);",
      "  vec3 c0 = hex(198.0, 184.0, 162.0), c1 = hex(226.0, 222.0, 214.0), c2 = hex(150.0, 149.0, 147.0), c3 = hex(96.0, 96.0, 98.0), c4 = hex(130.0, 123.0, 112.0), c5 = hex(188.0, 176.0, 158.0), c6 = hex(132.0, 131.0, 131.0), c7 = hex(186.0, 183.0, 178.0);",
      "  vec3 a = i < 0.5 ? c0 : i < 1.5 ? c1 : i < 2.5 ? c2 : i < 3.5 ? c3 : i < 4.5 ? c4 : i < 5.5 ? c5 : i < 6.5 ? c6 : c7;",
      "  vec3 b = i < 0.5 ? c1 : i < 1.5 ? c2 : i < 2.5 ? c3 : i < 3.5 ? c4 : i < 4.5 ? c5 : i < 5.5 ? c6 : i < 6.5 ? c7 : c0;",
      "  return mix(a, b, smoothstep(0.0, 1.0, f)); }",
      "void main(){ vec2 fc = gl_FragCoord.xy; vec2 q = (fc - 0.5 * uRes) / uRes.y / 1.2;",
      "  vec3 c = hex(30.0, 31.0, 36.0);",
      "  vec2 qb = rot(q, -radians(uT * 9.0)); float rb = length(qb); float ab = (1.0 - smoothstep(0.32, 0.5, rb));",
      "  c = mix(c, conic(atan(-qb.y, qb.x) / 6.2831853), ab * ab);",
      "  vec2 qf = rot(q - 0.035 * vec2(cos(uT * 0.55), sin(uT * 0.55)), -radians(uT * 10.96)); float rf = length(qf); float af = 1.0 - smoothstep(0.283, 0.29, rf);",
      "  vec3 fcol = mix(hex(206.0, 206.0, 210.0), hex(98.0, 99.0, 104.0), smoothstep(0.0, 0.29, length(qf - vec2(-0.05, 0.04))));",
      "  c = mix(c, fcol, af);",
      "  vec2 qm = rot(q, -radians(uT * 7.2)); float side = (qm.x - qm.y);",   /* 左下 → 右上の対角線より右下 */
      "  float am = side > 0.0 ? mix(1.0, 0.17, clamp(side / 0.9, 0.0, 1.0)) * 0.89 : 0.0;",
      "  vec3 mcol = mix(hex(190.0, 178.0, 158.0), hex(62.0, 63.0, 69.0), clamp(side / 0.9, 0.0, 1.0));",
      "  c = mix(c, mcol, am * am);",
      "  gl_FragColor = vec4(grain(c, fc), 1.0); }"
    ].join("\n")
  };
  var scrollT = 0; window.addEventListener("scroll", function () { scrollT = performance.now(); }, { passive: true });
  frames.forEach(function (fig, i) {
    var type = TYPES[i]; var host = fig.querySelector(".va__in"); if (!host) return;
    var cv = document.createElement("canvas"); cv.className = "media-gl"; cv.setAttribute("aria-hidden", "true");
    var img = host.querySelector("img"); if (img) img.remove();
    host.appendChild(cv); fig.classList.add("va--gl");
    var gl = cv.getContext("webgl", { antialias: false, alpha: false }); if (!gl) { cv.remove(); return; }
    var sh = function (t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.error("[media-gl]", type, gl.getShaderInfoLog(o)); return null; } return o; };
    var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, HEAD + "\n" + BODY[type]); if (!vs || !fs) { cv.remove(); return; }
    var pg = gl.createProgram(); gl.attachShader(pg, vs); gl.attachShader(pg, fs); gl.linkProgram(pg); gl.useProgram(pg);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pg, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = { res: gl.getUniformLocation(pg, "uRes"), t: gl.getUniformLocation(pg, "uT"), px: gl.getUniformLocation(pg, "uPx") };
    var scale = Math.min(window.devicePixelRatio || 1, 1.25);   /* 参考（garage）と同じく 1.25 倍まで（2026-10-25 スクロールのガタガタ対策） */
    var size = function () { var w = Math.max(1, Math.round(cv.clientWidth * scale)), h = Math.max(1, Math.round(cv.clientHeight * scale)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); } gl.uniform2f(U.res, w, h); gl.uniform1f(U.px, scale); };
    size(); window.addEventListener("resize", size);
    var t0 = performance.now() - i * 3000, on = false, skip = 0;
    var draw = function (t) { gl.uniform1f(U.t, t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    if (reduced) { draw(8.0); return; }
    var frame = function (now) { if (!on) return; if (!(now - scrollT < 160 && (++skip & 1))) { size(); draw((now - t0) / 1000); } requestAnimationFrame(frame); };   /* スクロール中は 1 こまおき */   /* 参考と同じく、画面の外でも時間は進む（戻ったときに続きから） */
    new IntersectionObserver(function (es) { var v = es[0].isIntersecting; if (v && !on) { on = true; requestAnimationFrame(frame); } else if (!v) on = false; }).observe(cv);
  });
})();
