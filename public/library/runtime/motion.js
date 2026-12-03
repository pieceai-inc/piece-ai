/* ============================================================
   Concerto Library — runtime/motion.js（パーツ共通の動き）
   ------------------------------------------------------------
   ① これは何か: Library のパーツに付く data 属性を見て動きを与える 1 本のランタイム。
      Library の一覧プレビュー・Part Detail・Composer・完成表示で同じファイルを読む。
   ② 由来: Routine FIT GYM motion.js v20（2026-10-12）。PLAYBOOK §9 の多層フェイルセーフ
      （safe() で分離 / rect スイープ / 3s 強制リベール / 8s 静的化 / rAF 凍結対策）を継承。
   ③ 契約（属性 → 動き）:
      [data-reveal="up|mask|lines"]  画面の 98%（mask / lines / .eyebrow--glint / [data-count] は 100% ＝ 入った瞬間）で .is-inview
      [data-stagger]                 子に --i を振る
      .btn .t                        文字を 1 字ずつ分割（ロール）
      [data-fv-rotate]               中の <picture>/<img> を data-interval(ms、既定 8000)で順送り
      [data-follow]                  カーソル追従（PC のみ）
      [data-count]                   カウントアップ（固定幅マス、1.8s ease-out-expo、62% で 1 回）
      [data-header]                  y > 24 で .is-scrolled。[data-header-hide] が付いていれば、下へ 120px 以上で .is-hidden、上へ 6px 以上で戻す（Cuolega C案 / PLAYBOOK §6 の非対称）
      [data-menu-btn] / [data-menu]  ハンバーガー
      [data-faq] .faq__btn           アコーディオン（一度に 1 つ）
      [data-totop]                   FV（[data-hero]）通過で .is-shown、暗面（.sec--dark, .site-footer, [data-invert]）の上で .on-dark
      [data-nav-active]              画面中央の章のナビ項目に .is-active
      video[data-src-pc]             画面に近づいてから読み込み・再生（≤960 は -sp）
      [data-marquee]                 無限マーキー（内容を複製）
      [data-lang-btn="ja|en"]        2 言語の切り替え（html[data-lang]、localStorage に残す。既定は [data-lang-default] か ja）
      [data-focus]                   読み位置（画面の 45%）にある子だけ .is-focus、読んだ子は .is-read（スクロールは奪わない）
      [data-progress]                要素の通過量を --p（0〜1、0.01 刻み）に書く。sticky ＋ travel のスクロール演出用
   ④ reduced-motion: 出現は最終状態、カウントは最終値、回転・追従・マーキーは停止。--p は 1、[data-focus] の子は全部 .is-read。
   ============================================================ */
(function () {
  "use strict";
  var html = document.documentElement;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var safe = function (name, fn) { try { fn(); } catch (e) { console.error("[cds-motion] " + name, e); } };
  var vh = function () { return window.innerHeight || html.clientHeight; };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  html.classList.add("is-js");
  /* 静止モード（検証用）: URL に ?cds-static を付けると、出現・FV の段取り・終景の枠を最終状態で止める。
     ヘッドレスのスクリーンショット（virtual-time では CSS animation が進まない）と design-critic に渡す静止画のため。本番の URL には付けない */
  if (/[?&]cds-static(=|&|$)/.test(location.search)) {
    html.classList.add("is-static");
    /* smooth scroll は virtual-time で進まないので即時に。?cds-scroll=<px> で章の中を下へ送れる（長い章を 900px ずつ撮る） */
    html.style.scrollBehavior = "auto";
    var target = location.hash ? document.querySelector(location.hash) : null;
    if (target) target.scrollIntoView();
    var extra = (location.search.match(/[?&]cds-scroll=(-?\d+)/) || [])[1];
    if (extra) window.scrollBy(0, parseInt(extra, 10));
  }

  safe("stagger", function () {
    $$("[data-stagger]").forEach(function (g) { Array.prototype.forEach.call(g.children, function (k, i) { k.style.setProperty("--i", String(i)); }); });
  });

  /* ボタン文字の 1 字ロール（garage .h--btn: .4s、1 字ごとに 7.5ms） */
  safe("btn-split", function () {
    $$(".btn .t").forEach(function (t) {
      if (t.classList.contains("is-split")) return;
      var text = (t.textContent || "").trim(); if (!text) return;
      var row = function (hidden) {
        var r = document.createElement("span"); if (hidden) r.setAttribute("aria-hidden", "true");
        for (var k = 0; k < text.length; k++) { var c = document.createElement("span"); c.className = "ch"; c.style.setProperty("--i", String(k)); c.textContent = text[k]; r.appendChild(c); }
        return r;
      };
      t.textContent = ""; t.appendChild(row(false)); t.appendChild(row(true)); t.removeAttribute("data-text"); t.classList.add("is-split");
    });
  });

  /* FV の写真を順送り（クロスフェードは CSS の .is-on） */
  safe("fv-rotate", function () {
    $$("[data-fv-rotate]").forEach(function (box) {
      if (reduced) return;
      var imgs = $$("picture > img, :scope > img", box).filter(function (i, idx, arr) { return arr.indexOf(i) === idx; });
      if (imgs.length < 2) return;
      var ms = parseInt(box.getAttribute("data-interval"), 10) || 8000;
      var i = imgs.findIndex(function (im) { return im.classList.contains("is-on"); }); if (i < 0) { i = 0; imgs[0].classList.add("is-on"); }
      setInterval(function () { if (document.hidden) return; var prev = i; i = (i + 1) % imgs.length; imgs[i].classList.add("is-on"); imgs[prev].classList.remove("is-on"); }, ms);
    });
  });

  /* カーソル追従（rolladex: scale (w+40)/w、±3%） */
  safe("follow", function () {
    if (reduced || !window.matchMedia("(hover: hover) and (min-width: 768px)").matches) return;
    $$("[data-follow]").forEach(function (el) {
      var last = 0;
      el.addEventListener("mousemove", function (e) {
        var now = Date.now(); if (now - last < 10) return; last = now;
        var r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        el.style.setProperty("--fs", ((r.width + 40) / r.width).toFixed(4));
        el.style.setProperty("--fx", (0.03 * (x - r.width / 2)).toFixed(2) + "px");
        el.style.setProperty("--fy", (-0.03 * (y - r.height / 2)).toFixed(2) + "px");
      });
      el.addEventListener("mouseleave", function () { setTimeout(function () { el.style.setProperty("--fs", "1"); el.style.setProperty("--fx", "0px"); el.style.setProperty("--fy", "0px"); }, 10); });
    });
  });

  /* ハンバーガー */
  safe("menu", function () {
    var btn = document.querySelector("[data-menu-btn]"), menu = document.querySelector("[data-menu]");
    if (!btn || !menu) return;
    var setOpen = function (open) {
      btn.setAttribute("aria-expanded", open ? "true" : "false"); btn.setAttribute("aria-label", open ? "メニューを閉じる" : "メニューを開く");
      menu.classList.toggle("is-open", open); menu.setAttribute("aria-hidden", open ? "false" : "true"); document.body.classList.toggle("menu-open", open);
    };
    btn.addEventListener("click", function () { setOpen(btn.getAttribute("aria-expanded") !== "true"); });
    $$("a", menu).forEach(function (a) { a.addEventListener("click", function () { setOpen(false); }); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setOpen(false); });
  });

  /* FAQ（一度に 1 つ） */
  safe("faq", function () {
    $$("[data-faq] .faq__btn").forEach(function (b) {
      b.addEventListener("click", function () {
        var open = this.getAttribute("aria-expanded") === "true";
        var root = this.closest("[data-faq]");
        if (!open) $$(".faq__btn[aria-expanded='true']", root).forEach(function (o) { o.setAttribute("aria-expanded", "false"); var oi = o.closest(".faq__item"); if (oi) oi.classList.remove("is-open"); });
        this.setAttribute("aria-expanded", open ? "false" : "true");
        var item = this.closest(".faq__item"); if (item) item.classList.toggle("is-open", !open);
      });
    });
  });

  /* チェックの線長 */
  safe("check-len", function () { $$(".chk path").forEach(function (p) { var len = p.getTotalLength ? p.getTotalLength() : 0; if (len) p.style.setProperty("--len", len.toFixed(2)); }); });

  /* マーキー（coralcap / ai-model: 永続。内容を 2 回複製して CSS の translate で回す） */
  safe("marquee", function () {
    $$("[data-marquee]").forEach(function (m) {
      var track = m.firstElementChild; if (!track) return;
      var clone1 = track.cloneNode(true), clone2 = track.cloneNode(true);
      clone1.setAttribute("aria-hidden", "true"); clone2.setAttribute("aria-hidden", "true");
      m.appendChild(clone1); m.appendChild(clone2);
      if (reduced) m.classList.add("is-paused");
    });
  });

  /* 2 言語の切り替え（LEARNED-RULES §9: 「JP  EN」の 2 語だけ。html[data-lang] で本文と説明だけを切り替える。選択は localStorage に残す。
     既定は [data-lang-default]（ヘッダーが持つ）、無ければ ja。PCI 案件 2026-10-17 で追加 */
  safe("lang", function () {
    var btns = $$("[data-lang-btn]"); if (!btns.length) return;
    var root = document.querySelector("[data-lang-default]"), KEY = "cds-lang", saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) { /* private mode */ }
    var set = function (l, store) {
      l = l === "en" ? "en" : "ja";
      html.setAttribute("data-lang", l); html.setAttribute("lang", l);
      btns.forEach(function (b) { var on = b.getAttribute("data-lang-btn") === l; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
      if (store) { try { localStorage.setItem(KEY, l); } catch (e) { /* ignore */ } }
    };
    set(saved || (root && root.getAttribute("data-lang-default")) || "ja", false);
    btns.forEach(function (b) { b.addEventListener("click", function () { set(b.getAttribute("data-lang-btn"), true); }); });
  });

  /* 読み位置の段落だけを浮かび上がらせる（[data-focus] の子）。読み位置は画面の 45%。
     最後の子が読み位置を過ぎたら全部 .is-read。自動送り（scrollTo）はしない（PLAYBOOK §0-5「スクロールを奪わない」）。
     出典: littleplains.com「出現は透明度だけ・画面から出ると戻る」の考え方（measured/littleplains.md）。PCI 案件 2026-10-17 で追加 */
  var focusGroups = $$("[data-focus]");
  var focusTick = function () {
    if (!focusGroups.length) return;
    var h = vh();
    for (var g = 0; g < focusGroups.length; g++) {
      var grp = focusGroups[g], kids = grp.children; if (!kids.length) continue;
      var gr = grp.getBoundingClientRect(); if (gr.bottom < -h || gr.top > h * 2) continue;
      /* 読み位置は CSS の --focus-line（既定 0.45）。SP で上にイラストの帯を固定するときは帯の下に下げる（PCI デザイン案 2026-10-24） */
      var lf = parseFloat(getComputedStyle(grp).getPropertyValue("--focus-line")) || 0.45, line = h * lf;
      var active = -1, done, host = grp.closest("section") || grp;
      if (grp.hasAttribute("data-focus-pin") && getComputedStyle(host).getPropertyValue("--pin").trim() === "1") {
        /* 章ごと画面に固定する型（[data-focus-pin] ＋ 章の CSS --pin: 1。PCI デザイン案 2026-10-24）: 段落は動かないので、章の送り（章の高さ − 画面の高さ）を段落数で等分して読み位置を決める */
        var hr = host.getBoundingClientRect(), span = hr.height - h - (parseFloat(host.getAttribute("data-pin-tail")) || 0) * h, pp = span > 0 ? -hr.top / span : 0;   /* data-pin-tail ＝ 最後に足した送り（画面の高さに対する割合）は読み位置に数えない */
        active = pp < 0 ? -1 : Math.min(kids.length - 1, Math.floor(pp * kids.length)); done = pp >= 1;
      } else {
        for (var i = 0; i < kids.length; i++) { if (kids[i].getBoundingClientRect().top <= line) active = i; else break; }
        done = kids[kids.length - 1].getBoundingClientRect().bottom < line;
      }
      for (var k = 0; k < kids.length; k++) {
        var f = !done && k === active, r = done || k < active;
        if (kids[k].classList.contains("is-focus") !== f) kids[k].classList.toggle("is-focus", f);
        if (kids[k].classList.contains("is-read") !== r) kids[k].classList.toggle("is-read", r);
      }
      /* [data-scenes]（段落ごとの場面番号）があれば、読み位置の段落の場面を章の data-scene に書く（左のイラストが場面を切り替える）。読み始める前は 0、読み終えたら最後の場面 */
      var sc = grp.getAttribute("data-scenes");
      if (sc) { var arr = sc.split(","), s = done ? arr[arr.length - 1] : (active >= 0 ? arr[Math.min(active, arr.length - 1)] : "0"); if (host.getAttribute("data-scene") !== s) host.setAttribute("data-scene", s); }
    }
  };
  if (reduced) { focusGroups.forEach(function (g) { Array.prototype.forEach.call(g.children, function (k) { k.classList.add("is-read"); }); var sc = g.getAttribute("data-scenes"), host = g.closest("section"); if (sc && host) { var arr = sc.split(","); host.setAttribute("data-scene", arr[arr.length - 1]); } }); focusGroups = []; }

  /* スクロールの通過量 --p（0〜1、0.01 刻み。変化が無ければ DOM に触らない）。
     要素の高さが画面より大きいとき、上端が画面の上端に着いた所を 0、下端が画面の下端に着いた所を 1 とする。低いときは上端が画面の下端 → 40% の高さで 0 → 1（sticky ＋ travel の進行度。PLAYBOOK §6「進行度は距離で」）。
     PCI 案件 2026-10-17 で追加（visual-finale の枠が開く動き） */
  var progEls = $$("[data-progress]"), progLast = [];
  var progressTick = function () {
    if (!progEls.length) return;
    var h = vh();
    for (var i = 0; i < progEls.length; i++) {
      var el = progEls[i], r = el.getBoundingClientRect();
      if (r.bottom < -h || r.top > h * 2) continue;
      var travel = r.height - h;
      /* 画面より低い要素: 上端が画面の下端に着いた所を 0、画面の 40% の高さまで上がった所を 1（ティザーの地が白 → 灰に変わる。2026-10-17） */
      var p = travel > 0 ? -r.top / travel : (h - r.top) / (h * 0.6);
      p = Math.round(Math.max(0, Math.min(1, p)) * 100) / 100;
      if (progLast[i] !== p) { progLast[i] = p; el.style.setProperty("--p", String(p)); }
    }
  };
  if (reduced) { progEls.forEach(function (el) { el.style.setProperty("--p", "1"); }); progEls = []; }

  /* リベール: rect スイープ（IO は clip-path の要素を永久に拾わないことがある） */
  var targets = $$("[data-reveal]");
  var pending = targets.slice();
  var reveal = function (el) { el.classList.add("is-inview"); };
  var sweep = function (force) {
    if (!pending.length) return;
    var h = vh(), next = [];
    for (var i = 0; i < pending.length; i++) {
      var el = pending[i], r = el.getBoundingClientRect();
      var kind = el.getAttribute("data-reveal");
      var line = (el.classList.contains("eyebrow--glint") || kind === "mask" || kind === "lines" || el.hasAttribute("data-count")) ? 1.0 : 0.98;   /* 62 / 88 → 92 / 96 → 100 / 98（2026-10-17 PCI「遅延して見える」「動き出しがまだ遅い」: 画面に入った瞬間に始める） */
      var inview = r.bottom > 0 && r.top < h * (force ? 1 : line);
      if (inview) reveal(el); else next.push(el);
    }
    pending = next;
  };
  if (reduced) { targets.forEach(function (t) { t.classList.add("is-inview"); }); pending = []; }

  /* カウントアップ（固定幅マス。桁もカンマも単位も横に動かない） */
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  safe("count-up", function () {
    var nums = $$("[data-count]"); if (!nums.length) return;
    var DUR = 1800, ease = function (t) { return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); };
    var measure = function (el) {
      var probe = document.createElement("span"); probe.style.cssText = "visibility:hidden;position:absolute;white-space:pre;letter-spacing:0";
      el.appendChild(probe); var fs = parseFloat(getComputedStyle(el).fontSize) || 16, dw = 0;
      for (var d = 0; d < 10; d++) { probe.textContent = String(d); dw = Math.max(dw, probe.getBoundingClientRect().width); }
      probe.textContent = ","; var cw = probe.getBoundingClientRect().width; el.removeChild(probe);
      return { d: dw / fs, c: cw / fs };
    };
    var apply = function (st) { var w = measure(st.el); st.cells.forEach(function (c) { c.style.width = (c.getAttribute("data-d") ? w.d : w.c).toFixed(3) + "em"; }); };
    var build = function (el) {
      var target = +el.getAttribute("data-count") || 0, fin = fmt(target), cells = [];
      el.textContent = ""; el.setAttribute("aria-label", fin);
      for (var k = 0; k < fin.length; k++) { var c = document.createElement("span"); c.className = "num__c"; c.setAttribute("aria-hidden", "true"); if (fin[k] >= "0" && fin[k] <= "9") c.setAttribute("data-d", "1"); c.textContent = fin[k]; el.appendChild(c); cells.push(c); }
      var st = { el: el, target: target, cells: cells }; apply(st); return st;
    };
    var show = function (st, v) { var s = fmt(v), n = st.cells.length; for (var i = 0; i < n; i++) { var si = s.length - (n - i); st.cells[i].textContent = si >= 0 ? s[si] : ""; } };
    var run = function (st) { var t0 = null; show(st, 0); var step = function (now) { if (t0 === null) t0 = now; var k = ease(Math.min(1, (now - t0) / DUR)); show(st, st.target * k); if (k < 1) requestAnimationFrame(step); else show(st, st.target); }; requestAnimationFrame(step); };
    var states = nums.map(build);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { states.forEach(apply); });
    if (reduced || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) { entries.forEach(function (e) { if (!e.isIntersecting) return; io.unobserve(e.target); var st = states[nums.indexOf(e.target)]; setTimeout(function () { run(st); }, 150); }); }, { threshold: 0.62 });
    nums.forEach(function (n) { io.observe(n); });
  });

  /* ナビの現在地 */
  safe("nav-active", function () {
    var links = $$("[data-nav-active] a[href^='#']"); if (!links.length || !("IntersectionObserver" in window)) return;
    var map = {};
    /* href が「#」だけ（遷移先未定の項目）は飛ばす。querySelector('#') が例外を投げ、ナビ全体の現在地が死んでいた（CUOLEGA 新卒 2026-10-18） */
    links.forEach(function (a) { var h = a.getAttribute("href") || ""; if (h.length < 2) return; var t = null; try { t = document.querySelector(h); } catch (e) { /* 不正な id */ } if (t) map[t.id] = a; });
    var io = new IntersectionObserver(function (entries) { entries.forEach(function (e) { var a = map[e.target.id]; if (a) a.classList.toggle("is-active", e.isIntersecting); }); }, { rootMargin: "-40% 0px -55% 0px" });
    Object.keys(map).forEach(function (id) { io.observe(document.getElementById(id)); });
  });

  /* ヘッダー（2 段階: 全幅 → 浮くピル） */
  var header = document.querySelector("[data-header]");
  var hideHdr = !!(header && header.hasAttribute("data-header-hide")), lastHdrY = window.scrollY || 0, downAcc = 0;
  var headerTick = function (y) {
    if (!header) return;
    header.classList.toggle("is-scrolled", y > 24);
    if (!hideHdr) return;
    var dy = y - lastHdrY; lastHdrY = y;
    if (document.body.classList.contains("menu-open") || y <= 24) { header.classList.remove("is-hidden"); downAcc = 0; return; }
    if (dy > 0) { downAcc += dy; if (downAcc > 120) header.classList.add("is-hidden"); }
    else if (dy < -6) { header.classList.remove("is-hidden"); downAcc = 0; }
  };

  /* to-top / SP 固定 CTA */
  var toTop = document.querySelector("[data-totop]"), spCta = document.querySelector("[data-sp-cta]"), hero = document.querySelector("[data-hero]");
  var darks = $$(".sec--dark, .site-footer, [data-dark], [data-invert]");
  var floatTick = function () {
    var passed = hero ? hero.getBoundingClientRect().bottom < 0 : (window.scrollY > vh() * 0.8);
    if (toTop) {
      toTop.classList.toggle("is-shown", passed);
      var br = toTop.getBoundingClientRect(), cy = br.top + br.height / 2, onDark = false;
      for (var i = 0; i < darks.length; i++) { var d = darks[i].getBoundingClientRect(); if (cy > d.top && cy < d.bottom) { onDark = true; break; } }
      toTop.classList.toggle("on-dark", onDark);
    }
    if (spCta) spCta.classList.toggle("is-shown", passed);
  };

  /* 動画: 画面に近づいてから読み込み・再生 */
  safe("video", function () {
    var vids = $$("video[data-src-pc]").filter(function (v) { return !v.closest("[data-cycle]"); }); if (!vids.length) return;   /* 切り替わる映像（[data-cycle]）は下の cycle が受け持つ */
    var mq = window.matchMedia("(max-width: 960px)");
    /* 大きな画面（描く幅 × 画素密度が 2200px を超える PC。Retina・5K）は data-src-xl があればそちら（PCI 終景の 4K。2026-10-24「Mac のデスクトップの壁紙くらい鮮明に」） */
    var big = function () { return !mq.matches && window.innerWidth * (window.devicePixelRatio || 1) > 2200; };
    var pick = function (v, kind) { if (kind === "src" && big() && v.getAttribute("data-src-xl")) return v.getAttribute("data-src-xl"); return v.getAttribute("data-" + kind + "-" + (mq.matches && v.getAttribute("data-" + kind + "-sp") ? "sp" : "pc")); };
    var visible = new Map();
    var apply = function (v) {
      var poster = pick(v, "poster"); if (poster) v.poster = poster;
      if (reduced || !visible.get(v)) { if (!v.paused) v.pause(); return; }
      var src = pick(v, "src"); if (v.getAttribute("src") !== src) { v.src = src; v.load(); }
      /* 再生速度（data-rate。素材の動きが遅すぎて止まって見えるとき。PCI 終景 2026-10-24「ゆっくり過ぎて止まっているように見える」）。load() で戻るので毎回入れる */
      var rate = parseFloat(v.getAttribute("data-rate")); if (rate > 0) { v.defaultPlaybackRate = rate; v.playbackRate = rate; }
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    };
    vids.forEach(function (v) { visible.set(v, false); var poster = pick(v, "poster"); if (poster) v.poster = poster; });
    if ("IntersectionObserver" in window) { var io = new IntersectionObserver(function (ents) { ents.forEach(function (e) { visible.set(e.target, e.isIntersecting); apply(e.target); }); }, { rootMargin: "200px 0px" }); vids.forEach(function (v) { io.observe(v); }); }
    else vids.forEach(function (v) { visible.set(v, true); apply(v); });
    var onMq = function () { vids.forEach(apply); };
    if (mq.addEventListener) mq.addEventListener("change", onMq); else if (mq.addListener) mq.addListener(onMq);
  });

  /* 切り替わる映像（[data-cycle]＝1 場面の ms）: 最初の場面だけ先に読み、次の場面は切り替えの 3s 前から読み込んで再生、opacity の重なりで切り替える（CSS が 2.4s）。
     画面から外れたら止め、戻れば再開。動きを減らす設定では最初の場面の poster のまま（PCI デザイン案の FV 2026-10-24） */
  safe("cycle", function () {
    var boxes = $$("[data-cycle]"); if (!boxes.length) return;
    var mq = window.matchMedia("(max-width: 960px)");
    var start = function (v) {
      var s = v.getAttribute(mq.matches && v.getAttribute("data-src-sp") ? "data-src-sp" : "data-src-pc");
      if (v.getAttribute("src") !== s) { v.src = s; v.load(); }
      var r = parseFloat(v.getAttribute("data-rate")); if (r > 0) { v.defaultPlaybackRate = r; v.playbackRate = r; }
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    };
    boxes.forEach(function (box) {
      var vids = $$("video", box); if (!vids.length) return;
      var hold = parseFloat(box.getAttribute("data-cycle")) || 9000, i = 0, visible = true;
      vids.forEach(function (v, k) { v.classList.toggle("is-on", k === 0); });
      if (reduced) return;
      start(vids[0]);
      if (vids.length > 1) {
        var prep = function () {
          if (!visible || document.hidden) { setTimeout(prep, 1000); return; }
          var cur = vids[i], nx = vids[(i + 1) % vids.length];
          start(nx);
          setTimeout(function () {
            nx.classList.add("is-on"); cur.classList.remove("is-on"); i = (i + 1) % vids.length;
            setTimeout(function () { if (!cur.classList.contains("is-on")) cur.pause(); }, 2600);
            setTimeout(prep, Math.max(1000, hold - 3000));
          }, 3000);
        };
        setTimeout(prep, Math.max(1000, hold - 3000));
      }
      if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { es.forEach(function (e) { visible = e.isIntersecting; vids.forEach(function (v) { if (!visible) v.pause(); else if (v.classList.contains("is-on") && v.getAttribute("src")) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } }); }); }).observe(box.closest("section") || box);
    });
  });

  /* カーソル追従（[data-parallax] に --px / --py ＝ −1〜1 を書く）。マウスでは位置を 0.05 ずつ追い（約 1.3s で落ち着く）、タッチ端末ではゆっくり自分で漂う。
     参考 weareuprising.com/oropress の「カーソルでカメラがゆっくり向きを変える」を、映像の面の小さな平行移動で置き換える。動きを減らす設定では動かさない */
  safe("parallax", function () {
    var els = $$("[data-parallax]"); if (!els.length || reduced) return;
    var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    var tx = 0, ty = 0, cx = 0, cy = 0;
    if (fine) window.addEventListener("pointermove", function (e) { tx = e.clientX / window.innerWidth * 2 - 1; ty = e.clientY / vh() * 2 - 1; }, { passive: true });
    var step = function (t) {
      if (!fine) { tx = Math.sin(t / 4200) * 0.6; ty = Math.cos(t / 5600) * 0.4; }
      cx += (tx - cx) * 0.05; cy += (ty - cy) * 0.05;
      for (var k = 0; k < els.length; k++) { if (els[k].getBoundingClientRect().bottom > 0) { els[k].style.setProperty("--px", cx.toFixed(4)); els[k].style.setProperty("--py", cy.toFixed(4)); } }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  /* 常駐ループ ＋ 保険 */
  var started = false;
  var loop = function () { var y = window.scrollY || 0; safe("sweep", function () { sweep(false); }); safe("header", function () { headerTick(y); }); safe("float", floatTick); safe("focus", focusTick); safe("progress", progressTick); requestAnimationFrame(loop); };
  var start = function () { if (started) return; started = true; html.classList.add("is-armed"); requestAnimationFrame(loop); };
  safe("boot", function () {
    requestAnimationFrame(function () { requestAnimationFrame(start); });
    setTimeout(start, 90);
    window.addEventListener("scroll", function () { safe("float", floatTick); safe("header", function () { headerTick(window.scrollY || 0); }); safe("sweep", function () { sweep(false); }); safe("focus", focusTick); safe("progress", progressTick); }, { passive: true });
    safe("focus0", focusTick); safe("progress0", progressTick);
    setInterval(function () { safe("sweep-timer", function () { sweep(false); }); }, 1200);
    setTimeout(function () { safe("force3s", function () { sweep(true); }); }, 3000);
    setTimeout(function () { safe("static8s", function () { sweep(true); if (!html.classList.contains("is-armed")) html.classList.add("is-static"); }); }, 8000);
  });
})();
