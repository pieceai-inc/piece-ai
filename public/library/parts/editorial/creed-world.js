/* creed-world — 名前の由来の「暗い水面の世界」（creed-editorial の nameWorld: water。デザイン案だけ）。
   依頼側 2026-10-24「暗い水面の世界で文字が光りながら入る。visual assets の写真が全面に広がり、activetheory.net/work のファーストビューのような世界観になる」「カチッとここのセクションで止まって、上記の世界観になる」。
   →「安っぽい。参考くらいリアルに」→「このくらいリアルな水面に。あと逆光も。参考 weareuprising.com/oropress」: 1 枚の canvas に描く。
   逆光で光る印（仮。正三角形の輪郭、芯は白く飛ぶ）と、その前に重なる石膏の胸像が水面の境目に立ち、水面には印の光が上下反転して映り、さざ波で細い横の切れ端に砕ける（白く強く、縁に赤と青のずれ）。
   光の粒は 1〜2px の細かな点（3 層、青みの白・淡いシアン、瞬く）。層ごとに漂う速さとカーソルでのずれが違う（視差）。フィルムの粒。
   PC は扉を右寄せにして文字を左に、SP は扉を上に寄せて文字を下に置く（文字の後ろは柔らかく落とす）。写真（nameWorldImage）を入れると扉の中に映る。
   面が画面に 55% 入ったら、世界が 1.6s で明るくなり（暗がりから現れる）、文字は CSS（.is-lit）で光りながら入る。画面外・タブ非表示では止める。動きを減らす設定は 1 枚だけ描く */
(function () {
  var cvs = Array.prototype.slice.call(document.querySelectorAll("canvas.creed__world"));
  if (!cvs.length) return;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var VS = "attribute vec2 p; varying vec2 vUv; void main(){ vUv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }";
  var FS = [
    "precision highp float;",
    "varying vec2 vUv;",
    "uniform vec2 uRes, uSize, uPtr; uniform float uT, uHas, uLit, uHasB, uPx; uniform sampler2D uImg, uBust; uniform vec3 uDrops[16];",
    "float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }",
    "float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }",
    "float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }",
    /* 配置: PC（横長）は印を中央やや右（文字は左）、SP（縦長）は中央の上寄り（文字は下）。印の高さは画面の 18%（SP 12%）（2026-10-24「もっと小ぶりでいい」） */
    "float WIDE, LX, HZ, LH, BOT;",
    "void layout(){ float asp = uRes.x / uRes.y; WIDE = step(1.2, asp); LX = mix(0.5, 0.66, WIDE);   /* PC の印の位置 0.6 → 0.66（2026-10-26「三角のビジュアルを少し右に寄せたい」） */ HZ = mix(0.36, 0.64, WIDE); LH = mix(0.14, 0.24, WIDE);   /* 三角の窓を大きく（2026-10-24「三角の窓をもう少し大きく」0.18 → 0.24、SP 0.105 → 0.14） */ BOT = HZ - mix(0.02, 0.03, WIDE); }   /* 印は水面から少し上に浮かべる（2026-10-24「三角、水面にぴったりくっつけず、上に上げる」） */",
    /* 印（仮）: 2026-10-24 の流れ（「AI」の帯 → サンプルの上を切った Λ と I）を経て、「文字ではなく三角に」「正三角形の比率に」で正三角形の輪郭に（logo）。距離は高さ 13x 単位 → 高さ 1 に直して返す */
    "float quad(vec2 p, vec2 a, vec2 b, vec2 c, vec2 d){ vec2 e0 = b - a, e1 = c - b, e2 = d - c, e3 = a - d;",
    "  return max(max(dot(p - a, normalize(vec2(e0.y, -e0.x))), dot(p - b, normalize(vec2(e1.y, -e1.x)))), max(dot(p - c, normalize(vec2(e2.y, -e2.x))), dot(p - d, normalize(vec2(e3.y, -e3.x))))); }",
    "float logo(vec2 q){ vec2 P = q * 13.0;",
    /* 2026-10-24「石膏の後ろの AI の文字、文字ではなく三角にする」: 正三角形の輪郭（高さ 13x、底辺 15x、線の太さ 1.6x）。凸の三角形の外側への距離 outer、内側へ 1.6x までを残す */
    "  float outer = max(-P.y, max(dot(P - vec2(7.5055, 0.0), vec2(0.8660, 0.5)), dot(P - vec2(-7.5055, 0.0), vec2(-0.8660, 0.5))));",
    "  return max(outer, -outer - 1.0) / 13.0; }",   /* 線の太さ 1.6x → 1.0x（2026-10-24「三角も少し線を細く。大きさは前に戻す」） */
    /* 逆光の印: 芯は白く飛ぶ。左に 0.5x の厚み（側面）をうっすら見せて立体に（参考の印の面取り）。まわりに 3 段のにじみ。戻り値 x ＝ 芯（側面は 0.3）、y ＝ にじみ */
    "vec2 mark(vec2 p){ float asp = uRes.x / uRes.y; vec2 q = vec2((p.x - LX) * asp, BOT - p.y) / LH;",
    "  float rd = max(logo(q), 0.0) * LH; float inside = 1.0 - smoothstep(0.0, 0.0026, rd);",   /* 縁はレンズの柔らかさほどに（2026-10-25「写真のようにリアルに」0.002 → 0.0026） */
    "  float side = 0.0;",   /* 側面（ずらした 2 枚目）はやめた（2026-10-24「2 枚ずらして重ねなくていい。シャドウ不要」） */
    "  float haze = 0.94 + 0.12 * fbm(vec2(p.x * 12.0, p.y * 6.0 - uT * 0.05));",
    "  return vec2(inside * haze + side * 0.3, exp(-rd * 40.0) * 0.4 + exp(-rd * 160.0) * 0.5); }",   /* にじみは印のすぐまわりだけ（レンズのにじみ）。広い光は煙と霧が受ける（main） */
    "float markRd(vec2 p){ float asp = uRes.x / uRes.y; return max(logo(vec2((p.x - LX) * asp, BOT - p.y) / LH), 0.0) * LH; }",
    /* 煙（ゆっくり漂う大きな塊と、その中の細かな筋）。光の当たる所だけ見える */
    "float smoke(vec2 uv){ float asp = uRes.x / uRes.y; vec2 p = vec2(uv.x * asp, uv.y);",
    "  float a = fbm(p * vec2(1.3, 1.8) + vec2(uT * 0.02, -uT * 0.008)); float b = fbm(p * vec2(3.0, 4.2) + vec2(-uT * 0.035, uT * 0.012) + a * 1.6);",
    "  return smoothstep(0.32, 0.9, a * 0.55 + b * 0.6); }",
    /* 光（2026-10-24「光り方が嘘っぽい。参考サイトのように実写のように」）: 芯は白く飛ばし、まわりは青みのにじみ（写真の露出オーバーの光） */
    "vec3 lightOf(vec2 m){ return vec3(1.0, 1.0, 1.0) * m.x * 1.6 + vec3(0.45, 0.82, 0.95) * m.y * 0.9; }",
    /* 光の粒（2026-10-24「円の粒もチープなので、参考 weareuprising のように綺麗な光の細かい粒子に」）: 1〜2px の点。奥の層は細かく多く、手前の層は少しだけ大きく少なく。
       色は青みの白・淡いシアン。それぞれゆっくり漂い、瞬く。印のにじみの中ほど明るい。ぼけた玉・影の点はやめた */
    "vec3 specks(vec2 p, float mul){ vec3 acc = vec3(0.0); float px = uRes.y / 900.0; vec2 fp = p * uRes;",
    "  for (int L = 0; L < 3; L++) { float fl = float(L), k = fl / 2.0;",
    "    float cs = mix(22.0, 64.0, k) * px; vec2 drift = vec2(uT * mix(2.0, 6.0, k) + sin(uT * 0.06 + fl) * 6.0, -uT * mix(3.0, 10.0, k)) * px + uPtr * mix(6.0, 30.0, k) * px;",
    "    vec2 cell = floor((fp + drift) / cs); float h = hash(cell + fl * 41.3); if (h > mix(0.42, 0.22, k)) continue;",
    "    vec2 ctr = (cell + 0.2 + 0.6 * vec2(hash(cell + 3.1 + fl), hash(cell + 7.7 + fl))) * cs - drift;",
    "    float sz = mix(0.7, 1.35, k) * px * (0.7 + 0.6 * hash(cell + 2.2)); float dd = length(fp - ctr);",
    "    float core = exp(-dd * dd / (sz * sz)), halo = exp(-dd * dd / (sz * sz * 9.0)) * 0.18;",
    "    float tw = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uT * (0.7 + 2.2 * hash(cell + 1.3)) + h * 50.0), 3.0);",
    "    float near = mark(ctr / uRes).y; vec3 col = hash(cell + 9.1) < 0.65 ? vec3(0.8, 0.94, 1.0) : vec3(0.45, 0.88, 1.0);",
    "    acc += col * (core + halo) * tw * (0.45 + 1.2 * near) * mix(0.9, 0.7, k); }",
    "  return acc * mul; }",
    /* 水面のうねり（遠近の面の座標 w）: 横に長い正弦の重ねを、ゆっくり動く低い周波数のゆがみで有機的に。傾きで映り込みを曲げる */
    "float swell(vec2 w){ vec2 q = w + 0.6 * vec2(noise(w * 0.3 + vec2(uT * 0.04, 0.0)), noise(w * 0.3 + vec2(7.0, -uT * 0.03)));",
    "  return sin(q.y * 1.6 + q.x * 0.22 + uT * 1.0) * 0.5 + sin(q.y * 2.7 - q.x * 0.5 + uT * 1.45 + 1.3) * 0.3 + sin(q.y * 4.3 + q.x * 0.8 + uT * 1.9 + 2.1) * 0.16 + sin(q.y * 6.9 - q.x * 1.3 + uT * 2.5 + 4.0) * 0.08 + (noise(q * vec2(0.9, 2.4) + vec2(0.0, uT * 0.5)) - 0.5) * 0.3; }",
    /* 霧と冷気（2026-10-24「冷気や水面、参考のようにもっとリアルに」→ 2026-10-25「霧、冷気も足して、リアルな世界観に」）: 3 つの層。
       ① 水平線を包む遠くの霧の帯（奥ほど濃く、境目を消す）② 水面を這う冷気（横に流れる薄い筋が 2 層、違う速さ。水面の上下に低く）③ 空中の大きな霧の塊（ゆっくり形を変える）。
       明るさは呼ぶ側で、印の光に近い所だけ青白く照らす（暗い所の霧は星と水面をわずかに隠すだけ） */
    "float coldAir(vec2 uv){ float asp = uRes.x / uRes.y; vec2 p = vec2(uv.x * asp, uv.y); float y = uv.y - HZ;",
    "  float a = fbm(vec2(p.x * 1.3 - uT * 0.05, y * 10.0 + 3.0)), b = fbm(vec2(p.x * 2.8 + uT * 0.085, y * 18.0 + 7.0) + a);",
    "  float far = exp(-y * y / 0.0035) * (0.45 + 0.55 * a);",
    "  float creep = smoothstep(0.38, 0.84, a * 0.6 + b * 0.55) * smoothstep(-0.14, -0.01, y) * (1.0 - smoothstep(0.0, 0.3, y));",
    "  float hi = fbm(p * vec2(1.1, 1.9) + vec2(uT * 0.025, -uT * 0.012)); float bank = smoothstep(0.46, 0.92, hi) * smoothstep(0.02, 0.4, -y) * 0.65;",
    "  return far + creep + bank; }",
    /* 星空（2026-10-25「もっと星空とか水面とかはリアルに」）: 長く露光した夜空の写真の星。CSS の px で 3 層（暗く細かい星がいちばん多く、明るい星は少ない。明るさは累乗で偏らせる）。
       青白〜わずかに暖かい白。明るい星だけ小さなにじみ。瞬きはごくわずか（明るい星ほど） */
    "vec3 stars(vec2 p){ vec2 fp = p * uRes / uPx; vec3 acc = vec3(0.0);",
    "  for (int L = 0; L < 3; L++) { float fl = float(L); float cs = fl < 0.5 ? 6.0 : (fl < 1.5 ? 17.0 : 53.0);",
    "    vec2 cell = floor(fp / cs); float h = hash(cell + fl * 17.3); if (h > mix(0.45, 0.32, fl * 0.5)) continue;",
    "    vec2 ctr = (cell + 0.25 + 0.5 * vec2(hash(cell + 1.7 + fl), hash(cell + 5.3 + fl))) * cs;",
    "    float dd = length(fp - ctr) * uPx, mg = hash(cell + 8.1 + fl), sg = 0.5 + 0.22 * fl;",
    "    float b = fl < 0.5 ? 0.1 + 0.22 * mg : (fl < 1.5 ? 0.25 + 0.9 * mg * mg : 0.6 + 2.4 * mg * mg * mg);",
    "    float tw = 1.0 + (0.1 + 0.15 * fl) * sin(uT * (2.0 + 6.0 * hash(cell + 2.9)) + h * 40.0);",
    "    vec3 col = mix(vec3(0.72, 0.86, 1.0), vec3(1.0, 0.94, 0.84), hash(cell + 4.4) * hash(cell + 6.6));",
    "    acc += col * b * tw * (exp(-dd * dd / (2.0 * sg * sg)) + (fl > 1.5 ? 0.06 * exp(-dd / (2.5 * uPx)) : 0.0)); }",
    "  return acc; }",
    /* 水面の傾き（同日「水面をもっとリアルに」）: 遠近のある水面（カメラの高さ 1、焦点 1.2）に、向きと波長の違う 12 の波を重ねる（深い水の分散: 長い波ほど速い）。
       画面で 2〜3px より細かくなる波は消す → 遠く（水平線の近く）は長いうねりだけで鏡のようになめらか、手前ほど細かいさざ波。波は奥行きでつぶれて横に長い筋になる */
    "vec2 waveSlope(vec2 P, float Z){ vec2 s = vec2(0.0); float pz = Z / (1.2 * uRes.y);",
    "  for (int i = 0; i < 12; i++) { float fi = float(i); float k = 6.2832 / (0.05 * pow(1.42, fi));",
    "    float th = (hash(vec2(fi, 3.1)) - 0.5) * 2.4; vec2 dir = vec2(sin(th), cos(th));",
    "    float vis = 1.0 - smoothstep(0.35, 1.0, k * max(abs(dir.x), abs(dir.y) * Z) * pz);",
    "    s += dir * cos(dot(dir, P) * k - sqrt(9.8 * k) * 0.45 * uT + hash(vec2(fi, 9.7)) * 6.2832) * vis; }",
    "  return s; }",
    /* 水面が映す空（環境）: 水平線のすぐ上の霞（印の下ほど明るく、外へ行くほど暗い）と、印の広い光。波が傾くたびにこの明るさの帯が映って、さざ波の模様になる */
    "float envL(vec2 p){ float asp = uRes.x / uRes.y; float up = max(HZ - p.y, 0.0);",
    "  float haze = exp(-up / 0.13) * (0.25 + 0.75 * exp(-pow((p.x - LX) * asp / 0.55, 2.0)));",
    "  return haze * 0.075 + exp(-markRd(p) * 2.4) * 0.3; }",
    "float haze0(vec2 p){ float asp = uRes.x / uRes.y; return exp(-max(HZ - p.y, 0.0) / 0.13) * (0.25 + 0.75 * exp(-pow((p.x - LX) * asp / 0.55, 2.0))) * 0.075; }",   /* 水平線の上の霞だけ（空と映り込みで同じ明るさに） */   /* 霞は広く淡く（細く明るいと印の下に線が見えた。2026-10-24「A の下の線はいらない」） */
    "void main(){",
    "  layout();",
    "  vec2 uv = vUv; float asp = uRes.x / uRes.y; vec3 c;",
    /* ホバーの波紋（2026-10-24「水面以外を触っても水面のようなエフェクトが入る。参考サイトを忠実に再現」）: カーソルが動いた跡に落とした点（x, y, 時刻）から輪が広がり 2.4s で静まる。
       画面全体（空・印・胸像・水面）を曲げる。水面では遠近でつぶれた輪に */
    "  float rh = 0.0; { vec2 o = vec2(0.0); float sq = vUv.y > HZ ? 2.6 : 1.0;",
    "    for (int i = 0; i < 16; i++) { vec3 dp = uDrops[i]; float age = uT - dp.z; if (age < 0.0 || age > 2.4) continue;",
    "      vec2 v = (vUv - dp.xy) * vec2(asp, sq); float r = length(v), front = age * 0.17;",
    "      float ring = exp(-pow((r - front) * 14.0, 2.0)) * exp(-age * 1.4) * smoothstep(0.0, 0.1, age); float wv = sin((r - front) * 70.0) * ring;",
    "      o += (r > 0.0001 ? v / r : vec2(0.0)) * wv; rh += max(wv, 0.0) * ring; }",
    "    uv += o * vec2(0.004 / asp, 0.004 * (sq > 1.5 ? 2.6 : 1.0)); }",   /* 同日「ホバーしたときの水面の動きが激しすぎるので参考くらいに」: 曲げを 1/3 に */
    "  vec3 bg = vec3(0.004, 0.014, 0.02);",
    "  if (uv.y < HZ) {",
    "    vec2 m = mark(uv);",
    /* 背景の光（2026-10-24「背景の光が嘘っぽい。チープ。参考くらいリアルに」）: 放射状の光芒と全体の青みはやめた。地はほぼ黒、
       印の広い光は空気中の煙が受けた所だけ見える（光源から遠いほど弱く、煙の薄い所は暗いまま） */
    "    float br = exp(-markRd(uv) * 5.0), sk = smoke(uv);",
    "    c = bg + vec3(0.42, 0.7, 0.8) * br * (0.03 + 0.28 * sk) + lightOf(m);",
    /* 星: 水平線に近いほど大気で暗く、印の光のにじみと煙の中では見えにくい */
    /* 星はやめた（2026-10-26「ここも星（点）をなくす」。空の星と水面の映り込み。光の粒（specks）はそのまま） */
    "    c += vec3(0.3, 0.62, 0.78) * (exp(-markRd(uv) * 14.0) * 0.2 + exp(-markRd(uv) * 4.0) * 0.07);",   /* 広めの柔らかいにじみ（レンズと空気の散乱）。同日「冷気の粒子の荒さ・ノイズ感も忠実に」で空気の青い霞を少し広く明るく */
    /* 漂う光の粒（specks）もやめた（2026-10-26「星空（点）がまだ消えていない」: 粒は画面全体に散っていて星に見えた） */
    /* 胸像（印の前）: 胸像だけを描いた画像を、波紋で曲げた位置で重ねる（波紋が胸像にも入る） */
    "    if (uHasB > 0.5) { vec4 bt = texture2D(uBust, vec2(uv.x, 1.0 - uv.y)); c = mix(c, bt.rgb / max(bt.a, 0.001), bt.a); }",
    /* 光のにじみを胸像の上にも重ねる（強い逆光が縁を食う。切り抜きを貼ったように見えない） */
    "    { float mr = markRd(uv); c += vec3(0.55, 0.88, 1.0) * (exp(-mr * 55.0) * 0.45 + exp(-mr * 16.0) * 0.14); }",
    "    c += vec3(0.42, 0.58, 0.8) * (envL(uv) - exp(-markRd(uv) * 2.4) * 0.3);",   /* 水平線の上の霞（水面が映すものと同じ明るさ） */
    "    float fg = coldAir(uv), fl = exp(-markRd(uv) * 3.2); c = mix(c, vec3(0.055, 0.095, 0.115) + vec3(0.42, 0.68, 0.8) * (fl + 0.3 * exp(-markRd(uv) * 1.5)), min(fg, 1.0) * 0.7);",   /* 霧は光に近い所だけ明るい青白、離れると暗い霞 */
    "  } else {",
    /* 水面（2026-10-24「水面のリアリティのある質感や、チラチラ光が反射する感じも忠実に再現。参考 weareuprising.com/maria-callas」）:
       深い青緑の暗い水面に、三角の光と胸像がくっきりと上下反転して映り、その縁が丸い波の塊で砕ける（白く飛んだ光の中に暗い穴、暗い水に光の欠片）。
       波は縦横の同じ細かさの揺らぎ（遠近で水平線に近いほど詰まり、手前ほど大きい）で、横の筋にしない。暗い水面ではときどき光がちらちら瞬く。映り込みは手前でもぼかさない */
    /* 2026-10-25「もっと星空とか水面とかはリアルに」: 雑音のゆがみ（どの深さでも同じ大きさのぎざぎざ）をやめ、波の傾きで映す。
       反射した視線は傾きの 2 倍ぶれる → 映り込みのずれは水平線の近くでも手前でも同じ角度。遠くは細かい波が見えないので鏡のよう、手前ほど細かく砕ける。
       凪いだ所と波立つ所（風の当たり方）がゆっくり移る */
    "    float d = uv.y - HZ; float Z = 1.2 / (d + 0.004); vec2 P = vec2((uv.x - LX) * asp * Z / 1.2, Z);",
    "    float gm = 0.35 + 0.9 * smoothstep(0.25, 0.75, noise(vec2(uv.x * asp * 1.4 + uT * 0.03, log(Z) * 1.6 - uT * 0.04)));",
    "    vec2 sl = waveSlope(P, Z) * 0.0028 * gm; vec2 n = sl / 0.012;",
    "    vec2 rp = vec2(uv.x + sl.x * 2.4 / asp, HZ - d * 0.96 - sl.y * 2.4);",
    /* ホバーの波紋（同日「ホバーすると水面の表現が入るのも再現する」参考 oropress）: カーソルが水面を動いた跡に落とした点（x, y, 時刻）から、
       遠近でつぶれた輪が広がり 2.4s で静まる。輪の通る所で映り込み（三角と胸像）が曲がる */
    /* 映り込み: 印の芯をくっきり（縁はほとんどぼかさない）。わずかな色ずれは縁だけ */
    "    float rd = markRd(rp); float sh = 0.0024 + d * 0.008;",   /* 映り込みの縁は、手前ほどわずかに柔らかく（写真のシャッターの間に波が動くぶん。2026-10-25） */
    "    vec3 core = vec3(1.0 - smoothstep(0.0, sh, rd));",   /* 赤と青の色ずれはやめた（安っぽく見えた） */
    "    float glow = exp(-rd * 6.0) * 0.55 + exp(-rd * 22.0) * 0.5;",
    "    vec3 refl = vec3(0.0, 0.03, 0.045) + vec3(0.1, 0.32, 0.42) * glow * 0.6 + vec3(0.25, 0.45, 0.6) * envL(rp) * 0.6 + vec3(0.88, 0.97, 1.0) * core * 1.15;",
    /* 胸像の映り込み（同日「石膏も水面に反射する」）: 胸像だけを描いた画像（半分の解像度）を、同じ波で曲げた位置で読む（暗い影が三角の光を隠し、縁の光が砕ける） */
    "    if (uHasB > 0.5) { vec4 bt = texture2D(uBust, vec2(rp.x, 1.0 - rp.y)); refl = mix(refl, bt.rgb / max(bt.a, 0.001) * 0.85, bt.a * 0.92); }",
    "    refl += vec3(0.42, 0.7, 0.8) * exp(-markRd(rp) * 5.0) * (0.03 + 0.28 * smoke(rp)) * 0.85;",   /* 光を受けた空気（煙）も映る（水平線の上下で明るさが揃い、境目の線が出ない） */
    /* 光の柱: 細かな波の面が光を拾い、映り込みの上下にちらちら砕けた光が伸びる（傾きを強めた所で印を読む） */
    "    { vec2 rq = vec2(uv.x + sl.x * 5.0 / asp, HZ - d * 0.96 - sl.y * 8.0); refl += vec3(0.7, 0.92, 1.0) * exp(-markRd(rq) * 120.0) * 0.32 * smoothstep(0.015, 0.08, d); }",
    /* 写真の水面: 水平線の近く（浅い角度）はほぼ鏡、手前（見下ろす角度）ほど映り込みが弱い（フレネル） */
    "    float ca = (d + 0.004) / 1.2, fres = 0.4 + 0.6 * min((0.02 + 0.98 * pow(1.0 - ca, 5.0)) / 0.92, 1.0);",
    "    c = refl * fres;",
    "    c *= mix(1.0, 1.0 - smoothstep(0.08, 0.15, d) * 0.85, 1.0 - WIDE);",   /* SP（縦長）は文字が水面の下の方に載るので、映り込みを文字の手前で消す */
    /* 暗い水面の質感: 波の傾きで、まわりの青い光がわずかに明暗する（横に長い波の模様） */
    "    { float envN = exp(-markRd(vec2(uv.x, HZ - d * 0.5)) * 2.2); float tilt = smoothstep(-0.6, 1.4, n.y * 0.9 + n.x * 0.35);",
    "      c += vec3(0.02, 0.2, 0.28) * 0.6 * tilt * (0.2 + 0.9 * envN) * (1.0 - smoothstep(0.0, 0.6, d)) * (1.0 - core.g); }",
    /* 点の瞬き（丸い点のちらちら）はやめた。光の柱と星の映り込みが波で瞬く（同日「もっとリアルに」） */
    /* 波紋の輪はやめた（2026-10-24「波紋はいらない」） */
    /* 水平線に境目を出さない: 水面の上の端は、すぐ上の空と同じ色からなめらかに水面の明るさへ（2026-10-24「A の下の線はいらない」） */
    /* 2026-10-25: 空の色へ寄せる処理はやめた（霧と煙の明るさが無く、水平線に暗い線が出た）。映り込みが空の霞・煙・霧を同じ明るさで映すので境目は出ない */
    "    c += vec3(0.42, 0.58, 0.8) * haze0(rp) * 0.9;",
    "    float fgw = coldAir(uv), mrw = markRd(vec2(uv.x, HZ - d * 0.4)), flw = (exp(-mrw * 3.2) + 0.3 * exp(-mrw * 1.5)) * (0.6 + 0.4 * glow) * (1.0 - 0.25 * smoothstep(0.0, 0.2, d));",
    "    c = mix(c, vec3(0.055, 0.095, 0.115) + vec3(0.42, 0.68, 0.8) * flw, min(fgw, 1.0) * mix(0.7, 0.6, smoothstep(0.0, 0.06, d)));",   /* 水平線のすぐ下は空の霧と同じ色・濃さ（境目の線を出さない） */   /* 水面を這う冷気: 光の下ほど明るい */
    "  }",
    /* 文字の後ろ: PC は左、SP は下の中央を柔らかく落とす */
    "  vec2 tc = mix(vec2(0.5, 0.74), vec2(0.27, 0.5), WIDE), tr = mix(vec2(0.62, 0.2), vec2(0.24, 0.2), WIDE);",
    "  c *= 1.0 - mix(0.78, 0.6, WIDE) * exp(-pow((uv.x - tc.x) / tr.x, 2.0) - pow((uv.y - tc.y) / tr.y, 2.0));",
    "  c *= mix(0.12, 1.0, uLit);",
    "  vec2 v = (uv - vec2(LX, HZ - LH * 0.5)) * vec2(0.8, 1.0); c *= 1.0 - dot(v, v) * 0.9;",
    "  c = c / (1.0 + c * 0.25);",
    /* 色: 参考のように全体を青緑の単色に寄せる（暗部は黒に近い青緑、中間はシアン、明部はシアンがかった白） */
    "  { float l = clamp(dot(c, vec3(0.25, 0.6, 0.15)), 0.0, 1.2); vec3 g1 = vec3(0.008, 0.028, 0.04), g2 = vec3(0.06, 0.34, 0.48), g3 = vec3(0.9, 0.99, 1.0);",
    "    vec3 gr = l < 0.45 ? mix(g1, g2, l / 0.45) : mix(g2, g3, min((l - 0.45) / 0.55, 1.0)); c = mix(c, gr, 0.78); }",
    /* ざらつき（同日「ノイズも入れてザラザラさせる」参考 weareuprising）: 1 こまごとに変わる粗い粒。中間の明るさでいちばん強く、色ごとにわずかに違う */
    /* 2026-10-25「もう少しノイズを入れて、写真のようにリアルに」: 高感度で撮った夜の写真の粒に。粒の大きさは canvas の画素ではなく CSS の 1px 前後
       （Retina では 0.5px の細かすぎる砂になり、CG に見えた）。ほぼ正規分布の細かな粒に、1.7px ほどのなめらかな塊を重ねる（四角い 2px の粒はやめた）。
       写真は暗い所ほどざらつくので、暗部の粒を約 1.4 倍に（中間は約 1.2 倍）。暗部にだけごく淡い色の粒。黒は少し浮かせる（上の g1） */
    "  { vec2 fc = gl_FragCoord.xy / uPx; float fr = floor(uT * 24.0); vec2 o1 = vec2(hash(vec2(fr, 1.3)), hash(vec2(fr, 7.9))) * 517.0; vec2 cp = floor(fc + o1);",
    "    float gn = (hash(cp) + hash(cp + 31.7) + hash(cp + 57.1) - 1.5) * 0.75 + (noise(fc / 1.7 + o1 * 1.3) * 2.0 - 1.0) * 0.6;",
    "    float l = dot(c, vec3(0.3, 0.55, 0.15)); float clip = smoothstep(0.8, 1.05, l); float amt = 0.036 * (0.9 + 2.8 * l * (1.0 - min(l, 1.0))) * (1.0 - 0.75 * clip);",   /* 同日「ノイズいい感じだが強すぎるので気持ち弱める」「もう気持ち抑える」×2 0.064 → 0.036（約 4 割） */
    "    c += gn * vec3(0.82, 0.96, 1.0) * amt + (vec3(hash(cp + 13.1), hash(cp + 29.7), hash(cp + 3.3)) - 0.5) * 0.017 * (1.0 - smoothstep(0.0, 0.4, l));",
    "    c *= 1.0 + gn * 0.056 * smoothstep(0.45, 0.8, l) * (1.0 - clip); }",   /* 白く飛んだ所（三角の芯）は粒を抑える（写真の飛んだ光は平ら。粒で芯が欠けて安っぽく見えた） */
    "  gl_FragColor = vec4(c, 1.0);",
    "}"
  ].join("\n");

  /* 胸像（2026-10-24「AI の上に人の石膏のような謎のモチーフを載せる。同じくらいリアルに。カーソルに合わせてアングルも変わる」参考 weareuprising の胸像）:
     CC0 の 3D スキャン（Poly Haven「Marble Bust 01」Rico Cilliers）を石膏の質感で。後ろ下の印から逆光を受け、縁は青白く光り、正面は暗い青緑。凹凸は法線の画像、粗い粒は場面と同じ */
  var BVS = [
    "attribute vec3 aP, aN; attribute vec2 aUV;",
    "uniform mat3 uR; uniform vec3 uPiv; uniform vec2 uO; uniform float uS, uAsp;",
    "varying vec3 vN, vP; varying vec2 vUV; varying float vY;",
    "void main(){ vec3 p = uR * (aP - uPiv); vN = uR * aN; vP = p; vUV = aUV; vY = aP.y;",
    "  float w = 1.0 - p.z * uS * 1.1;",
    "  gl_Position = vec4((uO.x + p.x * uS * 2.0 / uAsp) * w, (uO.y + p.y * uS * 2.0) * w, -p.z * uS * 0.5 * w, w); }"
  ].join("\n");
  var BFS = [
    "#extension GL_OES_standard_derivatives : enable",
    "precision highp float;",
    "varying vec3 vN, vP; varying vec2 vUV; varying float vY;",
    "uniform sampler2D uNor; uniform float uT, uLit, uCut; uniform vec2 uRes;",
    "float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }",
    /* 法線の画像で凹凸を足す（接線は画面上の微分から） */
    "vec3 perturb(vec3 N){ vec3 dp1 = dFdx(vP), dp2 = dFdy(vP); vec2 du1 = dFdx(vUV), du2 = dFdy(vUV);",
    "  vec3 dp2p = cross(dp2, N), dp1p = cross(N, dp1); vec3 T = dp2p * du1.x + dp1p * du2.x, B = dp2p * du1.y + dp1p * du2.y;",
    "  float inv = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-12); vec3 m = texture2D(uNor, vUV).xyz * 2.0 - 1.0;",
    "  return normalize(T * inv * m.x + B * inv * m.y + N * m.z); }",
    "float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }",
    /* 石膏（2026-10-24「石膏をもっとリアルに」）: 白い石膏の地（ごく細かな粉っぽいむら）に、左前の柔らかな主光（影へ回り込む）・空と地の反射・後ろ下の印の逆光（縁が青白く光る）。
       凹凸の細部の溝は暗く（法線の画像と形の法線の差）。艶はほとんど無い */
    "void main(){",
    "  if (vY < uCut) discard;",   /* 台座（丸い台と柱）は切る（参考は胸像だけ） */
    "  vec3 Ng = normalize(vN); if (!gl_FrontFacing) Ng = -Ng; vec3 N = normalize(mix(Ng, perturb(Ng), 0.25)); vec3 V = vec3(0.0, 0.0, 1.0); float ndv = clamp(dot(N, V), 0.0, 1.0);",
    "  vec3 alb = vec3(0.86, 0.88, 0.9) * (0.9 + 0.1 * vnoise(vUV * 900.0)) * (0.95 + 0.05 * vnoise(vUV * 160.0));",
    /* 同日「石膏が具体的すぎるので、もう少しシンボリックな造形に。気持ち調整。やりすぎ注意」: 細部の凹凸を 1/4 に、光は柔らかく回り込ませて目鼻の陰影を弱め、薄い光の霞をかける（形・輪郭はそのまま） */
    "  vec3 Lk = normalize(vec3(-0.55, 0.35, 0.78)); float key = clamp((dot(N, Lk) + 0.6) / 1.6, 0.0, 1.0); key = key * key;",
    "  float hemi = 0.5 + 0.5 * N.y;",
    "  vec3 Lb = normalize(vec3(0.0, -0.75, -0.55));",
    "  float rim = pow(1.0 - ndv, 2.6) * (0.3 + 0.9 * clamp(dot(N, -Lb) * 0.5 + 0.5, 0.0, 1.0));",
    "  float bounce = clamp(-N.y * 0.7 + 0.3, 0.0, 1.0);",   /* 下の印からの照り返し */
    "  float cav = smoothstep(0.7, 0.98, dot(N, Ng));",   /* 細部の溝 */
    /* 逆光で見えにくく（2026-10-24「逆光で見えないように。参考に近づける」）: 正面の光はごく弱く、全体は暗い青緑、縁だけ後ろの光で青白く光り、手前に光の霞がかかる */
    /* 同日「石膏をもう少し逆光で暗く、リアルに」: 正面の光は 1/3 に、空気の明るさと霞も下げ、縁の逆光だけを主にする */
    "  vec3 light = vec3(0.45, 0.65, 0.75) * key * 0.045 + mix(vec3(0.025, 0.06, 0.08), vec3(0.04, 0.09, 0.12), hemi) + vec3(0.2, 0.5, 0.62) * bounce * 0.12;",
    "  vec3 c = alb * light * mix(0.88, 1.0, cav) + vec3(0.55, 0.88, 1.0) * rim * 2.2;",
    "  c = mix(c, vec3(0.2, 0.4, 0.52), 0.14);",
    "  c = c / (1.0 + c * 0.3);",   /* 胸像だけの粒はやめた（画面全体の写真の粒が胸像にも乗る。2026-10-25） */
    "  gl_FragColor = vec4(c, uLit); }"
  ].join("\n");

  cvs.forEach(function (cv) {
    var block = cv.closest(".creed__name--world"); if (!block) return;
    var cfg = {}; try { cfg = JSON.parse(cv.getAttribute("data-world") || "{}"); } catch (e) {}
    var gl = cv.getContext("webgl", { antialias: false, alpha: false });
    /* 見出しを 1 文字ずつの span に分ける（文字の出方。2026-10-24「文字の登場の仕方もインタラクションを入れる。上品に」） */
    var head = block.querySelector(".creed__name-p");
    if (head && !reduced && !/cds-static/.test(location.search)) {
      var ci = 0, walk = function (node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (n) {
          if (n.nodeType === 3) { var f = document.createDocumentFragment(); Array.prototype.forEach.call(n.textContent, function (ch) { var sp = document.createElement("span"); sp.className = "creed__ch"; sp.style.setProperty("--ci", ci++); sp.textContent = ch; f.appendChild(sp); }); n.parentNode.replaceChild(f, n); }
          else if (n.nodeType === 1) walk(n);
        });
      };
      walk(head); head.classList.add("is-split");
    }
    var lit = function () { block.classList.add("is-lit"); };
    if (!gl) { lit(); return; }
    var sh = function (t, src) { var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error("[creed-world]", gl.getShaderInfoLog(s)); return null; } return s; };
    var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS); if (!vs || !fs) { lit(); return; }
    var pg = gl.createProgram(); gl.attachShader(pg, vs); gl.attachShader(pg, fs); gl.linkProgram(pg); gl.useProgram(pg);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pg, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ["uRes", "uSize", "uPtr", "uT", "uHas", "uLit", "uImg", "uHasB", "uBust", "uDrops", "uPx"].forEach(function (n) { U[n] = gl.getUniformLocation(pg, n); });
    gl.uniform1f(U.uHas, 0); gl.uniform1i(U.uImg, 0);
    if (cfg.image) {
      var img = new Image(); img.decoding = "async";
      img.onload = function () { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); ["TEXTURE_MIN_FILTER", "TEXTURE_MAG_FILTER"].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, gl[k], gl.LINEAR); }); ["TEXTURE_WRAP_S", "TEXTURE_WRAP_T"].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, gl[k], gl.CLAMP_TO_EDGE); }); gl.uniform2f(U.uSize, img.naturalWidth, img.naturalHeight); gl.uniform1f(U.uHas, 1); };
      img.src = cfg.image;
    }
    var scale = Math.min(window.devicePixelRatio || 1, window.matchMedia("(max-width: 767px), (pointer: coarse)").matches ? 1.5 : 2);   /* スマホは 1.5 倍まで（粒は CSS の px 基準なので見え方は同じ。2026-10-25 スクロールのガタガタ対策） */
    var resize = function () { var w = Math.max(1, Math.round(cv.clientWidth * scale)), h = Math.max(1, Math.round(cv.clientHeight * scale)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); } gl.useProgram(pg); gl.uniform2f(U.uRes, w, h); gl.uniform1f(U.uPx, scale); };
    window.addEventListener("resize", resize); resize();
    var t0 = performance.now(), litAt = -1, visible = false, ptr = [0, 0], ptrT = [0, 0], hov = 0, hovT = 0;
    /* カーソルで粒の層がずれる（手前ほど大きく）。なめらかに追う */
    /* ホバーの波紋の点: 水面の上を 12px 以上動いたら 40ms に 1 つまで、新しい 16 個を使う */
    var drops = new Float32Array(48); for (var di = 0; di < 16; di++) drops[di * 3 + 2] = -99;
    var dropI = 0, lastDrop = { x: -99, y: -99, t: 0 }, lastRead = 0;
    window.addEventListener("pointermove", function (e) {
      var r = cv.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height, inside = fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1;
      /* 向きはマウスが面の上にあるときだけ（-1〜1）。指（スマホのスクロール）と面の外では正面のまま。
         2026-10-26「スクロールに反応して逆さまで表示されないように。最初は必ず頭が上に」: 面がまだ画面のずっと下にあるときの指の位置で値が −10 を超え、胸像が仰向け〜逆さまに傾いていた */
      ptrT = inside && e.pointerType !== "touch" ? [(fx - 0.5) * 2, (fy - 0.5) * 2] : [0, 0];
      if (reduced) return;
      var hz = r.width / r.height >= 1.2 ? 0.62 : 0.34, now = performance.now();
      if (!inside) { hovT = 0; return; }
      /* 胸像の上（胸像だけを描いた画像の、その画素が不透明）では波紋を落とさず、胸像が大きく向きを変える（同日「石膏をホバーしたときは水面の動きはなくなり、石膏が動く」） */
      var over = hovT > 0.5;   /* 読まないあいだは前の判定のまま */
      if (rt && bust && e.pointerType !== "touch" && now - lastRead > 120) { lastRead = now; var pxb = new Uint8Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb); gl.readPixels(Math.floor(fx * rt.w), Math.floor((1 - fy) * rt.h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pxb); gl.bindFramebuffer(gl.FRAMEBUFFER, null); over = pxb[3] > 40; }
      hovT = over ? 1 : 0; if (over) return;
      var dx = e.clientX - lastDrop.x, dy = e.clientY - lastDrop.y; if (now - lastDrop.t < 40 || dx * dx + dy * dy < 144) return;
      lastDrop = { x: e.clientX, y: e.clientY, t: now };
      drops[dropI * 3] = fx; drops[dropI * 3 + 1] = fy; drops[dropI * 3 + 2] = (now - t0) / 1000; dropI = (dropI + 1) % 16;
    }, { passive: true });
    cv._world = { drops: drops };   /* 検証用 */
    /* 胸像の読み込み（glTF をそのまま読む。位置・法線・UV・添字、法線の画像） */
    var bust = null, derivs = gl.getExtension("OES_standard_derivatives");
    if (cfg.bust && derivs) (function () {
      var bv = sh(gl.VERTEX_SHADER, BVS), bf = sh(gl.FRAGMENT_SHADER, BFS); if (!bv || !bf) return;
      var bp = gl.createProgram(); gl.attachShader(bp, bv); gl.attachShader(bp, bf); gl.linkProgram(bp);
      var base = cfg.bust.replace(/[^\/]*$/, "");
      fetch(cfg.bust).then(function (r) { return r.json(); }).then(function (g) {
        return fetch(base + g.buffers[0].uri).then(function (r) { return r.arrayBuffer(); }).then(function (bin) {
          var prim = g.meshes[0].primitives[0], acc = function (i, Arr, n) { var a = g.accessors[i], v = g.bufferViews[a.bufferView]; return new Arr(bin, (v.byteOffset || 0) + (a.byteOffset || 0), a.count * n); };
          var mk = function (data, target) { var b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
          var pos = acc(prim.attributes.POSITION, Float32Array, 3), mn = g.accessors[prim.attributes.POSITION].min, mx = g.accessors[prim.attributes.POSITION].max;
          var o = { prog: bp, pos: mk(pos, gl.ARRAY_BUFFER), nor: mk(acc(prim.attributes.NORMAL, Float32Array, 3), gl.ARRAY_BUFFER), uv: mk(acc(prim.attributes.TEXCOORD_0, Float32Array, 2), gl.ARRAY_BUFFER),
            idx: mk(acc(prim.indices, Uint16Array, 1), gl.ELEMENT_ARRAY_BUFFER), count: g.accessors[prim.indices].count,
            cut: 0.135, piv: [(mn[0] + mx[0]) / 2, (0.135 + mx[1]) / 2, (mn[2] + mx[2]) / 2], h: mx[1] - 0.135,   /* 台座（丸い台・柱・上へ開く円柱の受け、断面が円の所）をすべて切る。モデルの高さ 0.135 から上が胸（2026-10-24「円柱の台座も不要」） */
            aP: gl.getAttribLocation(bp, "aP"), aN: gl.getAttribLocation(bp, "aN"), aUV: gl.getAttribLocation(bp, "aUV"), tex: gl.createTexture(), U: {} };
          ["uR", "uPiv", "uO", "uS", "uAsp", "uNor", "uT", "uLit", "uRes", "uCut"].forEach(function (n) { o.U[n] = gl.getUniformLocation(bp, n); });
          gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 255]));
          var im = new Image(); im.onload = function () { gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); };
          im.src = base + g.images[0].uri;
          bust = o;
        });
      }).catch(function (e) { console.error("[creed-world] bust", e); });
    })();
    var rt = null;
    var ensureImage = function () {
      var w = Math.max(1, cv.width), h = Math.max(1, cv.height);   /* 胸像は画面にもこの画像から重ねるので、画面と同じ解像度 */
      if (rt && rt.w === w && rt.h === h) return true;
      if (!rt) rt = { fb: gl.createFramebuffer(), tex: gl.createTexture(), rb: gl.createRenderbuffer() };
      rt.w = w; rt.h = h;
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, rt.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
      gl.bindRenderbuffer(gl.RENDERBUFFER, rt.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rt.rb);
      var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return ok;
    };
    var drawBust = function (now, lv, toImage) {
      if (!bust || lv <= 0) return;
      var asp = cv.width / cv.height, wide = asp >= 1.2, LX = wide ? 0.66 : 0.5, HZ = wide ? 0.64 : 0.36, LH = wide ? 0.24 : 0.14, BOT = HZ - (wide ? 0.03 : 0.02);
      var H = wide ? 0.18 : 0.105, baseY = BOT - H * 0.08, cy = baseY - H * 0.5;   /* 胸像は三角の窓の中ほどに浮かべる（参考: 光の柱の前に胸像が浮かぶ） */   /* 台座を切ったぶん縮め、頭の大きさは前と同じに */   /* 胸像の大きさはそのまま（窓だけ大きく、胸像のまわりに光がこぼれる） */   /* 印に重ねる（2026-10-24「もう少し小ぶりに。AI に重ねる」）: 胸像の高さは印の 1.25 倍、胸の下を印の下の近くに置き、頭は印の上に少し出る。印の光は胸像のまわりからこぼれる */
      var t = reduced ? 0 : (now - t0) / 1000, yaw = -0.45 + (reduced ? 0 : ptr[0] * (0.4 + 0.55 * hov) + Math.sin(t * 0.13) * 0.08), pit = 0.06 + (reduced ? 0 : ptr[1] * (0.12 + 0.18 * hov));   /* 胸像の上にいる間は大きく向きを変える */
      var cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
      var R = [cyw, sp * syw, -cp * syw, 0, cp, sp, syw, -sp * cyw, cp * cyw];   /* 列優先: Rx(pit) * Ry(yaw) */
      gl.useProgram(bust.prog);
      gl.uniformMatrix3fv(bust.U.uR, false, R); gl.uniform3fv(bust.U.uPiv, bust.piv); gl.uniform2f(bust.U.uO, LX * 2 - 1, 1 - cy * 2);
      gl.uniform1f(bust.U.uS, H / bust.h); gl.uniform1f(bust.U.uCut, bust.cut); gl.uniform1f(bust.U.uAsp, asp); gl.uniform1f(bust.U.uT, t); gl.uniform1f(bust.U.uLit, lv); gl.uniform2f(bust.U.uRes, cv.width, cv.height);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, bust.tex); gl.uniform1i(bust.U.uNor, 1); gl.activeTexture(gl.TEXTURE0);
      gl.disableVertexAttribArray(loc);
      gl.bindBuffer(gl.ARRAY_BUFFER, bust.pos); gl.enableVertexAttribArray(bust.aP); gl.vertexAttribPointer(bust.aP, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bust.nor); gl.enableVertexAttribArray(bust.aN); gl.vertexAttribPointer(bust.aN, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bust.uv); gl.enableVertexAttribArray(bust.aUV); gl.vertexAttribPointer(bust.aUV, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bust.idx);
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); if (!toImage) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
      gl.drawElements(gl.TRIANGLES, bust.count, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      gl.disableVertexAttribArray(bust.aP); gl.disableVertexAttribArray(bust.aN); gl.disableVertexAttribArray(bust.aUV);
      gl.useProgram(pg); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    };
    var draw = function (now) {
      gl.useProgram(pg);
      gl.uniform1f(U.uT, reduced ? 6 : (now - t0) / 1000);
      ptr[0] += (ptrT[0] - ptr[0]) * 0.05; ptr[1] += (ptrT[1] - ptr[1]) * 0.05; gl.uniform2f(U.uPtr, reduced ? 0 : ptr[0], reduced ? 0 : ptr[1]);
      hov += (hovT - hov) * 0.05;
      gl.uniform3fv(U.uDrops, drops);
      /* 到着の演出（world-arrival.js が block.__ap に 0 → 1 を入れる）があればそれで明るさを決め、無ければ従来どおり 9 割見えてから 1.6s */
      var ap = typeof block.__ap === "number" ? block.__ap : -1;
      var lv = ap >= 0 ? (reduced ? 1 : ap) : (litAt < 0 ? 0 : reduced ? 1 : Math.min(1, (now - litAt) / 1600));
      if (ap >= 0.98 && litAt < 0) { litAt = now; lit(); }
      var hasB = bust && lv > 0 && ensureImage();
      if (hasB) {   /* 映り込み用に、胸像だけを半分の解像度の画像へ（透明の地） */
        gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb); gl.viewport(0, 0, rt.w, rt.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        drawBust(now, lv, true);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
      }
      gl.useProgram(pg);
      gl.uniform1f(U.uLit, lv); gl.uniform1f(U.uHasB, hasB ? 1 : 0);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, hasB ? rt.tex : null); gl.uniform1i(U.uBust, 2); gl.activeTexture(gl.TEXTURE0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      /* 胸像は背景の中で画像から重ねる（波紋で曲がる）。直接は描かない */
    };
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        visible = e.isIntersecting;
        if (e.intersectionRatio >= 0.9 && litAt < 0 && typeof block.__ap !== "number") { litAt = performance.now(); lit(); if (reduced) draw(performance.now()); }   /* 到着の演出があるときは、そちらが点灯を決める */
      });
    }, { threshold: [0, 0.9] }).observe(cv.parentNode);   /* 留まる舞台（.creed__stage）が 9 割見えたら */
    else { visible = true; litAt = performance.now(); lit(); }
    if (reduced) { draw(performance.now()); return; }
    var scrollT = 0, skip = 0; window.addEventListener("scroll", function () { scrollT = performance.now(); }, { passive: true });
    var loop = function (now) { if (!(now - scrollT < 160 && (++skip & 1)) && visible && !document.hidden) draw(now); requestAnimationFrame(loop); };   /* スクロール中は 1 こまおき（2026-10-25） */
    requestAnimationFrame(loop);
  });
})();
