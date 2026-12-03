/* hero-living-gl — FV の「生きている写真」（hero-living-editorial の canvas[data-living] を描く）。
   参考 weareuprising.com/oropress（実測: 全面 WebGL、窓のような光の面からの逆光、水面の映り込みの大きな揺れ、粒子、周辺減光、カーソルでカメラがゆっくり向きを変える）。
   1 枚の全面四角に、写真 A（今）と B（次）を重ねて描く。写真ごとの値（水面の帯・光源・揺らさない帯・霧・風の帯）は data-living の JSON。
   ・カメラ: 1 枚が出ている間に 6% ゆっくり寄りながら少し横へ流す（定点のスライダー撮影）
   ・水面: 映り込みが細い横の帯に砕けて揺れる（参考くらいはっきり）。明るい所をきらめかせる
   ・空: 雲をゆっくり流す（昼の写真だけ）。星空は星の点だけを動かし、写真（天の川・霞）は歪ませない
   ・風: 木の帯だけ、塊ごとゆったり揺らす（細かく震わせると水面に見えた）
   ・霧: 2 層を違う向き・速さで流す
   ・光: 光源の光芒とにじみ、灯台の回る光。文字のまわりでは広い幅で少しずつ弱める（境目の線を出さない）
   ・色: 霞んだ森の色（影は青緑のセージ、明るい所は淡いピンク）。粒子と周辺減光
   写真は hold 秒ごとに 2.4s で重ねて切り替え、最後の次は最初へ戻ってループする。画面外・タブ非表示では止める。WebGL が無い・動きを減らす設定は最初の写真（img.hst__still）を静止で出す */
(function () {
  var cvs = Array.prototype.slice.call(document.querySelectorAll("canvas[data-living]"));
  if (!cvs.length) return;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var VS = "attribute vec2 p; varying vec2 vUv; void main(){ vUv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }";
  var FS = [
    "precision highp float;",
    "varying vec2 vUv;",
    "uniform sampler2D uA, uB; uniform vec2 uRes, uSizeA, uSizeB; uniform float uT, uMix; uniform vec2 uPtr;",
    "uniform vec4 uWaterA, uWaterB, uLightA, uLightB, uKeepA, uKeepB, uCamA, uCamB, uWindA, uWindB; uniform vec4 uSafe; uniform vec3 uDrops[16];",
    /* 文字の塊（uSafe ＝ 画面に対する x0,y0,x1,y1）。暗く落とす方は狭い幅、光を弱める方は広い幅で少しずつ（2026-10-24「光が途中で切れて線が入って合成感がある」） */
    /* 塊からの距離（画面の高さを 1 とした角丸の距離）で外へ柔らかく減らす。四角の辺で切ると、ランプのにじみに直線の境目が出た */
    "float box(vec2 uv, float f){ float asp = uRes.x / uRes.y; vec2 c = (uSafe.xy + uSafe.zw) * 0.5, h = (uSafe.zw - uSafe.xy) * 0.5 * vec2(asp, 1.0); vec2 d = abs((uv - c) * vec2(asp, 1.0)) - h; float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); return 1.0 - smoothstep(-0.03, f, sd); }",
    "float safeMask(vec2 uv){ return 1.0 - 0.8 * box(uv, 0.14); }",
    "float safeLight(vec2 uv){ return 1.0 - 0.5 * box(uv, 0.16); }",   /* 2026-10-25「PC 版も SP 版と同じように太陽の所を自然に光らせる」: PC は文字の塊が下の広い帯になり、太陽の光を 85% まで消していた → 50%・狭い幅に（読みやすさは幕 .hst__shade が受け持つ） */
    "float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }",
    "float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }",
    "float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }",
    "float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }",
    "vec2 coverS(vec2 size){ float rs = uRes.x / uRes.y, ri = size.x / size.y; return rs > ri ? vec2(1.0, ri / rs) : vec2(rs / ri, 1.0); }",
    /* 周り 4 点の平均（星を見分ける・消すのに使う） */
    "vec3 around(sampler2D tex, vec2 p, vec2 px){ return (texture2D(tex, p + vec2(px.x, 0.0)).rgb + texture2D(tex, p - vec2(px.x, 0.0)).rgb + texture2D(tex, p + vec2(0.0, px.y)).rgb + texture2D(tex, p - vec2(0.0, px.y)).rgb) * 0.25; }",
    /* cam ＝ 寄り, 横の流し x, y, この写真が出てからの秒。rip ＝ カーソルの波紋（画面に対するずれ xy と明るさ z） */
    "vec3 scene(sampler2D tex, vec2 size, vec4 water, vec4 light, vec4 keep, vec4 cam, vec4 wind, vec2 uv, vec3 rip, out float lampK, out vec3 cy){",
    "  vec2 s = coverS(size); float ri = size.x / size.y;",
    "  vec2 iu = ((uv - 0.5) / cam.x + cam.yz) * s + 0.5;",
    "  float hz = max(water.x, 0.05);",
    "  float starsOn = step(1.5, mod(light.w, 4.0)), beamOn = step(0.5, mod(light.w, 2.0)), ripAll = step(3.5, light.w);",   /* 動き: 1 灯台の光 / 2 星空 / 4 波紋を写真全体に */
    "  float hasW = step(0.01, water.y - water.x);",
    /* カメラの傾き（2026-10-24「参考 oropress のように、アングルが上へ行くと斜俯瞰がより上になったり、立体的に自然に変わる」）: 水面の線を地平線とみなし、カーソルが上へ行くほどカメラが上がって見下ろす
       ＝ 地平線より下（水面・地面）は手前へ広がり（最大 1.24 倍）、遠景は上へずれる。横は近い地面ほど大きくずれる（視差）。uPtr は runtime の --px / --py（-1〜1、なめらかに追う） */
    "  float tl = clamp(-uPtr.y, -0.35, 1.0), kk = 1.0 + 0.24 * tl, dl = 0.045 * tl, hy = hz - dl;",
    "  iu.y = mix(iu.y + dl, hz + (iu.y - hy) / kk, smoothstep(hy - 0.004, hy + 0.004, iu.y));",
    "  iu.x -= uPtr.x * 0.018 * clamp((iu.y - hz) / max(1.0 - hz, 0.05), 0.0, 1.0) * s.x;",
    "  float inW = hasW * smoothstep(water.x, water.x + 0.03, iu.y) * (1.0 - smoothstep(water.y - 0.05, water.y, iu.y));",   /* 岸と手前の縁はゆっくり効かせる（岸が裂けて見えた。2026-10-25） */
    "  float sky = 1.0 - smoothstep(0.0, hz * 0.55, iu.y); sky = sky * sky * sky;",
    /* 波紋の届く所: 既定は水面と開けた空だけ（2026-10-24「木々の箇所も水面みたいな動きが入っている」）。ripple の写真は全体（同日「ホバーしたときは水面以外も水面のような動きをしても良い。この 2 枚」＝ アルプス・一本木） */
    "  float openSky = mix(1.0 - smoothstep(hz - 0.2, hz - 0.08, iu.y), sky, hasW);",
    "  float ripM = max(max(inW, openSky), ripAll);",
    "  iu += rip.xy * s / cam.x * ripM;",
    /* 雲: 昼の写真の空の上だけ、ゆっくり流す */
    "  if (sky > 0.001 && starsOn < 0.5) { vec2 flow = vec2(fbm(iu * 2.2 + vec2(uT * 0.035, 0.0)), fbm(iu * 2.2 + vec2(3.1, uT * 0.022))) - 0.5; iu += flow * 0.005 * sky; }",
    /* 風: 木の帯（wind ＝ x0, y0, x1, y1、強さ water.z）だけ、塊ごとゆったり揺れる。上ほど大きく、突風のように強弱が回る */
    "  float wm = smoothstep(wind.x - 0.03, wind.x + 0.03, iu.x) * (1.0 - smoothstep(wind.z - 0.03, wind.z + 0.03, iu.x)) * smoothstep(wind.y - 0.03, wind.y + 0.03, iu.y) * (1.0 - smoothstep(wind.w - 0.03, wind.w + 0.03, iu.y)) * water.z;",
    "  if (wm > 0.001) { float up = 1.0 - clamp((iu.y - wind.y) / max(wind.w - wind.y, 0.001), 0.0, 1.0); float gust = 0.6 + 0.4 * sin(uT * 0.37 + iu.x * 1.7);",
    "    iu.x += (sin(uT * 0.9 + iu.x * 2.6) * 0.0014 * up + sin(uT * 1.6 + iu.x * 9.0 + iu.y * 6.0) * 0.0004) * gust * wm * s.x; }",
    /* 水面（2026-10-24「水の動きは参考くらい、はっきり」。oropress 実測: 映り込みが画面幅の 2〜3% 横にずれる細い帯に砕け、0.5s で形が変わる）。横は画面に対して同じ強さ */
    "  float depth = clamp((iu.y - water.x) / max(water.y - water.x, 0.001), 0.0, 1.0);",
    "  float keepM = 1.0 - (smoothstep(keep.x - 0.02, keep.x, iu.x) * (1.0 - smoothstep(keep.y, keep.y + 0.02, iu.x)));",
    "  float n1 = 0.5, n2 = 0.5, chop = 0.5; vec2 wd = vec2(0.0);",
    "  if (inW > 0.001) {",
    "    float fy = mix(240.0, 80.0, depth);",
    "    n1 = noise(vec2(iu.x * 3.0 + uT * 0.12, iu.y * fy - uT * 1.5));",
    "    n2 = noise(vec2(iu.x * 7.0 - uT * 0.1, iu.y * fy * 1.8 - uT * 2.2));",
    "    chop = noise(vec2(iu.x * 20.0 + uT * 0.5, iu.y * fy * 2.8 - uT * 3.4));",
    "    float swell = sin(iu.y * fy * 0.22 - uT * 1.6 + n1 * 2.5);",
    "    float amp = mix(0.007, 0.017, depth) * s.x;",   /* 2026-10-25「FV の水面、強いのはいいがやや不自然。写真に合わせて少し調整（完全には消さない）」: 横の揺れを 0.55 倍に */
    "    wd = vec2((n1 + n2 * 0.5 + chop * 0.6 - 1.05) * amp + swell * amp * 0.3, (n2 - 0.5) * mix(0.0012, 0.005, depth)) * inW * keepM;",
    "    iu += wd;",
    "  }",
    "  vec3 c = vec3(texture2D(tex, clamp(iu + wd * 0.12, 0.001, 0.999)).r, texture2D(tex, clamp(iu, 0.001, 0.999)).g, texture2D(tex, clamp(iu - wd * 0.12, 0.001, 0.999)).b) * keep.w;",   /* 縁の色ずれは 1/3 に */   /* 写真ごとの明るさ・水面の縁の色ずれ */
    /* 輪郭を締める（2026-10-24「解像度をもっと鮮明に、Mac の壁紙みたいに」）: 画面の 1 画素ぶん離れた 4 点の平均との差を足す（アンシャープマスク）。水面（揺らしている所）と星空の粒は弱める */
    "  { vec2 o = s / (uRes * cam.x) * 1.2; vec3 bl = (texture2D(tex, iu + vec2(o.x, o.y)).rgb + texture2D(tex, iu - vec2(o.x, o.y)).rgb + texture2D(tex, iu + vec2(o.x, -o.y)).rgb + texture2D(tex, iu - vec2(o.x, -o.y)).rgb) * 0.25 * keep.w;",
    "    vec3 dd = c - bl; c += dd * 0.85 * (1.0 - 0.8 * inW) * (1.0 - 0.6 * starsOn) * smoothstep(0.004, 0.02, abs(luma(dd))); }",
    "  c *= 1.0 + (n1 + chop * 0.5 - 0.75) * 0.2 * inW;",
    /* 雲の影: 大きな明暗がゆっくり地面を流れる（昼の写真だけ） */
    "  if (starsOn < 0.5) { float land = smoothstep(hz - 0.3, hz - 0.1, iu.y); c *= 1.0 + (fbm(iu * vec2(1.3, 2.0) + vec2(uT * 0.03, uT * 0.008)) - 0.5) * 0.14 * land; }",
    /* 日の出（2026-10-25「太陽の光が昇ってくる。徐々に明るくなるように。PC・SP どちらも」「写真全体は暗くしない。元の明るさのまま」）:
       写真が出てからの秒（cam.w）で、光源の光芒とにじみだけが 7s かけて画面の 7% 下から昇り、0.2 → 1 に明るくなる（写真そのものの明るさは変えない） */
    "  float rk = clamp(cam.w / 7.0, 0.0, 1.0), rise = 1.0 - (1.0 - rk) * (1.0 - rk) * (1.0 - rk);",
    "  vec2 lp = ((light.xy - vec2(0.0, dl) - 0.5) / s - cam.yz) * cam.x + 0.5 + uPtr * vec2(0.04, 0.025) + vec2(0.0, (1.0 - rise) * 0.07);",   /* 光源: 写真の位置 → 画面の位置（寄り・流しに付いていく） */
    "  vec2 dv = (uv - lp) * vec2(uRes.x / uRes.y, 1.0); float dist = length(dv);",
    /* 星空: 星の点だけを空の極のまわりに回す（その場の星は周りの色で消し、回ってきた星を足す）。写真そのものは歪ませない（2026-10-24「変なもわれ」＝空ごと回して天の川が流れた）。灯台と地面は除く。出てからの秒で回るので、長く開いても崩れない */
    "  if (starsOn > 0.5) {",
    "    float m = (1.0 - smoothstep(hz - 0.12, hz - 0.03, iu.y)) * smoothstep(0.05, 0.12, length((iu - light.xy) * vec2(ri, 1.0)));",
    "    m *= 1.0 - smoothstep(0.08, 0.04, abs(iu.x - light.x)) * smoothstep(light.y - 0.06, light.y - 0.02, iu.y);",
    "    if (m > 0.001) {",
    "      vec2 px = 2.5 / size;",
    "      vec3 la = around(tex, iu, px) * keep.w; float pk = smoothstep(0.05, 0.16, luma(c) - luma(la));",
    "      c = mix(c, la, pk * m);",
    "      float ang = cam.w * 0.003; vec2 pole = vec2(-0.25, -0.55); vec2 r = (iu - pole) * vec2(ri, 1.0); float cs = cos(-ang), sn = sin(-ang);",
    "      vec2 src = pole + vec2(r.x * cs - r.y * sn, r.x * sn + r.y * cs) / vec2(ri, 1.0);",
    "      vec3 sc = texture2D(tex, src).rgb * keep.w; vec3 la2 = around(tex, src, px) * keep.w; float pk2 = smoothstep(0.05, 0.16, luma(sc) - luma(la2));",
    "      vec2 cell = floor(src * size / 3.0); float tw = 0.5 + 0.5 * sin(uT * (2.0 + hash(cell) * 4.0) + hash(cell + 7.0) * 6.283);",
    "      c += max(sc - la2, 0.0) * pk2 * m * (0.55 + 0.9 * tw);",
    "    }",
    "  }",
    /* 灯台のランプのまわり（半径 0.02〜0.12）は文字の側の減光・光の抑えをかけない（狭い画面でランプが文字の塊の近くに来ると、灰色にくすんだ） */
    "  lampK = beamOn * smoothstep(0.12, 0.02, dist);",
    /* 太陽のまわり（半径 0.05〜0.28）も同じく、文字の側の減光・光の抑えをかけない（2026-10-25「PC 版も SP 版と同じように太陽の所を自然に光らせる」: PC は太陽が文字の塊の近くに来て、写真ごと 36% 落ちていた）。昇るにつれて効く */
    "  lampK = max(lampK, smoothstep(0.28, 0.05, dist) * step(0.001, light.z) * (1.0 - beamOn) * rise);",
    "  float sl = mix(safeLight(uv), 1.0, lampK);",
    "  float l = luma(c);",
    "  c += smoothstep(0.62, 0.95, l) * pow(n2, 8.0) * 0.7 * inW * keepM * sl;",   /* 水面のきらめき */
    /* 水面の光（2026-10-24「水面は光の反射・映り込みで光るように」）: さざ波の頂きに横に長い光の粒。光源の真下の筋（光の道）ほど強く、遠く（水平線寄り）ほど細かく */
    "  if (inW > 0.001) {",
    "    float fy2 = mix(420.0, 120.0, depth);",
    "    float sp = noise(vec2(iu.x * mix(90.0, 30.0, depth) + uT * 0.6, iu.y * fy2 - uT * 2.6)) * noise(vec2(iu.x * mix(140.0, 50.0, depth) - uT * 0.4, iu.y * fy2 * 1.3 + uT * 1.9));",
    "    float path = exp(-pow((iu.x - light.x) / mix(0.07, 0.18, depth), 2.0));",
    "    float grow = smoothstep(0.42, 0.8, noise(vec2(iu.x * 2.6 + uT * 0.22, uT * 0.17 + iu.y * 3.0)));",   /* たまに光る（同日「水面がたまに光の反射で光るのは自然な形で残す」）: 風が水面を撫でた所だけ、数秒ごとに場所を変えてきらめく */
    "    c += vec3(0.95, 0.94, 0.92) * smoothstep(0.4, 0.62, sp) * (0.3 + 0.7 * path) * max(light.z, 0.35) * 1.15 * grow * inW * keepM * sl;",
    /* ときどき強い光の映り込み（同日「水面もたまにこういう強い光が入る。さりげなく」参考 oropress の水面）: 9s に 1 回ほど、水面の決まらない場所に縦の光の帯が 3s ほど現れ、
       さざ波で細い横の切れ端に砕ける（白〜淡いシアン、縁にわずかな赤と青のずれ）。現れて消えるまでなめらかに */
    "    { float ev = floor(uT / 9.0), ph2 = fract(uT / 9.0); float on2 = smoothstep(0.0, 0.12, ph2) * (1.0 - smoothstep(0.26, 0.4, ph2));",
    /* 出る場所は画面に見えている範囲の中、PC（横長）は文字の無い右側 45〜90%、縦長の画面は 20〜80%。写真の座標に直して使う */
    "      if (on2 > 0.001) { float wide = step(1.2, uRes.x / uRes.y); float sxp = mix(0.2 + 0.6 * hash(vec2(ev, light.x * 7.0 + water.x)), 0.45 + 0.45 * hash(vec2(ev, light.x * 7.0 + water.x)), wide);",
    "        float ex = ((sxp - 0.5) / cam.x + cam.y) * s.x + 0.5; float colm = exp(-pow((iu.x - ex) / (mix(0.025, 0.07, depth) * s.x * 1.6), 2.0));",
    "        float br = noise(vec2(iu.x * mix(70.0, 26.0, depth) + uT * 0.3, iu.y * mix(300.0, 110.0, depth) - uT * 2.4)) * (0.6 + 0.4 * noise(vec2(iu.x * 9.0, iu.y * 40.0 - uT)));",
    "        float k2 = smoothstep(0.32, 0.5, br) * colm * on2 * inW * keepM * mix(1.0, sl, 0.5);",
    "        c += vec3(0.82, 0.93, 1.0) * k2 * 1.5 + vec3(0.25, -0.05, -0.08) * k2 * smoothstep(0.5, 0.56, br) * 0.6; } }",
    "  }",
    /* 霧: 湖面と稜線（水面の上端）のあたり。2 層を違う向き・速さで流す（霧が重なりながら動く） */
    "  float band = exp(-pow((iu.y - water.x + 0.04) / 0.11, 2.0));",
    "  if (band * keep.z > 0.002) {",
    "    float m1 = fbm(vec2(iu.x * 1.4 + uT * 0.035, iu.y * 4.5 - uT * 0.01));",
    "    float m2 = fbm(vec2(iu.x * 2.6 - uT * 0.022 + 5.0, iu.y * 7.0 + uT * 0.015));",
    "    float mist = smoothstep(0.32, 0.8, m1 * 0.62 + m2 * 0.45) * band * keep.z;",
    "    c = mix(c, vec3(0.85, 0.83, 0.83), mist * 0.5);",
    "  }",
    "  vec3 lc = vec3(1.0, 0.88, 0.80);",
    /* 光: 写真の光源から空にだけ放射状に差す光芒（ゆっくり揺らぐ）＋ 光源のにじみ */
    "  float skyM = 1.0 - smoothstep(hz - 0.12, hz, iu.y);",
    "  if (skyM * light.z > 0.001) { float rays = fbm(vec2(atan(dv.y, dv.x) * 2.2 + uT * 0.03, uT * 0.05));",
    "    rays = smoothstep(0.45, 0.8, rays) * smoothstep(0.04, 0.3, dist);",
    "    c += lc * rays * exp(-dist * 2.0) * skyM * 0.45 * light.z * sl * mix(0.35, 1.0, rise); }",
    "  c += lc * (exp(-dist * 3.4) * 0.7 + exp(-dist * 11.0) * 0.95 * mix(0.35, 1.0, rise)) * light.z * sl;",   /* 広いにじみは最初から元の明るさ（同日「PC 版で写真が前より暗い。前の明るさ・鮮明さに戻す」）。昇って明るくなるのは芯だけ */
    /* 灯台: 光が約 5.5s で一回り。横を向くと光の帯が左右へ伸び（霧で揺らぐ）、こちらを向くと強く光る。帯はランプの中から柔らかく始まり（後ろで切らない）、先へ行くほど薄れる */
    "  if (beamOn > 0.5) {",
    "    float th = uT * 1.15; float facing = pow(max(cos(th), 0.0), 12.0); float side = sin(th);",
    "    vec2 bd = normalize(vec2(side >= 0.0 ? 1.0 : -1.0, -0.035));",
    "    float along = dot(dv, bd), perp = abs(dv.x * bd.y - dv.y * bd.x), a = max(along, 0.0);",
    "    float cone = smoothstep(-0.03, 0.05, along) * exp(-perp / (0.012 + a * 0.1)) * exp(-a / (0.12 + 0.9 * abs(side)));",
    "    float haze = 0.55 + 0.45 * fbm(vec2(along * 5.0 - uT * 0.25, perp * 22.0));",
    "    c += lc * cone * haze * abs(side) * 0.9 * sl;",
    "    c *= 1.0 - (1.0 - facing) * 0.14 * exp(-dist * 9.0);",   /* 向いていない間、ランプのまわりを広く柔らかく少し落とす（輪の境目を出さない） */
    "    c += lc * (exp(-dist * 5.0) * 0.3 + exp(-dist * 22.0) * 0.5) * facing * sl;",   /* 元の写真のランプが白く飛んでいるので、閃きは控えめに（大きな平たい白い塊にしない） */
    "  }",
    /* 色の光（水面を滑る光の軌跡・粒・流線・光の輪）はすべてやめた（2026-10-24「光に浮遊は変なので全てとる。元に戻す。水面がたまに光の反射で光るのは自然な形で残す」） */
    "  cy = vec3(0.0);",
    "  c += vec3(0.9, 0.93, 1.0) * rip.z * ripM * 0.05;",
    "  return c;",
    "}",
    /* カーソルの波紋（2026-10-24「ホバーしたとき水面がリアルに動く」「激しすぎる。参考くらい忠実に」）: 動いた跡に落とした点（x, y, 時刻）から輪が広がり、2s で消える */
    "vec3 drops(vec2 uv){ vec2 o = vec2(0.0); float hi = 0.0; float asp = uRes.x / uRes.y;",
    "  for (int i = 0; i < 16; i++) { vec3 dp = uDrops[i]; float age = uT - dp.z; if (age < 0.0 || age > 2.0) continue;",
    "    vec2 v = (uv - dp.xy) * vec2(asp, 1.0); float r = length(v); float front = age * 0.22;",
    "    float ring = exp(-pow((r - front) * 22.0, 2.0)) * exp(-age * 1.9) * smoothstep(0.0, 0.08, age);",
    "    float w = sin((r - front) * 70.0) * ring;",
    "    o += (r > 0.0001 ? v / r : vec2(0.0)) * w * 0.0042 / vec2(asp, 1.0); hi += max(w, 0.0) * ring; }",
    "  return vec3(o, hi); }",
    "void main(){",
    "  vec3 rp = drops(vUv);",
    /* 画面の横帯がずれる揺らぎ（サイバーな効果）もやめた（同日） */
    "  vec2 vuv = vUv;",
    "  float kA = 0.0, kB = 0.0, mk = smoothstep(0.0, 1.0, uMix); vec3 cyA = vec3(0.0), cyB = vec3(0.0);",
    "  vec3 c = scene(uA, uSizeA, uWaterA, uLightA, uKeepA, uCamA, uWindA, vuv, rp, kA, cyA);",
    "  if (uMix > 0.001) { c = mix(c, scene(uB, uSizeB, uWaterB, uLightB, uKeepB, uCamB, uWindB, vuv, rp, kB, cyB), mk); kA = mix(kA, kB, mk); cyA = mix(cyA, cyB, mk); }",
    /* 最初に白く光って暗く落ち着く出方はやめた（2026-10-24「最初明るくて、暗くなるインタラクションも不要」） */
    /* 色: 霞んだ森（影は青緑のセージ、明るい所は淡いピンク）。2026-10-24「写真を綺麗に」「写真が暗すぎる」で、色を抜く量・黒の浮き・周辺減光を減らした */
    "  float l = luma(c);",
    "  c = mix(vec3(l), c, 0.78);",
    "  c = mix(c, c * vec3(0.8, 0.95, 0.96) + vec3(0.0, 0.02, 0.025), (1.0 - l) * 0.65);",
    "  c = mix(c, c * vec3(1.05, 0.93, 0.92) + vec3(0.03, 0.005, 0.0), smoothstep(0.4, 1.0, l) * 0.6);",
    "  c = c * 0.97 + 0.012;",
    "  { vec3 cc = clamp(c, 0.0, 1.0); c = mix(c, cc * cc * (3.0 - 2.0 * cc), 0.22); }",   /* 中間の明暗を少し立てる（霞で眠く見えた）。白を超える所（灯台のランプ）で曲線が赤だけ下げてシアンの塊になったので、0〜1 に収めてから掛ける（2026-10-24「灯台の光の中の緑の光」） */
    "  vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.4;",
    "  c *= 1.0 - 0.36 * (1.0 - safeMask(vUv)) / 0.8 * (1.0 - kA);",   /* 文字の塊のまわりを柔らかく落とす */
    "  c += cyA;",
    /* 光の粒（2026-10-24「たまにキラキラ光る粒子の表現は残す。さりげなく。やりすぎ注意」→「こういう光の粒を入れる。参考 weareuprising.com」）: 幕が明けて 5s 後から 9s かけて現れる。
       約 7000px² に 1 つの小さな点（1.5px ほど）が、ゆっくり上へ漂い、いつもうっすら見えて、ときどき（それぞれ 2〜5s に 1 回）少し強く瞬く。色は青みの白・淡いシアン。文字の後ろは弱める */
    "  { float cyb = smoothstep(5.0, 14.0, uT);",
    "    if (cyb > 0.001) { float px = uRes.y / 900.0, cs = 26.0 * px; vec2 fp = vUv * uRes, drift = vec2(0.0, uT * 5.0 * px);",
    "      vec2 cell = floor((fp + drift) / cs); float hp = hash(cell + 17.0);",
    "      if (hp > 0.93) { vec2 ctr = (cell + 0.25 + 0.5 * vec2(hash(cell + 3.1), hash(cell + 5.7))) * cs - drift; float kq = floor(hash(cell + 9.3) * 4.0);",
    "        vec3 pc = kq < 1.5 ? vec3(0.86, 0.93, 1.0) : kq < 3.0 ? vec3(0.55, 0.86, 1.0) : vec3(0.62, 0.95, 0.92);",   /* 参考 weareuprising.com の粒: 青みの白・淡いシアン（2026-10-24「こういう光の粒を入れる」） */
    "        float tw = 0.35 + 0.65 * smoothstep(0.8, 1.0, sin(uT * (1.3 + 1.6 * hash(cell + 1.3)) + hp * 40.0));",   /* いつもうっすら見え、ときどき少し強く瞬く */
    "        c += pc * smoothstep(1.5 * px, 0.25 * px, length(fp - ctr)) * tw * 0.4 * cyb * mix(1.0, safeLight(vUv), 0.7); } } }",
    /* 粒子（フィルムの粒）はやめた（2026-10-24「写真の解像度を Mac のディスプレイ表示くらい鮮明に」。細部が粒でにじんだ） */
    "  gl_FragColor = vec4(c, 1.0);",
    "}"
  ].join("\n");

  cvs.forEach(function (cv) {
    var cfg; try { cfg = JSON.parse(cv.getAttribute("data-living")); } catch (e) { return; }
    var photos = cfg.photos || []; if (!photos.length) return;
    var gl = cv.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    var stage = cv.parentNode;
    if (!gl) { stage.classList.add("is-nogl"); return; }
    var sh = function (type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error("[hero-living]", gl.getShaderInfoLog(s)); return null; } return s; };
    var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS); if (!vs || !fs) { stage.classList.add("is-nogl"); return; }
    var pg = gl.createProgram(); gl.attachShader(pg, vs); gl.attachShader(pg, fs); gl.linkProgram(pg); gl.useProgram(pg);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pg, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ["uCamA", "uCamB", "uWindA", "uWindB", "uDrops", "uSafe", "uA", "uB", "uRes", "uSizeA", "uSizeB", "uT", "uMix", "uPtr", "uWaterA", "uWaterB", "uLightA", "uLightB", "uKeepA", "uKeepB"].forEach(function (n) { U[n] = gl.getUniformLocation(pg, n); });
    gl.uniform1i(U.uA, 0); gl.uniform1i(U.uB, 1);

    /* 描く細かさ: 画面の画素密度（最大 2）。滑らかに回らない端末では 0.8 倍ずつ下げる（最低 1） */
    var scale = Math.min(window.devicePixelRatio || 1, 2);
    /* 面（.hst__stage）は視差のために 1.08 倍に拡大されているので、その拡大ぶんも含めた実際の画素数で描く（拡大で 8% ぼけていた） */
    var zoom = 1;
    var resize = function () { var r = cv.getBoundingClientRect(); if (cv.clientWidth) zoom = Math.max(1, Math.min(1.2, r.width / cv.clientWidth)); var w = Math.max(1, Math.round(cv.clientWidth * zoom * scale)), h = Math.max(1, Math.round(cv.clientHeight * zoom * scale)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); } gl.uniform2f(U.uRes, w, h); };
    window.addEventListener("resize", resize); resize(); setTimeout(resize, 2600);   /* 出現の拡大が終わってから測り直す */

    /* 写真をテクスチャに。画面を覆うのに要る幅（横長は描く幅、縦長は高さ × 写真の比。寄り 1.06 倍ぶんも足す）で、2600px までは 2400、3800px までは 3600、それより大きい画面（5K・大きな Retina）は 5400。読めたものから使う */
    var maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
    var need = Math.max(cv.width, cv.height * 1.5) * 1.06;
    var tex = photos.map(function (ph) {
      var t = { tex: gl.createTexture(), w: 1, h: 1, ready: false, ph: ph };
      var img = new Image(); img.decoding = "async";
      img.onload = function () {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        t.w = img.naturalWidth; t.h = img.naturalHeight; t.ready = true;
      };
      img.src = need > 3800 && ph.xl && maxTex >= 8192 ? ph.xl : need > 2600 && maxTex >= 4096 ? ph.pc : ph.sp;
      return t;
    });
    /* カメラ: 出てからの秒 age で、寄り 1 → 1.06・横の流し 0 → ±0.012（写真ごとに向きを変える）。?fv で止めたときは 0〜30s を行き来する */
    var life = (cfg.hold || 9) + 4.8;
    var cam = function (slot, idx, age) {
      if (pin) { age = age % 60; age = age > 30 ? 60 - age : age; }
      var k = Math.min(1, age / life), dir = idx % 2 ? -1 : 1;
      gl.uniform4f(U[slot === 0 ? "uCamA" : "uCamB"], 1 + 0.06 * k, dir * 0.012 * k, -0.004 * k, reduced ? 30 : age);   /* 動きを減らす設定は日の出のあと（30s）の姿 */
    };
    var setScene = function (slot, t) {
      var ph = t.ph, sfx = slot === 0 ? "A" : "B", w = ph.wind;
      gl.activeTexture(slot === 0 ? gl.TEXTURE0 : gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.uniform2f(U["uSize" + sfx], t.w, t.h);
      gl.uniform4f(U["uWater" + sfx], ph.water[0], ph.water[1], w ? w[4] : 0, ph.shaft);
      gl.uniform4f(U["uWind" + sfx], w ? w[0] : 0, w ? w[1] : 0, w ? w[2] : 0, w ? w[3] : 0);
      gl.uniform4f(U["uLight" + sfx], ph.light[0], ph.light[1], ph.light[2], ph.fx || 0);
      gl.uniform4f(U["uKeep" + sfx], ph.keep[0], ph.keep[1], ph.mist == null ? 0.6 : ph.mist, ph.gain || 1.0);
    };

    /* 文字の塊の位置（canvas に対する 0〜1）。見出しの出現・書体の読み込みで動くので 1s ごとに測り直す */
    var mainEl = cv.closest("section") ? cv.closest("section").querySelector(".hst__main") : null;
    var safe = function () { if (!mainEl) { gl.uniform4f(U.uSafe, -1, -1, -1, -1); return; } var c = cv.getBoundingClientRect(), m = mainEl.getBoundingClientRect(); gl.uniform4f(U.uSafe, (m.left - c.left) / c.width, (m.top - c.top) / c.height, (m.right - c.left) / c.width, (m.bottom - c.top) / c.height); };
    safe(); setInterval(safe, 1000); window.addEventListener("resize", safe);

    var sec = cv.closest("section"), visible = true;
    /* カーソル・指の跡に波紋の点を落とす（12px 以上動いたら、40ms に 1 つまで。新しい 16 個を使う） */
    var drops = new Float32Array(48); for (var di = 0; di < 16; di++) drops[di * 3 + 2] = -99;
    var dropI = 0, lastDrop = { x: -1, y: -1, t: 0 };
    var addDrop = function (e) {
      if (reduced) return;
      var r = cv.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom) return;
      var now = performance.now(), dx = e.clientX - lastDrop.x, dy = e.clientY - lastDrop.y;
      if (now - lastDrop.t < 40 || dx * dx + dy * dy < 144) return;
      lastDrop = { x: e.clientX, y: e.clientY, t: now };
      drops[dropI * 3] = (e.clientX - r.left) / r.width; drops[dropI * 3 + 1] = (e.clientY - r.top) / r.height; drops[dropI * 3 + 2] = (now - t0) / 1000;
      dropI = (dropI + 1) % 16;
    };
    window.addEventListener("pointermove", addDrop, { passive: true });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { es.forEach(function (e) { visible = e.isIntersecting; }); }).observe(sec || cv);

    var hold = (cfg.hold || 9) * 1000, XF = 2400, cur = 0, nxt = -1, swapAt = 0, t0 = performance.now(), shown = false, curAt = -1;
    /* 確認用: URL に ?fv=番号（0 始まり）を付けると、その写真で止める（切り替えない） */
    var qfv = new URLSearchParams(location.search).get("fv"), pin = qfv !== null && !isNaN(parseInt(qfv, 10));
    if (pin) cur = Math.max(0, parseInt(qfv, 10)) % photos.length;
    cv._living = { drops: drops, state: function () { return { cur: cur, nxt: nxt, scale: scale, tex: tex.map(function (t) { return t.w; }) }; } };   /* 検証用（波紋の点・いまの写真を外から読む） */
    var draw = function (now) {
      var a = tex[cur]; if (!a.ready) return false;
      if (curAt < 0) curAt = now;
      var mix = nxt >= 0 ? Math.min(1, (now - swapAt) / XF) : 0;
      setScene(0, a); setScene(1, nxt >= 0 ? tex[nxt] : a);
      cam(0, cur, (now - curAt) / 1000); cam(1, nxt >= 0 ? nxt : cur, ((nxt >= 0 ? swapAt : curAt) > 0 ? now - (nxt >= 0 ? swapAt : curAt) : 0) / 1000);
      gl.uniform1f(U.uMix, mix);
      gl.uniform1f(U.uT, reduced ? 4.0 : (now - t0) / 1000);
      var px = sec ? parseFloat(sec.style.getPropertyValue("--px")) || 0 : 0, py = sec ? parseFloat(sec.style.getPropertyValue("--py")) || 0 : 0;
      gl.uniform2f(U.uPtr, px, py);
      gl.uniform3fv(U.uDrops, drops);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (nxt >= 0 && mix >= 1) { cur = nxt; nxt = -1; curAt = swapAt; }
      if (!shown) { shown = true; stage.classList.add("is-gl"); }
      return true;
    };
    /* 次の写真: 読めているものの中から順に（読めていない写真で止まらない） */
    var pickNext = function () { for (var k = 1; k < photos.length; k++) { var j = (cur + k) % photos.length; if (tex[j].ready) return j; } return -1; };
    var next = performance.now() + hold, perf = { n: 0, sum: 0, last: 0 };
    /* スクロール中は 1 こま おきに描く（2026-10-25「スクロールのガタガタを無くしたい。早くスクロールしたときもスムーズに」: スクロールの合成に GPU を譲る。霧や水の動きは 30fps でも見た目は変わらない） */
    var scrollT = 0, skip = 0; window.addEventListener("scroll", function () { scrollT = performance.now(); }, { passive: true });
    var loop = function (now) {
      if (now - scrollT < 160 && (++skip & 1)) { perf.last = 0; requestAnimationFrame(loop); return; }   /* 飛ばしたこまは速さの計測に数えない（数えると遅い端末と誤って解像度を下げ、PC で写真がぼやけた。2026-10-25） */
      if (visible && !document.hidden) {
        if (!pin && photos.length > 1 && nxt < 0 && now >= next) { var j = pickNext(); if (j >= 0) { nxt = j; swapAt = now; } next = now + hold + XF; }
        if (draw(now)) {
          if (perf.last) { var dt = now - perf.last; if (dt < 200) { perf.sum += dt; perf.n++; } }
          perf.last = now;
          if (perf.n >= 45) { if (perf.sum / perf.n > 26 && scale > 1.01) { scale = Math.max(1, scale * 0.8); resize(); } perf.n = 0; perf.sum = 0; }
        }
      } else perf.last = 0;
      requestAnimationFrame(loop);
    };
    if (reduced) { var once = function () { if (!draw(performance.now())) setTimeout(once, 200); }; once(); return; }
    requestAnimationFrame(loop);
  });
})();
