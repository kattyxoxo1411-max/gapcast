// GapCast style tile (classic script). A working specimen, computed live from the shipped tokens and fonts:
// colour, type shootout (packs A/B/C), currency glyph check, WCAG contrast table, live cartons + orbit + panel,
// hero type comparison and a dashboard specimen. Works from disk (file://). DOM via createElement/textContent only.
(function () {
  "use strict";
  const GC = window.GC;
  const { el, art } = GC;

  function section(n, title, desc) {
    const s = el("section", { cls: "tile-sec", attrs: { "aria-labelledby": "ts" + n } },
      el("div", { cls: "tile-sec-h" }, el("span", { cls: "tile-sec-n", text: String(n).padStart(2, "0") }),
        el("h2", { cls: "tile-sec-t", attrs: { id: "ts" + n }, text: title }), desc ? el("p", { cls: "tile-sec-d", text: desc }) : null));
    return s;
  }
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const TOKENS = [
    ["void", "Stage background"], ["ink", "Raised dark panels · Dashboard type"], ["pearl", "Dashboard background · light text on dark"],
    ["chrome", "Metallic detailing · hairlines"], ["steel", "Secondary text and hairlines on pearl"], ["cyan", "Live data · primary accent on dark"],
    ["lime", "Positive cash · primary CTA · CLAIM"], ["lilac", "Secondary accent · soft light"], ["violet", "Dashboard active states · buttons · carton tape"],
    ["alert", "Negative cash and shortfall only"],
  ];

  // ------------------------------------------------------------ 01 colour
  function colour() {
    const s = section(1, "Colour", "Ten tokens, nothing else (plus their transparencies). About 70% void, ink and pearl; 20% chrome, steel, lilac and violet; 10% cyan, lime and alert. Never more than two neons prominent in one viewport.");
    const grid = el("div", { cls: "sw-grid" }, TOKENS.map(([t, role]) => {
      const chip = el("div", { cls: "sw-chip" });
      chip.style.background = "var(--" + t + ")";
      return el("div", { cls: "sw-c" }, chip, el("div", { cls: "sw-meta" }, el("span", { cls: "sw-name", text: t }), el("span", { cls: "sw-hex num", text: css("--" + t) }), el("span", { cls: "sw-role", text: role })));
    }));
    const grads = el("div", { cls: "gr-row" }, el("div", { cls: "gr chrome", text: "CHROME · PEARL → CHROME → STEEL → PEARL" }), el("div", { cls: "gr holo", text: "HOLOGRAPHIC · CYAN → LILAC → VIOLET" }));
    const d = GC.loadedDemo;
    const surf = el("div", { cls: "surf-row" },
      el("div", { cls: "surf tile-dark" }, el("span", { cls: "mono-label", text: "Stage surface · void" }), el("span", { cls: "big", text: GC.fmt.inr(d.totals.owed) }), el("span", { cls: "chip chip-lime", text: "CLAIM FIRST" })),
      el("div", { cls: "surf tile-light" }, el("span", { cls: "mono-label", text: "Dashboard surface · pearl" }), el("span", { cls: "big", text: GC.fmt.inr(d.opening_balance) }), el("span", { cls: "chip chip-violet", text: "Claim first" })));
    s.append(grid, grads, surf);
    return s;
  }

  // ------------------------------------------------------------ 02 type shootout
  function shootout() {
    const s = section(2, "Type shootout", "Identical sample content in all three packs, on both surfaces. Pack A ships; B and C are loaded on this page only (fonts/shootout/), never by the app.");
    const packs = [
      ["A", "Chrome Editorial", "Anybody · Instrument Serif · Inter Tight · JetBrains Mono", "Production. Anybody's real width axis gives the kinetic hero; JetBrains Mono's numerals are wide, slashed and calm; the serif carries warmth."],
      ["B", "Hardcore Cyber", "Unbounded · Fraunces · Sora · Space Mono", "Loud and round; Space Mono's numerals feel retro rather than financial, and Unbounded crowds long words."],
      ["C", "Fashion Y2K", "Syne · Bodoni Moda · DM Sans · IBM Plex Mono", "Fashionable, but Bodoni's hairlines break up at small sizes on a projector, and Syne's widths are uneven in numbers."],
    ];
    const sample = (surface) => el("div", { cls: "ts-card " + surface },
      el("div", { cls: "ts-num", text: "1,248,500.00" }),
      el("div", { cls: "ts-ser", text: "See the gap before it happens." }),
      el("div", { cls: "ts-ui", text: "Thirteen weeks of cash, week by week, from the three files a distributor already has. Code does the maths; the owner decides." }),
      el("div", { cls: "ts-lab", text: "Week 02 · Shortfall · Claim first" }));
    packs.forEach(([k, name, faces, verdict]) => {
      const col = el("div", { cls: "ts-col pack-" + k },
        el("div", { cls: "ts-head" }, el("p", {}, el("b", { text: "Pack " + k + " · " + name }), el("br"), el("span", { cls: "mono-label", text: faces })),
          k === "A" ? el("span", { cls: "chip chip-lime", text: "SHIPS" }) : el("span", { cls: "chip", text: "CANDIDATE" })),
        el("div", { cls: "ts-card on-void" }, el("div", { cls: "ts-hero", text: "$€£¥₹" })),
        el("div", { cls: "ts-grid" }, sample("on-void"), sample("on-pearl"), el("p", { cls: "ts-verdict", text: verdict })));
      col.querySelector(".ts-hero").style.fontSize = "18vw";
      s.append(col);
    });
    return s;
  }

  // ------------------------------------------------------------ 03 currency glyph check
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  function hasGlyph(face, ch, weight, style) {
    const w = (fb) => { ctx.font = (style || "normal") + " " + (weight || 400) + " 64px '" + face + "', " + fb; return ctx.measureText(ch).width; };
    return Math.abs(w("monospace") - w("serif")) < 0.01 && Math.abs(w("monospace") - w("cursive")) < 0.01;
  }
  function glyphs() {
    const s = section(3, "Currency glyphs, verified", "Measured live in this browser: a face owns a glyph when its width does not change whichever system fallback follows it. A missing glyph falls back to a verified shipped face (GC Rupee = Inter Tight's rupee sign, GC Mono Rupee = IBM Plex Mono's rupee sign), never a system font and never a tofu box.");
    const faces = [["Anybody", 800, "normal", "var(--f-hero)", "GC Rupee"], ["Instrument Serif", 400, "normal", "var(--f-serif)", "GC Rupee"],
      ["Inter Tight", 500, "normal", "var(--f-ui)", null], ["JetBrains Mono", 500, "normal", "var(--f-mono)", "GC Mono Rupee"]];
    let missing = 0;
    const rows = GC.CURRENCIES.map((c) => {
      const cells = faces.map(([f, w, st, stack, fb]) => {
        const chars = Array.from(c.sym).filter((ch) => /[^A-Za-z]/.test(ch));
        const lacking = chars.filter((ch) => !hasGlyph(f, ch, w, st));
        let status;
        if (!lacking.length) status = el("span", { cls: "ok", text: "own" });
        else if (fb && lacking.every((ch) => hasGlyph(fb, ch, 400))) status = el("span", { cls: "fb", text: "→ " + fb });
        else { status = el("span", { cls: "bad", text: "MISSING: use " + c.code }); missing += 1; }
        const sample = el("span", { cls: "gl-s", text: c.sym });
        sample.style.fontFamily = stack;
        sample.style.fontWeight = String(w);
        return el("td", {}, sample, " ", status);
      });
      return el("tr", {}, el("th", { attrs: { scope: "row" } }, el("span", { cls: "num", text: c.code })), ...cells,
        el("td", { cls: "num", text: GC.fmtCurrency(1248500, c.code, c.locale) }));
    });
    const tbl = el("div", { cls: "tile-table-w" }, el("table", { cls: "tile-table" },
      el("thead", {}, el("tr", {}, ["Code", ...faces.map((f) => f[0]), "Intl.NumberFormat (own locale, specimen only)"].map((t) => el("th", { text: t, attrs: { scope: "col" } })))),
      el("tbody", {}, rows)));
    s.append(tbl, el("p", { cls: "tile-verdict" + (missing ? " is-fail" : ""), text: missing ? "FAIL: " + missing + " glyph(s) would need an ISO code." : "PASS: every symbol renders from a shipped face (own glyph or verified fallback). No conversion anywhere; the demo's amounts stay in INR." }));
    return s;
  }

  // ------------------------------------------------------------ 04 contrast (computed from the live tokens)
  function contrast() {
    const s = section(4, "Contrast, computed", "WCAG 2.x ratios calculated here from the CSS token values. Rules: text ≥ 4.5:1, large text and meaningful graphics ≥ 3:1. Pairs marked 'never as text' are banned in the build, whatever their ratio.");
    const C = GC.color;
    const PAIRS = [
      ["pearl", "void", "text"], ["chrome", "void", "text"], ["cyan", "void", "text"], ["lime", "void", "text"], ["lilac", "void", "text"], ["alert", "void", "text"],
      ["violet", "void", "never"], ["steel", "void", "never"],
      ["pearl", "ink", "text"], ["chrome", "ink", "text"], ["cyan", "ink", "text"], ["lime", "ink", "text"], ["lilac", "ink", "text"], ["alert", "ink", "text"], ["steel", "ink", "never"],
      ["ink", "pearl", "text"], ["steel", "pearl", "text"], ["violet", "pearl", "text"], ["alert", "pearl", "large"],
      ["lime", "pearl", "never"], ["cyan", "pearl", "never"], ["lilac", "pearl", "never"],
      ["void", "lime", "text"], ["void", "cyan", "text"], ["void", "lilac", "text"], ["void", "alert", "text"], ["pearl", "violet", "text"], ["void", "chrome", "text"],
    ];
    let fails = 0;
    const rows = PAIRS.map(([fg, bg, rule]) => {
      const r = C.ratio(C.hex(css("--" + fg)), C.hex(css("--" + bg)));
      const need = rule === "text" ? 4.5 : rule === "large" ? 3 : 0;
      const pass = rule === "never" ? true : r >= need;
      if (!pass) fails += 1;
      const sample = el("span", { cls: "ct-sample", text: "Aa 0123" });
      sample.style.color = "var(--" + fg + ")";
      sample.style.background = "var(--" + bg + ")";
      return el("tr", {}, el("td", {}, sample), el("td", { cls: "num", text: fg + " on " + bg }), el("td", { cls: "num", text: r.toFixed(2) + ":1" }),
        el("td", { text: rule === "text" ? "Body text" : rule === "large" ? "Large / bold, labelled" : "Never as text" }),
        el("td", {}, el("span", { cls: rule === "never" ? "fb" : pass ? "ok" : "bad", text: rule === "never" ? "BANNED AS TEXT" : pass ? "PASS" : "FAIL" })));
    });
    s.append(el("div", { cls: "tile-table-w" }, el("table", { cls: "tile-table" },
      el("thead", {}, el("tr", {}, ["Sample", "Pair", "Ratio", "Allowed use", "Result"].map((t) => el("th", { text: t, attrs: { scope: "col" } })))), el("tbody", {}, rows))),
    el("p", { cls: "tile-verdict" + (fails ? " is-fail" : ""), text: fails ? "FAIL: " + fails + " allowed pair(s) below the bar." : "PASS: every allowed text pair meets WCAG AA. Failing pairs (violet/steel on dark, lime/cyan/lilac on pearl) are banned as text in the build." }));
    return s;
  }

  // ------------------------------------------------------------ 05 cartons (live)
  function cartons(d) {
    const s = section(5, "Carton constellation", "Live specimen: four CSS-3D cartons (one per real feature) in a spatial constellation, one shared elliptical money orbit (coins, generic notes, bundles, invoices, credit notes, documents). Hover slows it; click, Enter or Space selects a carton and raises the panel; Esc, Close or a click outside returns.");
    const box = el("div", { cls: "tile-cst" }, el("p", { cls: "tile-cst-note mono-label", text: "Specimen · fictional data" }));
    const cst = el("div", { cls: "cst", attrs: { role: "group", "aria-label": "Specimen cartons" } });
    const scene = el("div", { cls: "cst-scene" });
    const orbitHost = el("div", { cls: "orbit", attrs: { "aria-hidden": "true" } });
    scene.append(orbitHost);
    const POSES = [{ x: -300, y: -112, z: 40, rx: -14, ry: 26, rz: -3 }, { x: 132, y: -150, z: -120, rx: -18, ry: -24, rz: 4 }, { x: -116, y: 128, z: -30, rx: -10, ry: 30, rz: 2 }, { x: 306, y: 92, z: 80, rx: -16, ry: -30, rz: -5 }];
    const items = art.FEATURES.map((f, i) => {
      const c = art.carton(f);
      const slot = el("div", { cls: "cst-slot" }, c.btn);
      scene.append(slot);
      return Object.assign(c, { f, slot, pose: POSES[i] });
    });
    cst.append(scene);
    box.append(cst);
    s.append(box);
    const gsap = window.gsap;
    const orbit = GC.createOrbit(orbitHost, { faceZone: 0.8 });
    let scale = 1, open = null;
    const lay = () => {
      scale = GC.clamp(cst.clientWidth / 1000, 0.42, 1.05);
      scene.style.transform = "scale(" + scale.toFixed(3) + ")";
      orbit.size(1100);
      items.forEach((c) => { if (!open) gsap.set(c.slot, { x: c.pose.x, y: c.pose.y, z: c.pose.z, rotationX: c.pose.rx, rotationY: c.pose.ry, rotationZ: c.pose.rz }); });
    };
    requestAnimationFrame(lay);
    window.addEventListener("resize", lay, { passive: true });
    items.forEach((c, i) => {
      if (GC.motion.on) gsap.to(c.float, { y: i % 2 ? 12 : -12, rotationY: i % 2 ? -5 : 5, duration: 4.2 + i * 0.55, ease: "sine.inOut", yoyo: true, repeat: -1 });
      c.btn.addEventListener("pointerenter", () => orbit.slow(true));
      c.btn.addEventListener("pointerleave", () => orbit.slow(false));
    });
    const panel = GC.featurePanel({ d });
    document.body.append(panel.veil, panel.node);
    const close = () => {
      if (!open) return;
      const c = open; open = null;
      panel.close(GC.motion.on);
      gsap.to(c.slot, { x: c.pose.x, y: c.pose.y, z: c.pose.z, rotationX: c.pose.rx, rotationY: c.pose.ry, rotationZ: c.pose.rz, scale: 1, duration: GC.motion.on ? 0.8 : 0, ease: "expo.inOut" });
      items.forEach((o) => gsap.to(o.slot, { opacity: 1, duration: 0.6 }));
      orbit.dimTo(1);
      box.classList.remove("is-focus");
      document.documentElement.classList.remove("panel-open");
      c.btn.setAttribute("aria-expanded", "false");
      c.btn.focus({ preventScroll: true });
    };
    panel.onClose(close);
    items.forEach((c) => c.btn.addEventListener("click", () => {
      if (open) { close(); return; }
      open = c;
      box.scrollIntoView({ block: "start" });
      document.documentElement.classList.add("panel-open");
      box.classList.add("is-focus");
      const r = c.slot.getBoundingClientRect(), b = box.getBoundingClientRect();
      const dx = (b.left + b.width / 2 - (r.left + r.width / 2)) / scale, dy = (b.top + Math.min(160, b.height * 0.22) - (r.top + r.height / 2)) / scale;
      gsap.to(c.slot, { x: c.pose.x + dx, y: c.pose.y + dy, z: 60, rotationX: -12, rotationY: -20, rotationZ: 0, duration: GC.motion.on ? 0.9 : 0, ease: "expo.inOut" });
      items.forEach((o) => { if (o !== c) gsap.to(o.slot, { opacity: 0, duration: 0.5 }); });
      orbit.dimTo(0.22);
      c.btn.setAttribute("aria-expanded", "true");
      panel.open(c.f, GC.motion.on, c.btn);
    }));
    return s;
  }

  // ------------------------------------------------------------ 06 hero type
  function heroType() {
    const s = section(6, "Hero type: solid vs chrome", "Chrome-gradient type is limited to two moments (the Stage opening and the outro). Everything else stays solid pearl for reading.");
    s.append(el("div", { cls: "hero-cmp" },
      el("div", {}, el("p", { cls: "mono-label", text: "Solid pearl" }), el("p", { cls: "hw", text: "GAPCAST" })),
      el("div", {}, el("p", { cls: "mono-label", text: "Chrome gradient · Pearl → Chrome → Steel → Pearl" }), el("p", { cls: "hw chrome-type", text: "GAPCAST" }))));
    return s;
  }

  // ------------------------------------------------------------ 07 dashboard specimen
  function dashboard(d) {
    const F = GC.fmt;
    const low = d.summary.lowest, lw = d.weeks[low.week - 1];
    const s = section(7, "Dashboard specimen", "Pearl editorial workspace: forecast first, a compact metric strip, the claims ledger and the right-side detail drawer. Same data as the app.");
    const ch = art.chart({ weeks: d.weeks, theme: "light", height: 420, ariaLabel: "13-week cash forecast specimen" });
    ch.dots[low.week - 1].classList.add("is-sel");
    const m = (k, v, sub, cls) => el("li", { cls: "d-m " + (cls || "") }, el("span", { cls: "d-m-k mono-label", text: k }), el("span", { cls: "d-m-v num", text: v }), el("span", { cls: "d-m-s", text: sub }));
    const left = el("div", {},
      el("h3", { cls: "d-lead serif" }, "Cash goes ", el("span", { cls: "d-lead-em", text: F.inrLakh(-low.amount) + " short" }), " in the week of " + F.dayMonthLong(lw.start) + "."),
      el("ul", { cls: "d-metrics" }, m("Cash today", F.inr(d.opening_balance), "Bank balance"), m("Lowest closing", F.inr(low.amount), "Shortfall · week of " + lw.label, "is-short"), m("Owed to you", F.inr(d.totals.owed), d.claims.length + " open claims")),
      el("figure", { cls: "d-chart" }, ch.node),
      el("table", { cls: "tile-mini" }, el("tbody", {}, d.claims.slice(0, 3).map((c) => el("tr", {}, el("td", { cls: "num", text: String(c.rank).padStart(2, "0") }), el("td", { text: c.supplier }),
        el("td", {}, el("span", { cls: "chip chip-violet", text: "Claim first" })), el("td", { cls: "num", text: F.inr(c.amount) }))))));
    const c = d.claims[0];
    const drawer = el("div", { cls: "tile-drawer" },
      el("div", { cls: "dr-h" }, el("div", {}, el("span", { cls: "chip chip-violet", text: "Claim 01 · claim first" }), el("h3", { cls: "dr-title", text: c.supplier }))),
      el("div", { cls: "dr-body" }, el("div", { cls: "dr-amt" }, el("span", { cls: "mono-label", text: "Owed to you" }), el("span", { cls: "dr-amt-v num", text: F.inr(c.amount) })),
        el("pre", { cls: "dr-msg", text: c.message })));
    s.append(el("div", { cls: "tile-light" }, el("div", { cls: "tile-dash" }, left, drawer)));
    return s;
  }

  function main() {
    const note = document.getElementById("boot-note");
    if (note) note.remove();
    window.gsap.registerPlugin(window.DrawSVGPlugin);
    GC.motion.sync();
    const flag = document.getElementById("motion-flag");
    GC.motion.onChange((on) => { flag.textContent = on ? "Motion on" : "Motion reduced"; flag.classList.add("is-shown"); setTimeout(() => flag.classList.remove("is-shown"), 1600); });
    window.addEventListener("keydown", (e) => { if ((e.key === "m" || e.key === "M") && !e.ctrlKey && !e.metaKey) GC.motion.toggle(); });
    let d;
    try { d = GC.loadDemo(); } catch (e) { document.getElementById("tile").append(el("p", { text: "Demo data failed its safety check." })); return; }
    GC.loadedDemo = d;
    GC.fontsReady().then(() => document.fonts.load("800 64px 'Unbounded'")).then(() => Promise.all(["400 64px 'Space Mono'", "italic 400 64px Fraunces", "400 64px Sora", "800 64px Syne", "italic 400 64px 'Bodoni Moda'", "400 64px 'DM Sans'", "400 64px 'IBM Plex Mono'"].map((f) => document.fonts.load(f, "1,248$€£¥₹").catch(() => null)))).then(() => {
      const root = document.getElementById("tile");
      root.append(colour(), shootout(), glyphs(), contrast(), cartons(d), heroType(), dashboard(d));
      document.documentElement.dataset.ready = "1";
    });
  }
  main();
})();
