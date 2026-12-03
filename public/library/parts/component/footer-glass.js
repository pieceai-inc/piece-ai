/* footer-glass — フッターを終景の写真の上へ重ね（--ftr-h）、画面に入ったら時間でふわっと現す（.is-shown）。footer-glass.css と組（デザイン案だけ） */
(function () {
  var f = document.querySelector(".fed.fed--invert"); if (!f) return;
  /* 重ねる量: フッターの高さ。ただし終景の結びの語（LOVE & PEACE と下の文）には重ならないよう、固定された写真の中で文の下端 ＋ 28px より下だけ
     （2026-10-25「SP 版のとき重なるのはおかしい」。PC は余裕があるので高さぶん重なる） */
  /* 2026-10-26「フッターが出るとき少しカクッとなる。スマホは特に。基本スクロールは滑らかに」: 重ねる量はフッターの高さいっぱい。
     スマホで結びの語を避けて 317px（フッター 410px）にしていたため、最後の約 90px で終景の固定が外れ、透けて見える森が急に動き出していた。
     いっぱいに重ねれば固定はページの終わりまで外れない。結びの語には、面が近づいたら先に文を消して重ならないようにする（--cpf） */
  var set = function () { f.style.setProperty("--ftr-h", f.offsetHeight + "px"); };
  var sw = window.innerWidth; set(); window.addEventListener("resize", function () { if (window.innerWidth !== sw) { sw = window.innerWidth; set(); } }); if (document.fonts && document.fonts.ready) document.fonts.ready.then(set);   /* 重ねる量は幅が変わったときだけ測り直す（スマホのアドレスバーの出入りで面の位置が動かないように） */
  /* 現れ方（同日 2 回目「スクロールしたときの表示のされ方がぎこちない。ふわっとスムーズに、高級感のある上品なインタラクションに」）:
     スクロールに直接つなぐのをやめ（薄い面が写真と違う速さで動いて見えた）、フッターが 3 割見えたら 1 回、時間で現す（.is-shown。面はぼけから浮かび上がり、中身が少し遅れて順に）。
     フッターが画面の下へ出きったら戻す（もう一度下りてきたときにまた現れる）。写真のゆっくりした動き（--fpp）だけはスクロールの割合に合わせる */
  var cur = 0, run = false;
  var target = function () { var r = f.getBoundingClientRect(); return Math.min(1, Math.max(0, (window.innerHeight - r.top) / (r.height * 0.85))); };
  var fin = document.querySelector("#finale"), cp = fin && fin.querySelector(".fin__copy"), lastFade = -1, lastFpp = "", coarse = window.matchMedia("(max-width: 767px), (pointer: coarse)");
  var tick = function () {
    var r = f.getBoundingClientRect(), vh = window.innerHeight;
    if (r.top < vh - r.height * 0.3) f.classList.add("is-shown"); else if (r.top > vh) f.classList.remove("is-shown");
    if (cp) {   /* 結びの文の下端から 24px の所に面の上端が来るまでの 90px で文を消す（PC は面が届かないので 1 のまま） */
      var cb = 0; Array.prototype.forEach.call(cp.children, function (e) { if (e.textContent.trim()) cb = Math.max(cb, e.getBoundingClientRect().bottom); });
      var fade = cb > 0 ? Math.max(0, Math.min(1, (r.top - cb - 12) / 60)) : 1;   /* 2026-11-08「Members でも結びの語を消さない」: 消し始めを 24+90 → 12+60px に。面が本当に届く直前だけ */ fade = Math.round(fade * 100) / 100;
      if (fade !== lastFade) { lastFade = fade; fin.style.setProperty("--cpf", String(fade)); }
    }
    /* 2026-11-27「スマホだとカクカク。もっとシームレスに」: --fpp を <html> に書くと、毎こまページ全体の再計算になっていた（スマホでいちばん重い所）。
       使うのは終景の写真（#finale .fin__vid）だけなので #finale に書く。スマホは写真を動かさない（footer-glass.css）ので書かない */
    if (coarse.matches) { run = false; return; }
    var t = target(); cur += (t - cur) * 0.1; if (Math.abs(t - cur) < 0.001) cur = t; var v = cur.toFixed(4); if (fin && v !== lastFpp) { lastFpp = v; fin.style.setProperty("--fpp", v); } if (cur !== t) requestAnimationFrame(tick); else run = false;
  };
  var kick = function () { if (!run) { run = true; requestAnimationFrame(tick); } };
  window.addEventListener("scroll", kick, { passive: true }); window.addEventListener("resize", kick); kick();
})();

/* 光と影の層（2026-10-25「メタリックなグラデーション・背景色のインタラクションも参考を忠実に」。参考 usestate v6 の光と影の動画の代わり）:
   無彩色の明るさ 0.5〜0.84 の柔らかな斜めの帯（2 方向が重なり、ゆがみながら 40s ほどでゆっくり流れる）。乗算・不透明度 .5 で、純白の面は 192〜234 の灰に、写真は少し暗い所が動く。
   終景（#finale）が画面に入っているあいだだけ描く */
(function () {
  var fin = document.querySelector("#finale"); if (!fin) return;
  /* スマホは画面いっぱいの乗算の層を作らない（2026-10-25「スマホ版でフッターの切り替えの動きがたつく」: 画面全体の合成とアドレスバーの出入りでの作り直しが重かった）。面の光は CSS の滑る層で（footer-glass.css） */
  if (window.matchMedia("(max-width: 767px), (pointer: coarse)").matches) { document.documentElement.classList.add("ftr-light-css"); return; }
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches || /cds-static/.test(location.search);
  var cv = document.createElement("canvas"); cv.className = "ftr-light"; cv.setAttribute("aria-hidden", "true");
  var gl = cv.getContext("webgl", { antialias: false, alpha: false }); if (!gl) { document.documentElement.classList.add("no-ftr-light"); return; }
  var VS = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";
  var FS = [
    "precision highp float;",
    "uniform vec2 uRes; uniform float uT;",
    "float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }",
    "float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }",
    "float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.02 + 7.3; a *= 0.5; } return v; }",
    "float bands(float s, float w){ float b = 0.5 + 0.5 * sin(s); return smoothstep(0.5 - w, 0.5 + w, b); }",
    "void main(){ vec2 p = gl_FragCoord.xy / uRes.y; float t = uT;",
    "  vec2 q = p + 0.35 * vec2(fbm(p * 1.1 + vec2(t * 0.02, 0.0)), fbm(p * 1.1 + vec2(3.1, -t * 0.017))) ;",
    /* 主の帯: 右上 → 左下へ走る柔らかな光と影（画面の高さに 2.2 本）。副の帯: ほぼ直交するかすかな影（窓の桟のような） */
    "  float s1 = dot(q, normalize(vec2(1.0, 0.82))) * 6.2831 * 1.1 - t * 0.16;",
    "  float s2 = dot(q, normalize(vec2(-0.9, 1.0))) * 6.2831 * 0.8 + t * 0.09 + 1.7;",
    "  float l = 0.67 + 0.14 * (bands(s1, 0.42) - 0.5) * 2.0 + 0.05 * (bands(s2, 0.48) - 0.5) * 2.0;",
    "  l += 0.06 * (1.0 - length((gl_FragCoord.xy / uRes - vec2(0.1, 0.95)) * vec2(1.0, 1.2)));",   /* 左上ほど明るい（参考の面の左上 231） */
    "  l += (fbm(p * 3.0 - vec2(t * 0.03, 0.0)) - 0.5) * 0.06;",
    "  l = clamp(l, 0.5, 0.84);",
    "  gl_FragColor = vec4(vec3(l), 1.0); }"
  ].join("\n");
  var sh = function (t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.error("[footer-glass]", gl.getShaderInfoLog(o)); return null; } return o; };
  var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS); if (!vs || !fs) { document.documentElement.classList.add("no-ftr-light"); return; }
  document.body.appendChild(cv);
  var pg = gl.createProgram(); gl.attachShader(pg, vs); gl.attachShader(pg, fs); gl.linkProgram(pg); gl.useProgram(pg);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(pg, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var U = { res: gl.getUniformLocation(pg, "uRes"), t: gl.getUniformLocation(pg, "uT") };
  var size = function () { var s = 0.5, w = Math.max(1, Math.round(window.innerWidth * s)), h = Math.max(1, Math.round(window.innerHeight * s)); if (cv.width !== w || Math.abs(cv.height - h) > 60) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); } gl.uniform2f(U.res, cv.width, cv.height); };   /* 高さの小さな変化では作り直さない */   /* 柔らかな光なので半分の解像度で十分 */
  size(); window.addEventListener("resize", size);
  var t0 = performance.now(), on = false;
  var draw = function (t) { gl.uniform1f(U.t, t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  var scrollT = 0, skip = 0; window.addEventListener("scroll", function () { scrollT = performance.now(); }, { passive: true });
  var frame = function (now) { if (!on) return; if (reduced || !(now - scrollT < 160 && (++skip & 1))) draw(reduced ? 20 : (now - t0) / 1000 + 20); if (!reduced) requestAnimationFrame(frame); };   /* スクロール中は 1 こまおき */
  /* 終景の固定された写真が画面の半分以上を占めているあいだ */
  var check = function () { var r = fin.getBoundingClientRect(), vis = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0); var want = vis > window.innerHeight * 0.5; cv.classList.toggle("is-on", want); if (want && !on) { on = true; requestAnimationFrame(frame); } else if (!want && on) { setTimeout(function () { if (!cv.classList.contains("is-on")) on = false; }, 1300); } };
  window.addEventListener("scroll", check, { passive: true }); window.addEventListener("resize", check); check();
})();
