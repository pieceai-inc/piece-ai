/* prose-focus-helix — About のイラスト「4 加速」の螺旋の帯の束を回す（prose-focus-illust.js の .pfsi__hx[data-hx]）。
   依頼側 2026-10-24「螺旋の動き、くるくる螺旋の束が増えていく感じにする」→「複雑すぎる。色はブルー系のみ。回転の仕方、抑揚をつけてメリハリのある動きで」:
   場面 4 に入ると、帯が 1 本ずつ（d 秒ずつずらして）根元から 1.6s で伸び、軸のまわりを「1.3s ですっと 3/8 回転（入りと抜けを緩める）→ 2.3s かけてゆっくり漂う」を繰り返す（位相を毎フレーム進めて帯の形を描き直す）。
   形の計算は prose-focus-illust.js の ribbonGeo と同じ。画面外・タブ非表示・場面 4 以外では描き直さない。動きを減らす設定・?cds-static では、組んだときの止まった姿のまま */
/* 章の固定（.pfs-pin）の保険: PC で本文が画面の高さに収まらないとき（低い画面・狭い幅で行が増えたとき）は .pfs-pin--off を付けて固定をやめる（本文が切れるより、流れる方を取る） */
(function () {
  var fit = function () {
    Array.prototype.forEach.call(document.querySelectorAll(".pfs-pin"), function (sec) {
      sec.classList.remove("pfs-pin--off");
      if (getComputedStyle(sec).getPropertyValue("--pin").trim() !== "1") return;
      var stage = sec.querySelector(".wrap"), body = sec.querySelector(".pfs__body"); if (!stage || !body) return;
      var cs = getComputedStyle(stage), room = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (body.scrollHeight > room + 1) sec.classList.add("pfs-pin--off");
    });
  };
  fit(); window.addEventListener("resize", fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();
/* 文字の 3D の倒れ・粒の消え方はやめ、ワイヤーと同じ濃淡（未読 0.3 / 読んだ 0.6 / 読み位置 1）に戻した（2026-10-24「ここの文字の部分が変なので、もとの形に戻す」） */
/* 場面の切り替え（2026-10-24「スクロールして切り替わるとき、イラストの各要素のパーツが分解されて外にはじけていくように、メリハリのあるインタラクション」）:
   出ていく場面のパーツは短く下へ沈みながらばらけて消え（0.6s）、入ってくる場面のパーツは少し下から静かに上がってはまる（0.9s）。
   位置・回転・大きさは個別の translate / rotate / scale で足す（場面ごとの transform の動きはそのまま重なる）。両方の場面にあるパーツは動かさない */
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || /cds-static/.test(location.search)) return;
  var PARTS = {
    1: [".pfsi__a-solid"],
    2: [".pfsi__a-wave", ".pfsi__sp-ball", ".pfsi__sp-stem", ".pfsi__sp-leaf"],
    3: [".pfsi__a-wave"],
    4: [".pfsi__hx-back", ".pfsi__hx-r"],
    5: [".pfsi__a-solid", ".pfsi__b", ".pfsi__c"],
    6: [".pfsi__dw-wave", ".pfsi__disc", ".pfsi__dw-ball"],
    7: [".pfsi__pl-base", ".pfsi__stem", ".pfsi__leaf", ".pfsi__sun", ".pfsi__bl", ".pfsi__pb"]
  };
  Array.prototype.forEach.call(document.querySelectorAll(".pfs-ill"), function (sec) {
    var svg = sec.querySelector(".pfsi"); if (!svg) return;
    var list = function (sc) { var out = []; (PARTS[sc] || []).forEach(function (q) { Array.prototype.forEach.call(svg.querySelectorAll(q), function (e) { out.push(e); }); }); return out; };
    var timers = new Map();
    /* ずれ（2026-10-24「切り替えの動きが激しすぎる。品のある切り替わり方に。下の方へ動きは戻しつつ、ささっと要素がばらけていく形に」）:
       出ていくパーツは絵の中心から外へ短く（絵の幅の 4〜9%）、下へ少し沈みながら（高さの 3〜6%）、わずかに回って（±4〜12°）ばらけ、0.6s で消える。
       入ってくるパーツは少し下（高さの 4%）から静かに上がってはまる（0.9s、行き過ぎなし）。画面の画素で出し、パーツの親の座標に直して入れる */
    var aim = function (el, mode) {
      var sr = svg.getBoundingClientRect(), r = el.getBoundingClientRect();
      var vx = r.left + r.width / 2 - (sr.left + sr.width / 2), vy = r.top + r.height / 2 - (sr.top + sr.height * 0.48), len = Math.hypot(vx, vy) || 1;
      var dx, dy;
      if (mode === "out") { var dist = sr.width * (0.04 + Math.random() * 0.05); dx = vx / len * dist; dy = vy / len * dist * 0.5 + sr.height * (0.03 + Math.random() * 0.03); }
      else { dx = 0; dy = sr.height * 0.04; }
      var m = el.parentNode.getScreenCTM ? el.parentNode.getScreenCTM() : null;
      if (m) { var inv = m.inverse(); var lx = inv.a * dx + inv.c * dy, ly = inv.b * dx + inv.d * dy; dx = lx; dy = ly; }
      el.style.setProperty("--bx", dx.toFixed(1) + "px"); el.style.setProperty("--by", dy.toFixed(1) + "px");
      el.style.setProperty("--br", (mode === "out" ? (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 8) : 0).toFixed(1) + "deg");
      el.style.setProperty("--bs", mode === "out" ? (0.94 + Math.random() * 0.03).toFixed(3) : "0.98");
      el.style.setProperty("--bd", (Math.random() * 0.12).toFixed(3) + "s");
    };
    var clear = function (el) { var t = timers.get(el); if (t) clearTimeout(t); el.classList.remove("is-burst", "is-gather", "is-gathering", "is-reset"); };
    var burst = function (el) {
      clear(el); aim(el, "out"); el.classList.add("is-burst");
      timers.set(el, setTimeout(function () { el.classList.add("is-reset"); el.classList.remove("is-burst"); requestAnimationFrame(function () { el.classList.remove("is-reset"); }); }, 800));
    };
    var gather = function (el) {
      clear(el); aim(el, "in"); el.classList.add("is-gather"); el.getBoundingClientRect();
      requestAnimationFrame(function () { el.classList.remove("is-gather"); el.classList.add("is-gathering"); timers.set(el, setTimeout(function () { el.classList.remove("is-gathering"); }, 1100)); });
    };
    var prev = sec.getAttribute("data-scene") || "0";
    new MutationObserver(function () {
      var now = sec.getAttribute("data-scene") || "0"; if (now === prev) return;
      var a = list(prev), b = list(now); prev = now;
      a.forEach(function (el) { if (b.indexOf(el) < 0) burst(el); });
      b.forEach(function (el) { if (a.indexOf(el) < 0) gather(el); });
    }).observe(sec, { attributes: true, attributeFilter: ["data-scene"] });
  });
})();
/* 最後のはじけ（2026-10-24「最後、スクロールに合わせ外に各要素がはじけてフェードアウトする」）: 最後の場面のあと、送り（PC は data-pin-tail の 70svh、SP は章の下端が画面の下から 4 割上がるまで）に合わせて、
   いま見えている各要素が絵の中心から外へ、回りながら縮んで飛び、消える。スクロールを戻せば集まって戻る（値はスクロールに直接つなぎ、毎フレーム 18% ずつ近づけて滑らかに） */
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || /cds-static/.test(location.search)) return;
  Array.prototype.forEach.call(document.querySelectorAll(".pfs-ill"), function (sec) {
    var svg = sec.querySelector(".pfsi"); if (!svg) return;
    var els = Array.prototype.slice.call(svg.querySelectorAll(".pfsi__a, .pfsi__b, .pfsi__c, .pfsi__sp, .pfsi__hx, .pfsi__pl-base, .pfsi__dw-wave, .pfsi__disc, .pfsi__dw-ball, .pfsi__stem, .pfsi__leaf, .pfsi__sun, .pfsi__bl, .pfsi__pb"));
    var dir = null, cur = 0, running = false;
    var aimAll = function () {
      var sr = svg.getBoundingClientRect();
      dir = els.map(function (el, i) {
        var r = el.getBoundingClientRect(), vx = r.left + r.width / 2 - (sr.left + sr.width / 2), vy = r.top + r.height / 2 - (sr.top + sr.height * 0.48), len = Math.hypot(vx, vy) || 1;
        /* 同日「イラストの拡散・飛び散り方が激しすぎる」: 絵の幅の 1〜1.45 倍 → 0.12〜0.24 倍に、少し下へ沈みながら（場面の切り替えと同じ品の出方） */
        var dist = sr.width * (0.12 + ((i * 37) % 10) / 80), dx = vx / len * dist, dy = vy / len * dist * 0.5 + sr.height * 0.06;
        var m = el.parentNode.getScreenCTM ? el.parentNode.getScreenCTM() : null; if (m) { var inv = m.inverse(); var lx = inv.a * dx + inv.c * dy, ly = inv.b * dx + inv.d * dy; dx = lx; dy = ly; }
        return { x: dx, y: dy, r: (i % 2 ? -1 : 1) * (8 + (i * 53) % 13) };   /* 回しすぎない（2026-10-24「イラスト、ぐるぐる回転しすぎない」140〜300° → 8〜20°） */
      });
    };
    /* 2026-10-25「最後にイラストがなくなり、本文だけになって左が空いたままにならないように、タイミングを調整」:
       固定のあいだ（最後の送り data-pin-tail を含む）は最後の場面をそのまま見せ、章が画面から出ていき始めてから（章の下端が画面の下端を上へ越えてから）、
       画面の高さの 8 割ぶんの送りで静かにばらける。本文と一緒に画面の外へ出ていくので、本文だけが残る時間はない（SP も同じ） */
    var target = function () {
      var h = window.innerHeight, hr = sec.getBoundingClientRect();
      return Math.min(1, Math.max(0, (h - hr.bottom) / (h * 0.8)));
    };
    var paint = function () {
      var t = target(); if (t > 0 && !dir) aimAll(); if (t === 0 && cur < 0.001) { dir = null; }
      var e = cur + (t - cur) * 0.18; if (Math.abs(t - e) < 0.002) e = t; cur = e;
      var k = 1 - Math.pow(1 - e, 2);
      els.forEach(function (el, i) {
        if (e < 0.001 || !dir) { el.style.removeProperty("translate"); el.style.removeProperty("rotate"); el.style.removeProperty("scale"); el.style.removeProperty("filter"); return; }
        var d = dir[i]; el.style.translate = (d.x * k).toFixed(1) + "px " + (d.y * k).toFixed(1) + "px"; el.style.rotate = (d.r * k).toFixed(1) + "deg"; el.style.scale = (1 - 0.08 * k).toFixed(3);
        el.style.filter = "opacity(" + Math.max(0, 1 - e * 1.1).toFixed(3) + ")";
      });
      return Math.abs(t - cur) > 0.001;
    };
    var loop = function () { if (paint()) requestAnimationFrame(loop); else running = false; };
    var kick = function () { if (!running) { running = true; requestAnimationFrame(loop); } };
    window.addEventListener("scroll", kick, { passive: true }); window.addEventListener("resize", function () { dir = null; kick(); });
  });
})();
(function () {
  var hxs = Array.prototype.slice.call(document.querySelectorAll(".pfsi__hx[data-hx]"));
  if (!hxs.length) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || /cds-static/.test(location.search)) return;

  var geo = function (r, phase, grow) {
    if (grow <= 0.001) return { back: "", front: "", mid: "M0 0" };   /* まだ伸び始めていない帯は描かない */
    var steps = 260, ax = [r.b[0] - r.a[0], r.b[1] - r.a[1]], len = Math.hypot(ax[0], ax[1]), u = [ax[0] / len, ax[1] / len], pv = [-u[1], u[0]];
    var last = Math.max(2, Math.round(steps * Math.min(1, Math.max(0, grow))));
    var pts = [], i;
    for (i = 0; i <= last; i++) {
      var s = i / steps, th = s * r.n * Math.PI * 2 + phase, rad = r.R * Math.pow(1 - s, 1.15) + 7, h = rad * r.hh + 3;
      var x = r.a[0] + ax[0] * s + pv[0] * rad * Math.cos(th) + u[0] * rad * Math.sin(th) * 0.3, y = r.a[1] + ax[1] * s + pv[1] * rad * Math.cos(th) + u[1] * rad * Math.sin(th) * 0.3;
      pts.push({ x: x, y: y, f: Math.sin(th) >= 0, tx: x + u[0] * h / 2, ty: y + u[1] * h / 2, bx: x - u[0] * h / 2, by: y - u[1] * h / 2 });
    }
    var runs = [], cur = null;
    pts.forEach(function (p) { if (!cur || cur.f !== p.f) { if (cur) cur.pts.push(p); cur = { f: p.f, pts: [p] }; runs.push(cur); } else cur.pts.push(p); });
    var poly = function (run) {
      var t = run.pts.map(function (p) { return p.tx.toFixed(1) + " " + p.ty.toFixed(1); }).join(" L");
      var b = run.pts.slice().reverse().map(function (p) { return p.bx.toFixed(1) + " " + p.by.toFixed(1); }).join(" L");
      return "M" + t + " L" + b + " Z";
    };
    return {
      back: runs.filter(function (x) { return !x.f; }).map(poly).join(" "),
      front: runs.filter(function (x) { return x.f; }).map(poly).join(" "),
      mid: pts.map(function (p, k) { return (k ? "L" : "M") + p.x.toFixed(1) + " " + p.y.toFixed(1); }).join(" ")
    };
  };
  var ease = function (x) { x = Math.min(1, Math.max(0, x)); return 1 - Math.pow(1 - x, 3); };
  /* 回り方: 周期 T ごとに、最初の D 秒で TURN だけ加速・減速して回り、残りは DRIFT だけゆっくり進む（つなぎ目で位置も速さも途切れない） */
  var T = 3.6, D = 1.3, TURN = Math.PI * 0.75, DRIFT = 0.22;
  var io = function (x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  var spin = function (t) { var n = Math.floor(t / T), u = t - n * T; return n * (TURN + DRIFT) + (u < D ? io(u / D) * TURN : TURN + (u - D) / (T - D) * DRIFT); };

  hxs.forEach(function (g) {
    var cfg; try { cfg = JSON.parse(g.getAttribute("data-hx")); } catch (e) { return; }
    var sec = g.closest("[data-scene]"); if (!sec) return;
    var els = cfg.map(function (r, i) {
      var q = function (c) { return g.querySelector(c + '[data-r="' + i + '"]'); };
      return { back: q(".pfsi__hx-back"), front: q(".pfsi__hx-front"), grain: q(".pfsi__hx-grain"), flow: q(".pfsi__hx-flow") };
    });
    var visible = true, on = false, start = 0;
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { es.forEach(function (e) { visible = e.isIntersecting; }); }).observe(sec);
    var frame = function (now) {
      var active = sec.getAttribute("data-scene") === "4";
      if (active && !on) { on = true; start = now; }
      if (!active) on = false;
      if (on && visible && !document.hidden) {
        var t = (now - start) / 1000, ph = spin(t);
        cfg.forEach(function (r, i) {
          var p = geo(r, r.p + ph, ease((t - r.d) / 1.6)), e = els[i];
          e.back.setAttribute("d", p.back); e.front.setAttribute("d", p.front); if (e.grain) e.grain.setAttribute("d", p.front);
          if (e.flow) e.flow.setAttribute("d", p.mid);
        });
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
})();
