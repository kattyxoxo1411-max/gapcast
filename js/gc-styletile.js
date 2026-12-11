// Style tile: every token, type style, currency style, carton variant, money object and treatment in one page.
// Works from disk (file://). The contrast table and the ₹ glyph check are computed here, from the real tokens.
(function () {
  "use strict";
  const GC = window.GC;
  const { el, art } = GC;
  const F = GC.fmt;
  const gsap = window.gsap;

  const TOKENS = [
    ["forest", "Stage background · Dashboard ink"], ["mint", "Positive cash · highlights · outlines on dark"],
    ["paper", "Dashboard background · paper stock · type on dark"], ["paper-shade", "Carton body · secondary surfaces"],
    ["sage", "Secondary text · hairlines · coin edges (paper only)"], ["slate", "Deep surfaces · shadows"],
    ["ember", "Carton tape · CTA accents · active states"], ["alert", "Shortfall / negative cash gap only"],
    ["alert-press", "Pressed state of alert only"],
  ];
  const tokenHex = (name) => getComputedStyle(document.documentElement).getPropertyValue("--" + name).trim();

  function section(n, title, lede) {
    const body = el("div", { cls: "st-body" });
    const s = el("section", { cls: "st-sec", attrs: { "aria-labelledby": "st-h" + n } },
      el("div", { cls: "st-head" },
        el("span", { cls: "st-n num", text: F.pad2(n) }),
        el("h2", { cls: "st-h serif", text: title, attrs: { id: "st-h" + n } }),
        lede ? el("p", { cls: "st-lede2", text: lede }) : null),
      body);
    document.getElementById("st").append(s);
    return body;
  }

  // ------------------------------------------------------------------ 01 tokens
  function tokens() {
    const b = section(1, "Tokens", "Nine colours and nothing else. Opacity steps and gradients between tokens are allowed; new hues are not.");
    const grid = el("div", { cls: "sw-grid" });
    TOKENS.forEach(([name, role]) => {
      grid.append(el("div", { cls: "sw" },
        el("div", { cls: "sw-chip sw-" + name }),
        el("div", { cls: "sw-name", text: "--" + name }),
        el("div", { cls: "sw-hex num", text: tokenHex(name).toUpperCase() }),
        el("div", { cls: "sw-role", text: role })));
    });
    const dist = el("div", { cls: "dist", attrs: { role: "img", "aria-label": "Colour distribution: about 60% forest or paper, 30% mint, sage or slate, 10% ember or alert" } },
      el("span", { cls: "dist-a", text: "60% forest / paper" }), el("span", { cls: "dist-b", text: "30% mint / sage / slate" }), el("span", { cls: "dist-c", text: "10%" }));
    b.append(grid, el("p", { cls: "st-cap", text: "Distribution per frame" }), dist);
  }

  // ------------------------------------------------------------------ 02 type
  function type(d) {
    const b = section(2, "Type", "Display: Instrument Serif. Interface: Inter Tight. Numerals: IBM Plex Mono, tabular. All self-hosted, with licences.");
    const low = d.summary.lowest, lowWeek = d.weeks[low.week - 1];
    const rows = [
      ["Display 160", "t-d160 serif", "See the gap."],
      ["Display 112", "t-d112 serif", "Claim the cash."],
      ["Display 72 italic", "t-d72 serif is-italic", "Profitable on paper."],
      ["Display 48", "t-d48 serif", "Cash goes " + F.inrLakh(-low.amount) + " short in the week of " + F.dayMonthLong(lowWeek.start) + "."],
      ["Interface 28 · 600", "t-i28", "Suppliers owe you, ranked, with the bills behind each claim."],
      ["Interface 22 · 500", "t-i22", "Code does the maths. The owner decides and hits send."],
      ["Interface 16 · 600 caps", "t-cap", "Money suppliers owe · 13-week cash forecast"],
    ];
    const list = el("div", { cls: "ty-list" });
    rows.forEach(([k, cls, text]) => list.append(el("div", { cls: "ty-row" }, el("span", { cls: "ty-k num", text: k }), el("span", { cls: "ty-v " + cls, text }))));
    const tab = el("div", { cls: "ty-tab num", attrs: { "aria-label": "Tabular numerals: closing cash by week" } },
      d.weeks.slice(0, 7).map((w) => el("div", { cls: "ty-tr" }, el("span", { text: w.label }), el("span", { cls: w.closing < 0 ? "is-neg" : "", text: F.inr(w.closing) }))));
    b.append(list, el("p", { cls: "st-cap", text: "Numerals 22 · IBM Plex Mono · tabular, so columns line up" }), tab);
  }

  // ------------------------------------------------------------------ 03 currency
  function currency(d) {
    const b = section(3, "Currency typography", "INR leads (about 70%), with Indian grouping and lakh wording. Other currencies are texture only: symbols and codes, never amounts.");
    const low = d.summary.lowest;
    const hero = el("div", { cls: "cu-hero" },
      el("div", { cls: "cu-big num", text: F.inr(low.amount) }),
      el("div", { cls: "shortfall-tag cu-tag" }, art.alertMark(22), el("span", { text: "Shortfall · week of " + d.weeks[low.week - 1].label })));
    const strip = el("div", { cls: "cu-strip on-dark" },
      el("div", {}, el("div", { cls: "cu-k", text: "Suppliers owe you" }), el("div", { cls: "cu-v num", text: F.inr(d.totals.owed) })),
      el("div", {}, el("div", { cls: "cu-k", text: "Top 3 claims" }), el("div", { cls: "cu-v num", text: F.inr(d.totals.top3) })),
      el("div", {}, el("div", { cls: "cu-k", text: "Headline form" }), el("div", { cls: "cu-v serif", text: F.inrLakh(-low.amount) })),
      el("div", {}, el("div", { cls: "cu-k", text: "Axis form" }), el("div", { cls: "cu-v cu-axis num", text: [d.opening_balance, 0, low.amount].map(F.axis).join("  ") })));
    const grouping = el("div", { cls: "cu-group num" },
      [d.opening_balance, d.big_payments[0] ? d.big_payments[0].amount : d.totals.owed, d.weeks[12].closing_if_top3, d.summary.lowest_if_top3.amount]
        .map((v) => el("span", { text: F.inr(v) })));
    const other = el("div", { cls: "cu-other serif", attrs: { "aria-label": "Supporting currency texture" } },
      ["$ USD", "€ EUR", "£ GBP", "¥ JPY", "AED"].map((t) => el("span", { text: t })));
    b.append(hero, strip, el("p", { cls: "st-cap", text: "Indian grouping (from demo.json)" }), grouping,
      el("p", { cls: "st-cap", text: "Supporting texture: symbols and codes only" }), other);
  }

  // ------------------------------------------------------------------ 04 ₹ glyph check
  function glyphCheck() {
    const b = section(4, "₹ glyph, verified", "Measured live in this browser: a face has its own ₹ if the sign keeps the same width whichever fallback follows it.");
    const ctx = document.createElement("canvas").getContext("2d");
    const width = (stack) => { ctx.font = stack; return ctx.measureText("₹").width; };
    const cases = [
      ["Instrument Serif 400", "400 64px 'Instrument Serif'", false],
      ["Display stack (GC Rupee → Instrument Serif)", "400 64px 'GC Rupee', 'Instrument Serif'", true],
      ["Inter Tight 400", "400 64px 'Inter Tight'", true], ["Inter Tight 500", "500 64px 'Inter Tight'", true], ["Inter Tight 600", "600 64px 'Inter Tight'", true],
      ["IBM Plex Mono 400", "400 64px 'IBM Plex Mono'", true], ["IBM Plex Mono 500", "500 64px 'IBM Plex Mono'", true], ["IBM Plex Mono 600", "600 64px 'IBM Plex Mono'", true],
    ];
    const tbl = el("table", { cls: "gl-tbl" },
      el("thead", {}, el("tr", {}, ["Face", "Sample", "Own ₹ glyph", "Used for money?"].map((t) => el("th", { text: t, attrs: { scope: "col" } })))));
    const tb = el("tbody");
    let allOk = true;
    cases.forEach(([name, font, usedForMoney]) => {
      const a = width(font + ", 'IBM Plex Mono'"), c = width(font + ", 'Inter Tight'");
      const own = Math.abs(a - c) < 0.01;
      const ok = own || !usedForMoney;
      if (!ok) allOk = false;
      const sample = el("span", { cls: "gl-sample", text: "₹" });
      sample.style.font = font;
      tb.append(el("tr", { cls: ok ? "" : "is-fail" },
        el("td", { text: name }), el("td", {}, sample),
        el("td", { text: own ? "Yes" : "No" }),
        el("td", { text: usedForMoney ? (own ? "Yes · PASS" : "FAIL") : "No: ₹ comes from GC Rupee (Inter Tight)" })));
    });
    tbl.append(tb);
    document.documentElement.dataset.rupee = allOk ? "pass" : "fail";
    b.append(tbl, el("p", { cls: "st-verdict" + (allOk ? "" : " is-fail"), text: allOk ? "PASS: every face that shows money has its own ₹; the serif borrows Inter Tight's through GC Rupee. No system font is ever used." : "FAIL: a money face is missing ₹." }));
  }

  // ------------------------------------------------------------------ 05 cartons
  function cartons() {
    const b = section(5, "Cartons", "Each feature is a carton: paper-shade body, sage folds, ember tape, a front label with its number. Click one to open or close it. The dashboard uses variant " + GC.CONFIG.cartonVariant + " (set cartonVariant in gc-core.js).");
    const row = (onDark) => {
      const wrap = el("div", { cls: "ct-row" + (onDark ? " on-dark ct-row-dark" : "") });
      [["A", "Flat front view"], ["B", "Subtle isometric"]].forEach(([v, label]) => {
        [false, true].forEach((open) => {
          const c = art.carton({ variant: v, id: "01", name: "Cash forecast", sub: "13 weeks" });
          c.setOpen(open ? 1 : 0);
          let state = open ? 1 : 0;
          const btn = el("button", { cls: "ct-demo", attrs: { type: "button", "aria-pressed": String(open), "aria-label": "Variant " + v + ", " + (open ? "open" : "closed") + ". Toggle." } }, c.root);
          btn.addEventListener("click", () => {
            const to = state ? 0 : 1;
            btn.setAttribute("aria-pressed", String(!!to));
            const o = { p: state };
            if (!GC.motion.on) { c.setOpen(to); state = to; return; }
            gsap.to(o, { p: to, duration: 0.6, ease: to ? "power3.out" : "power2.inOut", onUpdate: () => c.setOpen(o.p), onComplete: () => { state = to; } });
          });
          wrap.append(el("figure", { cls: "ct-fig" }, btn, el("figcaption", { text: v + " · " + label + " · " + (open ? "open" : "closed") })));
        });
      });
      return wrap;
    };
    b.append(row(false), row(true));
  }

  // ------------------------------------------------------------------ 06 money objects
  function paintCanvas(kind, spec, scale) {
    const { w, h } = GC.money.size(kind);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const c = el("canvas", { cls: "mo-c", attrs: { width: Math.ceil(w * scale * dpr) + 4, height: Math.ceil(h * scale * dpr) + 4, "aria-hidden": "true" } });
    c.style.width = (w * scale + 4 / dpr) + "px";
    const ctx = c.getContext("2d");
    ctx.translate(2, 2); ctx.scale(scale * dpr, scale * dpr);
    GC.money.paint(ctx, kind, spec);
    return c;
  }
  function moneyObjects(d) {
    const b = section(6, "Money layer objects", "Original, generic designs: guilloche linework, numerals and codes. No real banknote art, portraits, emblems or serial numbers. Paperwork figures come from demo.json.");
    const grp = (title, nodes) => el("div", { cls: "mo-grp" }, el("h3", { cls: "mo-h", text: title }), el("div", { cls: "mo-row" }, nodes));
    const N = GC.money.noteSpec;
    b.append(
      grp("Cash bundles", [paintCanvas("bundle", N(0, "paper"), 1.25), paintCanvas("bundle", N(1, "mint"), 1.25)]),
      grp("Loose notes", [0, 1, 6, 2, 5].map((i, k) => paintCanvas("note", N(i, k % 2 ? "mint" : "paper"), 1.1))),
      grp("Coins", [0, 1, 2, 3, 4].map((i) => paintCanvas("coin", N(i), 1.4))),
      grp("Paperwork", GC.money.paperSpecs(d).map((s) => paintCanvas("paper", s, 1.15))));
    // Live depth demo: FAR / MID / NEAR drifting on the Stage background.
    const box = el("div", { cls: "mo-live on-dark" });
    const canvas = el("canvas", { cls: "money-canvas", attrs: { "aria-hidden": "true" } });
    const label = el("div", { cls: "mo-live-l" }, el("span", { text: "Live: far · mid · near (near blur is pre-rendered)" }));
    box.append(canvas, label);
    b.append(box);
    requestAnimationFrame(() => {
      const r = box.getBoundingClientRect();
      const layer = new GC.money.MoneyLayer({ canvas, d, seed: 7, max: GC.lowPower ? 18 : 28, width: r.width, height: r.height,
        avoid: () => [{ x: 16, y: r.height - 56, w: 520, h: 44 }] });
      layer.resize(r.width, r.height, window.devicePixelRatio || 1);
      layer.settle(3);
      layer.start();
    });
  }

  // ------------------------------------------------------------------ 07 kinetic headline
  function kinetic(d) {
    const b = section(7, "Kinetic headline", "Letter-split reveal with a tracking and weight shift. One hero motion per view; numbers never wobble.");
    const low = d.summary.lowest;
    const band = el("div", { cls: "kn-band on-dark" });
    const line1 = el("div", { cls: "kn-1 serif", text: "Cash goes" });
    const line2 = el("div", { cls: "kn-2 num", text: F.inrLakh(-low.amount).replace(" lakh", "") });
    const line3 = el("div", { cls: "kn-3 serif is-italic", text: "lakh short." });
    const replay = el("button", { cls: "btn-dark", text: "Replay", attrs: { type: "button" } });
    band.append(line1, el("div", { cls: "kn-row" }, line2, line3), replay);
    b.append(band);
    let tl = null;
    const play = () => {
      if (tl) tl.kill();
      gsap.set([line1, line2, line3], { clearProps: "all" });
      if (!GC.motion.on) return;
      const s1 = new window.SplitText(line1, { type: "chars" });
      const s3 = new window.SplitText(line3, { type: "chars" });
      tl = gsap.timeline();
      tl.from(s1.chars, { yPercent: 110, opacity: 0, duration: 0.7, ease: "expo.out", stagger: 0.03 })
        .from(line2, { scale: 0.86, opacity: 0, letterSpacing: "0.2em", duration: 0.9, ease: "expo.out" }, 0.25)
        .from(s3.chars, { yPercent: 100, opacity: 0, duration: 0.6, ease: "expo.out", stagger: 0.025 }, 0.55);
    };
    replay.addEventListener("click", play);
    new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { play(); io.disconnect(); } }, { threshold: 0.5 }).observe(band);
  }

  // ------------------------------------------------------------------ 08 scroll demo
  function scrollDemo(d) {
    const b = section(8, "Scroll interaction", "Scroll inside the box: the number counts in integer rupees (Indian grouping throughout) and the line reveals. It always ends on the exact figure.");
    const box = el("div", { cls: "sc-box", attrs: { tabindex: "0", "aria-label": "Scroll demo" } });
    const stick = el("div", { cls: "sc-stick" });
    const k = el("div", { cls: "sc-k", text: "Suppliers owe you" });
    const v = el("div", { cls: "sc-v num", text: F.inr(d.totals.owed) });
    const bar = el("div", { cls: "sc-bar" });
    const words = "Ranked by amount, then oldest first. Every claim shows its bills.".split(" ").map((w) => el("span", { cls: "sc-w", text: w + " " }));
    stick.append(k, v, bar, el("p", { cls: "sc-line" }, words));
    const inner = el("div", { cls: "sc-inner" }, stick, el("div", { cls: "sc-space", text: "Keep scrolling ↓" }));
    box.append(inner);
    b.append(box);
    const total = d.totals.owed;
    const apply = (p) => {
      v.textContent = F.inr(p >= 1 ? total : Math.round(total * p)); // display interpolation only; ends exact
      bar.style.transform = "scaleX(" + p.toFixed(3) + ")";
      words.forEach((w, i) => { w.style.opacity = (GC.clamp(p * words.length * 1.3 - i, 0, 1) * 0.85 + 0.15).toFixed(2); });
    };
    if (window.ScrollTrigger) {
      gsap.registerPlugin(window.ScrollTrigger);
      window.ScrollTrigger.create({ scroller: box, trigger: inner, start: "top top", end: "bottom bottom", onUpdate: (st) => apply(GC.motion.on ? st.progress : 1) });
      apply(GC.motion.on ? 0 : 1);
    } else apply(1);
    GC.motion.onChange((on) => { if (!on) apply(1); });
  }

  // ------------------------------------------------------------------ 09 contrast (computed)
  function contrast() {
    const b = section(9, "Contrast, computed", "Ratios are calculated here with the WCAG formula from the live token values (opacity blended onto the background). AA: 4.5 normal text, 3 large text and meaningful UI.");
    const H = (n) => GC.color.hex(tokenHex(n));
    const pairs = [
      ["paper", 1, "forest", "Stage body text, headlines", "text"],
      ["paper", 0.7, "forest", "Stage secondary text", "text"],
      ["mint", 1, "forest", "Stage highlights, positive cash", "text"],
      ["forest", 1, "paper", "Dashboard ink", "text"],
      ["sage", 1, "paper", "Dashboard secondary text", "text"],
      ["forest", 1, "paper-shade", "Carton labels", "text"],
      ["sage", 1, "paper-shade", "Carton small print", "text"],
      ["forest", 1, "mint", "Top-3 rows, mint chips", "text"],
      ["paper", 1, "slate", "Deep surfaces", "text"],
      ["forest", 1, "ember", "Text on ember: large or bold only", "large"],
      ["paper", 1, "ember", "Tape labels: large or bold only", "large"],
      ["ember", 1, "forest", "Ember on Stage: large only (stamps)", "large"],
      ["alert", 1, "paper", "Alert as text: large or bold only", "large"],
      ["alert", 1, "forest", "Alert hatch on Stage: supplementary; the paper zero line (11:1) and the \u201cShortfall\u201d label carry the meaning", "supp"],
      ["ember", 1, "paper", "Focus accent, tape (non-text)", "ui"],
      ["sage", 1, "forest", "NOT USED: invisible on forest", "never"],
      ["slate", 1, "forest", "NOT USED: invisible on forest", "never"],
      ["ember", 1, "paper", "NOT USED as body text on paper", "never"],
      ["alert", 1, "forest", "NOT USED as text (never red text on forest)", "never"],
    ];
    const tbl = el("table", { cls: "co-tbl" }, el("thead", {}, el("tr", {}, ["Foreground", "Background", "Ratio", "Rule", "Verdict", "Used for"].map((t) => el("th", { text: t, attrs: { scope: "col" } })))));
    const tb = el("tbody");
    let failures = 0, notes = 0;
    pairs.forEach(([fg, a, bg, use, kind]) => {
      const bgc = H(bg), fgc = a < 1 ? GC.color.blend(H(fg), bgc, a) : H(fg);
      const r = GC.color.ratio(fgc, bgc);
      const need = kind === "text" ? 4.5 : kind === "large" || kind === "ui" || kind === "supp" ? 3 : 0;
      const meets = r >= need;
      const pass = kind === "never" || kind === "supp" ? true : meets;
      if (!pass) failures++;
      if (kind === "supp" && !meets) notes++;
      const verdict = kind === "never" ? "Rule: not used" : kind === "supp" && !meets ? "BELOW 3:1 \u00b7 supplementary only" : pass ? (kind === "text" ? "PASS AA" : kind === "large" ? "PASS AA large" : "PASS 3:1 UI") : "FAIL";
      const sw = el("span", { cls: "co-sw" }, el("span", { text: "Aa" }));
      sw.style.color = "rgb(" + fgc.join(" ") + ")"; sw.style.background = "rgb(" + bgc.join(" ") + ")";
      tb.append(el("tr", { cls: pass ? "" : "is-fail" },
        el("td", {}, sw, el("span", { text: " --" + fg + (a < 1 ? " " + Math.round(a * 100) + "%" : "") })),
        el("td", { text: "--" + bg }), el("td", { cls: "num", text: r.toFixed(2) + ":1" }),
        el("td", { text: kind === "text" ? "4.5" : kind === "never" ? "n/a" : "3.0" }),
        el("td", { text: verdict }), el("td", { text: use })));
    });
    tbl.append(tb);
    document.documentElement.dataset.contrast = failures ? "fail" : "pass";
    document.documentElement.dataset.contrastNotes = String(notes);
    b.append(tbl, el("p", { cls: "st-verdict" + (failures ? " is-fail" : ""), text: failures ? failures + " pair(s) fail." : "PASS: every pair used for text or required UI meets its rule. Pairs that fail are never used that way." + (notes ? " " + notes + " supplementary graphic is below 3:1 and is never the only signal." : "") }));
  }

  // ------------------------------------------------------------------ 10/11 treatments
  function treatments(d) {
    const b = section(10, "Stage and Dashboard treatments", "Dark Stage for the projector (forest, paper type, mint highlight). Light Dashboard for close reading (paper, forest ink). Same tokens, different jobs.");
    const low = d.summary.lowest;
    // Stage sample: a 1920x1080 composition drawn at a third of its size.
    const stage = el("div", { cls: "tr-stage on-dark", attrs: { "aria-label": "Stage treatment sample" } });
    const inner = el("div", { cls: "tr-stage-in" });
    const ch = art.chart(d, { w: 1728, h: 350, theme: "dark" });
    ch.root.classList.add("abs"); ch.root.style.left = "96px"; ch.root.style.top = "316px"; ch.root.style.width = "1728px";
    inner.append(
      GC.place(el("div", { cls: "s-title serif", text: "Next " + d.weeks.length + " weeks" }), { x: 96, y: 96 }),
      GC.place(el("div", { cls: "s-lead serif", text: "Cash goes " + F.inrLakh(-low.amount) + " short in the week of " + F.dayMonthLong(d.weeks[low.week - 1].start) + "." }), { x: 760, y: 110, w: 1060 }),
      ch.root,
      GC.place(el("div", { cls: "sf-card" }, el("div", { cls: "shortfall-tag" }, art.alertMark(26), el("span", { text: "Shortfall · week of " + d.weeks[low.week - 1].label })), el("div", { cls: "sf-num num", text: F.inr(low.amount) })), { x: 96, y: 730 }));
    stage.append(inner);
    // Dashboard sample: a carton row and an open panel slice.
    const dash = el("div", { cls: "tr-dash", attrs: { "aria-label": "Dashboard treatment sample" } });
    const row = el("div", { cls: "tr-cartons" });
    [["01", "Cash forecast"], ["02", "Money owed"], ["03", "What-if"], ["04", "Claim messages"]].forEach(([id, name]) => {
      const c = art.carton({ variant: GC.CONFIG.cartonVariant, id, name });
      row.append(el("div", { cls: "tr-ct" }, c.root));
    });
    const list = el("div", { cls: "tr-list" }, d.claims.slice(0, 3).map((c) => el("div", { cls: "tr-claim" + (c.top3 ? " is-top" : "") },
      el("span", { cls: "num", text: F.pad2(c.rank) }), el("span", { cls: "tr-sup", text: c.supplier }), el("span", { cls: "num tr-amt", text: F.inr(c.amount) }))));
    dash.append(row, el("div", { cls: "tr-panel" },
      el("div", { cls: "tr-tape", text: "02 · Money owed" }),
      el("div", { cls: "tr-head" }, el("span", { cls: "serif tr-big", text: "Suppliers owe you" }), el("span", { cls: "num tr-tot", text: F.inr(d.totals.owed) })), list));
    b.append(el("div", { cls: "tr-grid" }, stage, dash));
    // Scale the stage sample to its box.
    const fit = () => { const s = stage.clientWidth / 1920; inner.style.transform = "scale(" + s + ")"; stage.style.height = Math.round(1080 * s) + "px"; };
    fit();
    window.addEventListener("resize", fit, { passive: true });
  }

  function motionFlag() {
    const flag = document.getElementById("motion-flag");
    const set = (on) => { flag.textContent = on ? "Motion on" : "Motion off (press M)"; flag.classList.add("is-shown"); clearTimeout(set.t); if (on) set.t = setTimeout(() => flag.classList.remove("is-shown"), 1400); };
    GC.motion.onChange(set);
    window.addEventListener("keydown", (e) => { if ((e.key === "m" || e.key === "M") && !e.ctrlKey && !e.metaKey && !e.altKey) GC.motion.toggle(); });
    GC.motion.sync();
    if (!GC.motion.on) set(false);
  }

  function start() {
    const note = document.getElementById("boot-note");
    if (note) note.remove();
    let d;
    try { d = GC.loadDemo(); } catch (e) {
      document.getElementById("st").append(el("p", { cls: "st-verdict is-fail", text: "Demo data failed its check. Run the engine again." }));
      return;
    }
    GC.fontsReady().then(() => {
      tokens(); type(d); currency(d); glyphCheck(); cartons(); moneyObjects(d); kinetic(d); scrollDemo(d); contrast(); treatments(d);
      motionFlag();
      document.documentElement.dataset.ready = "1";
    });
  }
  start();
})();
