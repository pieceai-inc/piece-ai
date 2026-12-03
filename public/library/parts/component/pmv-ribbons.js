/* pmv-ribbons — Purpose / Mission / Vision（#purpose の .creed の上 2 段）の文字を順に印象的に出す（背景の効果は 2026-10-25〜26 にすべて外した）（デザイン案だけ。project.json の js / css）。
   依頼側 2026-10-25「Purpose・Mission・Vision（LOVE & PEACE）の 3 つが順番に印象的に出るようにする。参考サイトのように。波紋のような背景のエフェクトも入れる。参考 intage.co.jp/lp/vlcd2023」
   参考の実測（three.js r150）: 地は simplex ノイズで #111A21 ⇄ #170E1B（実測 rgb(16,23,30) 前後）。帯 3 本（縦長の半球の面、Z に 0.4 / 0.3 / 0.2rad 傾く、
   x += cos(y·4.5|4.5|2.5 ＋ 時間) × 0.5、時間は 0.4 / 0.2 / 0.1 rad/s ＝ 周期 15.7 / 31.4 / 62.8s）。帯の縁はフレネルで白（最大 rgb(184,190,198)）、内側は地を屈折して透かす。
   粒は止まった粒（動かない）。緑・マゼンタ・青のごく小さな点。カーソル・スクロールには反応しない。
   見出し（THEME の大見出し）: 1 文字ずつ右から（134px → 0）・透明 → 不透明 1.5s、左から 0.1s ずつ（power1.out）。中で順不同に 0 → 1（2s）、そのあと 0.25 ⇄ 1 を 1s × 4。
   本文: 135° のグラデーションで文字を左上から 3s で現す。ラベル: 1s で現れる。
   ここでは: 背景は Purpose〜Vision の段だけ（下の水面の世界の手前まで）。Purpose → Mission → Vision の順に、画面に入ったら現れ、LOVE & PEACE は 1 文字ずつ */
(function () {
  var sec = document.querySelector("#purpose"); if (!sec) return;
  var creed = sec.querySelector(".creed"); if (!creed) return;
  if (!creed.querySelector(".creed__row--full") && !creed.querySelector(".creed__pair")) return;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches || /cds-static/.test(location.search);
  sec.classList.add("pmv");

  /* ===== 文字の出方（2026-10-25 2 回目「Purpose・Mission・Vision の 3 つが順に表示される。インタラクションを工夫して単調に見せないように」） =====
     3 つの段を画面に固定し（.pmv-pin ＞ .pmv-stage、送り 210svh）、スクロールに合わせて 1 つずつ現す。出方は 3 つとも変える:
       Purpose … 行ごとに下のマスクから上がる（1.3s、0.12s ずつ）
       Mission … 1 字ずつ、ぼけから焦点が合う（1.1s、0.035s ずつ）
       Vision …… LOVE & PEACE の字が左右の外から中央へ寄って揃い（1.5s）、最後に 1 度だけ淡く光る
     ラベルは字間が詰まりながら現れる。次の段が出ると前の段は 0.4 に沈み、最後に 3 つとも明るさが揃う。戻せば逆に引く */
  var full = creed.querySelector(".creed__row--full"), pair = creed.querySelector(".creed__pair");
  var units = [full].concat(pair ? Array.prototype.slice.call(pair.querySelectorAll(":scope > .creed__row")) : []).filter(Boolean);
  units.forEach(function (u, k) { u.classList.add("pmv-unit", "pmv-u" + (k + 1)); });
  /* 文を区切りのない塊（日本語は \u200b の区切り、英語は空白）に分け、塊の中で 1 字ずつ span に（塊は折り返さない。改行の位置は元のまま） */
  var chars = function (root, cls, varName, start) {
    var n = start || 0, walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var frag = document.createDocumentFragment();
          c.textContent.split(/(\u200b|\s+)/).forEach(function (seg) {
            if (!seg) return;
            if (/^(\u200b|\s+)$/.test(seg)) { frag.appendChild(document.createTextNode(seg)); return; }
            var w = document.createElement("span"); w.className = "pmv-seg";
            Array.from(seg).forEach(function (ch) { var e = document.createElement("span"); e.className = cls; e.style.setProperty(varName, n++); e.textContent = ch; w.appendChild(e); });
            frag.appendChild(w);
          });
          c.parentNode.replaceChild(frag, c);
        } else if (c.nodeType === 1 && c.tagName !== "BR") walk(c);
      });
    };
    walk(root); return n;
  };
  /* Purpose: 行（<br> で区切った塊）ごとにマスクの箱へ */
  if (full) full.querySelectorAll(".ed-statement > span").forEach(function (sp) {
    sp.innerHTML = sp.innerHTML.split(/<br\s*\/?>/i).map(function (h, l) { return '<span class="pmv-line" style="--l:' + l + '"><span class="pmv-line__in">' + h + "</span></span>"; }).join("");
  });
  var mission = units[1] && units[1].querySelector(".ed-statement");
  if (mission) mission.querySelectorAll(":scope > span").forEach(function (sp) { chars(sp, "pmv-c", "--c", 0); });
  var word = units[2] && units[2].querySelector(".creed__word");
  if (word) {
    var txt = word.textContent; word.setAttribute("aria-label", txt);
    var total = chars(word, "pmv-v", "--v", 0), mid = (total - 1) / 2;
    word.querySelectorAll(".pmv-v").forEach(function (e) { var i = +e.style.getPropertyValue("--v"); e.style.setProperty("--vx", ((i - mid) * 0.55).toFixed(2) + "em"); e.style.setProperty("--vd", (Math.abs(i - mid) * 0.035).toFixed(3) + "s"); e.setAttribute("aria-hidden", "true"); });
  }
  /* 固定の舞台 */
  var pin = document.createElement("div"); pin.className = "pmv-pin";
  var stage = document.createElement("div"); stage.className = "pmv-stage";
  creed.insertBefore(pin, full || pair); if (full) stage.appendChild(full); if (pair) stage.appendChild(pair); pin.appendChild(stage);
  var setStep = function (st) {
    if (stage.getAttribute("data-step") === String(st)) return; stage.setAttribute("data-step", st);
    units.forEach(function (u, k) { var n = k + 1; u.classList.toggle("is-in", st >= n); u.classList.toggle("is-past", st >= n + 1 && st < 4); });
  };
  if (reduced) { pin.classList.add("pmv-pin--off"); setStep(4); }
  else {
    var header = function () { var h = document.querySelector(".hed"); return h ? h.offsetHeight : 72; };
    var fits = function () { var a = (full || pair).getBoundingClientRect(), z = (pair || full).getBoundingClientRect(); return z.bottom - a.top <= window.innerHeight - header() - 32; };   /* 段の上端から下端まで（舞台そのものは画面の高さ） */
    var update = function () {
      if (pin.classList.contains("pmv-pin--off")) return;
      var r = pin.getBoundingClientRect(), vh = window.innerHeight, k = -r.top / Math.max(1, pin.offsetHeight - vh - (pin.classList.contains("pmv-pin--tail") ? vh : 0));   /* 末尾の 100svh（world-arrival.js が足す暗転の送り）は段の計算に数えない */
      setStep(r.top > vh * 0.3 ? 0 : k < 0.3 ? 1 : k < 0.6 ? 2 : k < 0.86 ? 3 : 4);
    };
    var layout = function () {
      pin.classList.remove("pmv-pin--off");
      if (!fits()) {   /* 画面が低くて 3 段が収まらないときは固定せず、段が画面に入るたびに 1 つずつ */
        pin.classList.add("pmv-pin--off"); setStep(0);
        var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -18% 0px" });
        units.forEach(function (u) { io.observe(u); });
        return;
      }
      update();
    };
    var qd = false, onScroll = function () { if (qd) return; qd = true; requestAnimationFrame(function () { qd = false; update(); }); };   /* 1 こまに 1 回だけ測る */
    var lw = window.innerWidth; layout(); window.addEventListener("scroll", onScroll, { passive: true }); window.addEventListener("resize", function () { if (window.innerWidth !== lw) { lw = window.innerWidth; layout(); } else onScroll(); });   /* スマホのアドレスバーの出入り（高さだけの変化）では組み直さない */
  }

  /* 背景の canvas（紺の地・絹の帯・小さな色の点）はすべてやめた（2026-10-26「星空（カラフルな点）はなくす」）。地はサイトの元の背景 */
})();
