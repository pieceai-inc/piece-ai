/* pfs-fill — About の本文が、スクロールに合わせて上から 1 行ずつ滑らかに濃くなる（デザイン案だけ。project.json の js、見た目は pfs-fill.css）。
   依頼側 2026-10-25「スクロールに連動して、もう少し滑らかに文字がハイライトされる感じに」→ 同日「文字の濃くなり方が変。ちゃんと上から行ごとに色が濃くなる。スムーズさは今のをいかす」
   1 回目は明るさを文字の並びの順に流していた（行の途中で途切れ、SP では次の段落が前の段落より先に明るくなることがあった）。
   ここでは表示されている行（折り返しを含む）を数えて 1 行ずつの塊にし、上の行から順に 0.3 → 1 へ濃くする（行の中は同時）:
     PC（章を固定）… 章の送りを段落数で等分（runtime の読み位置と同じ）、段落の区間をさらに行数で等分し、上の行から順に
     SP（固定しない）… 行が画面の読み位置（45%）の少し下を通り過ぎるあいだに濃くなる（行は上から並ぶので必ず上から順）
   値はスクロールに直接つなぎ、毎フレーム 22% ずつ近づけて滑らかに（1 回目と同じ）。行の数え直しは、幅が変わったとき・書体が読めたとき・言語を切り替えたとき */
(function () {
  var sec = document.querySelector(".pfs-ill"); if (!sec) return;
  var grp = sec.querySelector("[data-focus]"); if (!grp) return;
  var ps = Array.prototype.slice.call(grp.querySelectorAll(":scope > .pfs__p")); if (!ps.length) return;
  ps.forEach(function (p) { p.classList.add("pfs-fill"); });
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches || /cds-static/.test(location.search);
  var spans = []; ps.forEach(function (p, i) { Array.prototype.forEach.call(p.querySelectorAll(":scope > span"), function (s) { s.setAttribute("data-pfs-src", s.innerHTML); s.__p = i; spans.push(s); }); });
  var lines = [];   /* { el, p（段落の番号）, j（段落の中の行の番号）, m（段落の行数）, cur, shown } */
  /* 行を数える: 区切り（日本語は ​、英語は空白）ごとの塊に分けて上端で束ね、束ごとに .pfs-line で包む */
  var build = function () {
    lines = [];
    spans.forEach(function (s) {
      s.innerHTML = s.getAttribute("data-pfs-src");
      if (!s.offsetParent) return;   /* 表示していない言語 */
      var segs = [];
      Array.prototype.slice.call(s.childNodes).forEach(function (c) {
        if (c.nodeType !== 3) return;
        var frag = document.createDocumentFragment();
        c.textContent.split(/(?<=[​\s])/).forEach(function (t) { if (!t) return; var e = document.createElement("span"); e.className = "pfs-seg"; e.textContent = t; frag.appendChild(e); segs.push(e); });
        s.replaceChild(frag, c);
      });
      var groups = [], last = null;
      segs.forEach(function (e) { var t = Math.round(e.getBoundingClientRect().top); if (last === null || Math.abs(t - last) > 4) { groups.push([]); last = t; } groups[groups.length - 1].push(e); });
      groups.forEach(function (g) {
        var w = document.createElement("span"); w.className = "pfs-line"; g[0].parentNode.insertBefore(w, g[0]);
        var n = w.nextSibling, end = g[g.length - 1];
        while (n) { var nx = n.nextSibling; w.appendChild(n); if (n === end) break; n = nx; }
        lines.push({ el: w, p: s.__p, cur: 0, shown: -1 });
      });
    });
    var count = {}; lines.forEach(function (l) { l.j = count[l.p] || 0; count[l.p] = l.j + 1; }); lines.forEach(function (l) { l.m = count[l.p]; });
    if (reduced) lines.forEach(function (l) { l.el.style.setProperty("--lf", "1"); });
    else kick();
  };
  var target = function (l, pin, pp, h, line) {
    if (pin) return Math.min(1, Math.max(0, (pp * ps.length - l.p) * l.m - l.j));
    var r = l.el.getBoundingClientRect(); return Math.min(1, Math.max(0, (line + h * 0.14 - r.top) / (h * 0.12)));
  };
  var run = false;
  var tick = function () {
    var h = window.innerHeight, pin = getComputedStyle(sec).getPropertyValue("--pin").trim() === "1", pp = 0;
    if (pin) { var r = sec.getBoundingClientRect(), span = r.height - h - (parseFloat(sec.getAttribute("data-pin-tail")) || 0) * h; pp = span > 0 ? -r.top / span : 0; }
    var line = h * (parseFloat(getComputedStyle(grp).getPropertyValue("--focus-line")) || 0.45), moving = false;
    for (var k = 0; k < lines.length; k++) {
      var l = lines[k], t = target(l, pin, pp, h, line), c = l.cur + (t - l.cur) * 0.22;
      if (Math.abs(t - c) < 0.003) c = t; else moving = true; l.cur = c;
      var v = Math.round(c * 200) / 200; if (v !== l.shown) { l.shown = v; l.el.style.setProperty("--lf", v); }
    }
    if (moving) requestAnimationFrame(tick); else run = false;
  };
  var kick = function () { if (!run && !reduced) { run = true; requestAnimationFrame(tick); } };
  build();
  window.addEventListener("scroll", kick, { passive: true });
  var lw = window.innerWidth, rt = null;
  window.addEventListener("resize", function () { if (window.innerWidth === lw) { kick(); return; } lw = window.innerWidth; clearTimeout(rt); rt = setTimeout(build, 180); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
  new MutationObserver(function () { setTimeout(build, 50); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-lang", "lang"] });
})();
