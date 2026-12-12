// GapCast art (classic script): icons, barcode, CSS-3D FMCG cartons, original money objects, the 13-week chart.
// Every node is built with createElement/createElementNS + textContent (GAPCAST_BUILD.md §10.2).
(function () {
  "use strict";
  const GC = window.GC;
  const { el, svg } = GC;
  const art = Object.create(null);
  GC.art = art;

  // ---------------------------------------------------------------- icons (one stroke family: 1.75 px, round caps)
  const ICONS = {
    arrow: ["M4 12h15", "M13 6l6 6-6 6"],
    back: ["M20 12H5", "M11 6l-6 6 6 6"],
    close: ["M6 6l12 12", "M18 6L6 18"],
    pause: ["M8 5v14", "M16 5v14"],
    play: ["M7 5l12 7-12 7z"],
    replay: ["M4 12a8 8 0 1 0 2.4-5.7", "M4 4v5h5"],
    motion: ["M3 12h3l3-7 6 14 3-7h3"],
    gear: ["M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z", "M19 12l2-1-1-3-2 .2-1.3-1.3.2-2-3-1-1 2h-1.8l-1-2-3 1 .2 2L6 7.2 4 7 3 10l2 1v2l-2 1 1 3 2-.2 1.3 1.3-.2 2 3 1 1-2h1.8l1 2 3-1-.2-2 1.3-1.3 2 .2 1-3-2-1z"],
    check: ["M5 12.5l4.5 4.5L19 7.5"],
    copy: ["M9 9h10v10H9z", "M5 15V5h10"],
    chevron: ["M6 9l6 6 6-6"],
    up: ["M12 19V5", "M6 11l6-6 6 6"],
    down: ["M12 5v14", "M6 13l6 6 6-6"],
    grid: ["M4 4h7v7H4z", "M13 4h7v7h-7z", "M4 13h7v7H4z", "M13 13h7v7h-7z"],
    chart: ["M4 19h16", "M5 15l4-5 4 3 6-8"],
    list: ["M9 6h11", "M9 12h11", "M9 18h11", "M4 6h1", "M4 12h1", "M4 18h1"],
    doc: ["M7 3h7l4 4v14H7z", "M14 3v4h4", "M10 12h5", "M10 16h5"],
    split: ["M4 18l6-8 4 4 6-9", "M14 5h6v6"],
  };
  art.icon = function icon(name, size, cls) {
    const s = size || 20;
    const node = svg("svg", { width: s, height: s, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 1.75,
      "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false", class: cls || "ico" });
    (ICONS[name] || []).forEach((d) => node.append(svg("path", { d, fill: name === "play" ? "currentColor" : "none" })));
    return node;
  };
  /** Four-point sparkle (Y2K motif). */
  art.spark = function spark(size, cls) {
    const s = size || 16;
    return svg("svg", { width: s, height: s, viewBox: "0 0 24 24", class: "spark " + (cls || ""), "aria-hidden": "true", focusable: "false" },
      svg("path", { d: "M12 0C12.8 7.6 16.4 11.2 24 12 16.4 12.8 12.8 16.4 12 24 11.2 16.4 7.6 12.8 0 12 7.6 11.2 11.2 7.6 12 0Z", fill: "currentColor" }));
  };
  /** Original decorative barcode (seeded, not a real code). */
  art.barcode = function barcode(w, h, seed, cls) {
    const r = GC.rng(seed || 7);
    const g = svg("svg", { width: w, height: h, viewBox: "0 0 " + w + " " + h, class: "barcode " + (cls || ""), "aria-hidden": "true", focusable: "false" });
    let x = 0;
    while (x < w) {
      const bw = 1 + Math.floor(r() * 3);
      if (r() > 0.38) g.append(svg("rect", { x, y: 0, width: bw, height: h, fill: "currentColor" }));
      x += bw + 1;
    }
    return g;
  };
  /** Registration crosshair. */
  art.cross = function cross(size, cls) {
    const s = size || 18;
    return svg("svg", { width: s, height: s, viewBox: "0 0 18 18", class: cls || "", "aria-hidden": "true", focusable: "false" },
      svg("circle", { cx: 9, cy: 9, r: 4.5, fill: "none", stroke: "currentColor", "stroke-width": 1 }),
      svg("path", { d: "M9 0v18M0 9h18", stroke: "currentColor", "stroke-width": 1 }));
  };

  // ---------------------------------------------------------------- the four feature cartons (CSS 3D)
  // One carton per real GapCast feature (GAPCAST_BUILD.md §17.3). Names come from the product, not invented.
  art.FEATURES = Object.freeze([
    { n: 1, id: "forecast", title: "Cash forecast", line: "13 weeks ahead" },
    { n: 2, id: "owed", title: "Money owed", line: "Claims, ranked" },
    { n: 3, id: "whatif", title: "What-if", line: "If the top 3 pay" },
    { n: 4, id: "messages", title: "Claim messages", line: "Drafted, not sent" },
  ].map(Object.freeze));

  function handlingMarks() {
    const g = svg("svg", { width: 34, height: 18, viewBox: "0 0 34 18", class: "cf-marks", "aria-hidden": "true", focusable: "false" });
    [3, 13].forEach((x) => g.append(svg("path", { d: "M" + (x + 3) + " 17V4M" + x + " 7l3-4 3 4", stroke: "currentColor", "stroke-width": 1.4, fill: "none", "stroke-linecap": "round" })));
    g.append(svg("rect", { x: 23, y: 3, width: 10, height: 14, fill: "none", stroke: "currentColor", "stroke-width": 1.2 }));
    g.append(svg("path", { d: "M23 8h10M28 3v14", stroke: "currentColor", "stroke-width": 1 }));
    return g;
  }
  const pad2 = (n) => String(n).padStart(2, "0");
  /** A carton: <button> > float > body(6 faces) + ground shadow. Labels are live DOM text, so they stay crisp. */
  art.carton = function carton(f) {
    const id = "GC-" + pad2(f.n);
    const front = el("div", { cls: "cf cf-front" },
      el("div", { cls: "cf-tape-front", attrs: { "aria-hidden": "true" } }),
      el("div", { cls: "cf-plate" },
        el("span", { cls: "cf-no", text: pad2(f.n) }),
        el("span", { cls: "cf-title", text: f.title }),
        el("span", { cls: "cf-line", text: f.line })),
      el("div", { cls: "cf-foot", attrs: { "aria-hidden": "true" } },
        el("span", { cls: "cf-id", text: id }), handlingMarks(), art.barcode(54, 16, 11 + f.n * 7, "cf-bar")));
    const right = el("div", { cls: "cf cf-right", attrs: { "aria-hidden": "true" } },
      el("span", { cls: "cf-side-no", text: pad2(f.n) }), el("span", { cls: "cf-side-word", text: "GAPCAST" }),
      el("span", { cls: "cf-side-meta", text: "THIS WAY UP · 13WK" }));
    const left = el("div", { cls: "cf cf-left", attrs: { "aria-hidden": "true" } }, el("span", { cls: "cf-side-meta", text: "PALLET " + pad2(f.n) + "/04" }));
    const top = el("div", { cls: "cf cf-top", attrs: { "aria-hidden": "true" } }, el("div", { cls: "cf-tape-top" }), el("div", { cls: "cf-seam" }));
    const back = el("div", { cls: "cf cf-back", attrs: { "aria-hidden": "true" } }, el("div", { cls: "cf-tape-front" }));
    const bottom = el("div", { cls: "cf cf-bottom", attrs: { "aria-hidden": "true" } });
    const body = el("div", { cls: "carton-body" }, front, back, right, left, top, bottom);
    const float = el("div", { cls: "carton-float" }, body);
    const btn = el("button", { cls: "carton", attrs: { type: "button", "aria-label": pad2(f.n) + " " + f.title + ": " + f.line + ". Open details", "aria-haspopup": "dialog" }, data: { n: f.n, feature: f.id } },
      el("div", { cls: "carton-shadow", attrs: { "aria-hidden": "true" } }), float);
    return { btn, float, body, front };
  };

  // ---------------------------------------------------------------- original money objects for the shared orbit
  // Generic designs only: no real banknote art, portraits or emblems. Codes/symbols from GC.CURRENCIES.
  function guilloche(w, h) {
    const g = svg("svg", { width: w, height: h, viewBox: "0 0 " + w + " " + h, class: "mo-guil", "aria-hidden": "true", focusable: "false" });
    for (let i = 0; i < 5; i++) {
      const y = 6 + i * ((h - 12) / 4);
      g.append(svg("path", { d: "M0 " + y + " Q " + w * 0.25 + " " + (y - 5) + " " + w * 0.5 + " " + y + " T " + w + " " + y, fill: "none", stroke: "currentColor", "stroke-width": 0.6 }));
    }
    g.append(svg("circle", { cx: w * 0.72, cy: h / 2, r: h * 0.28, fill: "none", stroke: "currentColor", "stroke-width": 0.8 }));
    return g;
  }
  art.moneyObject = function moneyObject(kind, cur) {
    switch (kind) {
      case "coin": return el("div", { cls: "mo mo-coin", attrs: { "aria-hidden": "true" } }, el("span", { cls: "mo-sym" + (cur.sym.length > 2 ? " is-code" : ""), text: cur.sym }));
      case "note": return el("div", { cls: "mo mo-note", attrs: { "aria-hidden": "true" } }, guilloche(84, 40), el("span", { cls: "mo-code", text: cur.code }), art.spark(9, "mo-spark"));
      case "bundle": return el("div", { cls: "mo mo-bundle", attrs: { "aria-hidden": "true" } },
        el("i", { cls: "mo-b3" }), el("i", { cls: "mo-b2" }), el("div", { cls: "mo-b1" }, guilloche(70, 34), el("span", { cls: "mo-band", text: cur.code })));
      case "invoice": return el("div", { cls: "mo mo-paper", attrs: { "aria-hidden": "true" } }, el("span", { cls: "mo-paper-h", text: "INVOICE" }),
        el("i", { cls: "mo-ln" }), el("i", { cls: "mo-ln s" }), el("i", { cls: "mo-ln" }), art.barcode(28, 6, 5, "mo-pbar"));
      case "credit": return el("div", { cls: "mo mo-slip", attrs: { "aria-hidden": "true" } }, el("span", { cls: "mo-slip-h", text: "CREDIT NOTE" }), el("span", { cls: "mo-stamp", text: "CLAIM" }));
      default: return el("div", { cls: "mo mo-doc", attrs: { "aria-hidden": "true" } }, el("i", { cls: "mo-fold" }), el("i", { cls: "mo-ln" }), el("i", { cls: "mo-ln s" }), el("i", { cls: "mo-ln" }));
    }
  };

  // ---------------------------------------------------------------- the 13-week chart (one line, real values only)
  /**
   * chart({ weeks, values, theme, height, interactive, ariaLabel })
   * Straight segments between the real weekly closings: no smoothing, no invented points.
   */
  art.chart = function chart(o) {
    const F = GC.fmt;
    const W = 1200, H = o.height || 460, padL = 86, padR = 28, padT = 28, padB = 54;
    const weeks = o.weeks;
    const LAKH = 1e5;
    const all = weeks.map((w) => w.closing).concat(weeks.map((w) => w.closing_if_top3));
    const lo = Math.floor(Math.min(0, ...all) / LAKH) * LAKH - LAKH / 2;
    const hi = Math.ceil(Math.max(0, ...all) / LAKH) * LAKH;
    const x = (i) => padL + (i * (W - padL - padR)) / (weeks.length - 1);
    const y = (v) => padT + ((hi - v) * (H - padT - padB)) / (hi - lo);
    const uid = "c" + Math.floor(Math.random() * 1e9).toString(36);
    const root = svg("svg", { viewBox: "0 0 " + W + " " + H, class: "gc-chart is-" + (o.theme || "dark"), role: "img", "aria-label": o.ariaLabel || "13-week cash forecast" });
    const defs = svg("defs", {},
      svg("pattern", { id: uid + "h", width: 9, height: 9, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" },
        svg("rect", { width: 3, height: 9, class: "ch-hatch" })),
      svg("clipPath", { id: uid + "b" }, svg("rect", { x: 0, y: y(0), width: W, height: H - y(0) })));
    root.append(defs);
    const grid = svg("g", { class: "ch-grid" });
    for (let v = Math.ceil(lo / LAKH) * LAKH; v <= hi; v += LAKH) {
      grid.append(svg("line", { x1: padL, x2: W - padR, y1: y(v), y2: y(v), class: v === 0 ? "ch-zero" : "ch-gl" }));
      grid.append(GC.svgText({ x: padL - 14, y: y(v) + 5, class: "ch-yl", "text-anchor": "end" }, F.axis(v)));
    }
    weeks.forEach((w, i) => {
      grid.append(svg("line", { x1: x(i), x2: x(i), y1: H - padB + 8, y2: H - padB + 14, class: "ch-tick" }));
      grid.append(GC.svgText({ x: x(i), y: H - padB + 34, class: "ch-xl", "text-anchor": "middle" }, w.label));
    });
    root.append(grid);
    const area = svg("path", { class: "ch-below", fill: "url(#" + uid + "h)", "clip-path": "url(#" + uid + "b)" });
    const ghost = svg("path", { class: "ch-ghost" });
    const line = svg("path", { class: "ch-line" });
    const pts = svg("g", { class: "ch-pts" });
    root.append(area, ghost, line, pts);
    const shortLbl = GC.svgText({ x: W - padR, y: Math.min(H - padB - 8, y(0) + 26), class: "ch-short", "text-anchor": "end" }, "Below zero = shortfall");
    root.append(shortLbl);
    const dots = weeks.map((w, i) => {
      const g = svg("g", { class: "ch-pt", "data-i": i });
      g.append(svg("circle", { r: 16, class: "ch-hit" }), svg("circle", { r: 5.5, class: "ch-dot" }));
      pts.append(g);
      return g;
    });
    let cur = (o.values || weeks.map((w) => w.closing)).slice();
    const pathD = (vals) => vals.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
    function draw(vals) {
      line.setAttribute("d", pathD(vals));
      area.setAttribute("d", pathD(vals) + " L" + x(vals.length - 1) + " " + y(0) + " L" + x(0) + " " + y(0) + " Z");
      dots.forEach((g, i) => {
        g.setAttribute("transform", "translate(" + x(i).toFixed(1) + " " + y(vals[i]).toFixed(1) + ")");
        g.classList.toggle("is-neg", vals[i] < 0);
      });
    }
    draw(cur);
    const api = {
      node: root, line, area, ghost, dots, x, y, W, H, padT, padB,
      get values() { return cur.slice(); },
      showGhost(vals) { if (vals) ghost.setAttribute("d", pathD(vals)); root.classList.toggle("has-ghost", !!vals); },
      /** Tween the 13 values (integers at rest) and rebuild the path every frame. */
      setValues(vals, dur) {
        const target = vals.slice();
        if (!dur || !GC.motion.on || !window.gsap) { cur = target; draw(cur); return null; }
        const from = cur.slice(), st = { t: 0 };
        return window.gsap.to(st, { t: 1, duration: dur, ease: "power3.inOut",
          onUpdate: () => draw(from.map((v, i) => v + (target[i] - v) * st.t)), onComplete: () => { cur = target; draw(cur); } });
      },
      pointXY(i) { return { x: x(i), y: y(cur[i]) }; },
    };
    return api;
  };
})();
