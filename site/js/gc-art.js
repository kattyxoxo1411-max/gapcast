// GapCast art kit: SVG cartons (variant A flat front view, variant B subtle isometric), the cash chart,
// and small icons. Flat vector, 2-3 tonal steps per object, hairline details. Palette tokens only.
// Built with createElementNS (GC.svg); no HTML strings.
(function () {
  "use strict";
  const GC = window.GC;
  const { svg, svgText } = GC;
  const art = (GC.art = Object.create(null));
  let uid = 0;

  // Palette values for SVG attributes (same hex as css/tokens.css; tests check they match).
  const P = (art.P = Object.freeze({
    forest: "#003B2F", mint: "#C8F2E4", paper: "#F3F0E8", paperShade: "#F1EEE3", sage: "#4B5A50",
    slate: "#303B33", ember: "#F4510B", alert: "#F21D24", alertPress: "#F20B0B",
  }));

  // ------------------------------------------------------------------ icons
  art.check = (size, color) => svg("svg", { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": "true", class: "ico" },
    svg("path", { d: "M4 12.5l5 5L20 6.5", fill: "none", stroke: color || "currentColor", "stroke-width": 2.6, "stroke-linecap": "square" }));
  art.arrow = (w, h, color, sw) => svg("svg", { width: w, height: h, viewBox: "0 0 " + w + " " + h, "aria-hidden": "true", class: "ico" },
    svg("path", { d: "M0 " + h / 2 + "H" + (w - sw) + "M" + (w - h / 2) + " " + sw / 2 + "L" + (w - sw / 2) + " " + h / 2 + "L" + (w - h / 2) + " " + (h - sw / 2),
      fill: "none", stroke: color || "currentColor", "stroke-width": sw || 3 }));
  art.close = (size, color) => svg("svg", { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": "true", class: "ico" },
    svg("path", { d: "M5 5l14 14M19 5L5 19", fill: "none", stroke: color || "currentColor", "stroke-width": 2.4 }));
  art.crosshair = (size, color) => svg("svg", { width: size, height: size, viewBox: "0 0 32 32", "aria-hidden": "true", class: "ico" },
    svg("circle", { cx: 16, cy: 16, r: 8, fill: "none", stroke: color, "stroke-width": 1.2 }),
    svg("path", { d: "M16 0V32M0 16H32", stroke: color, "stroke-width": 1.2 }));
  /** Alert marker: a small alert-coloured triangle with a paper "!" (never the only indicator: always with a label). */
  art.alertMark = (size) => svg("svg", { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": "true", class: "ico alert-mark" },
    svg("path", { d: "M12 2L23 21H1Z", fill: P.alert }),
    svg("path", { d: "M12 8.5V14.5M12 16.6V18.6", stroke: P.paper, "stroke-width": 2.4 }));
  /** Decorative barcode, deterministic from a text (no data meaning). */
  art.barcode = (text, w, h, color) => {
    const g = svg("svg", { width: w, height: h, viewBox: "0 0 " + w + " " + h, "aria-hidden": "true", class: "ico" });
    let x = 0, i = 0;
    while (x < w - 2) {
      const c = text.charCodeAt(i++ % text.length);
      const bw = 1 + (c % 3), gap = 1 + ((c >> 2) % 3);
      g.append(svg("rect", { x, y: 0, width: bw, height: h, fill: color }));
      x += bw + gap;
    }
    return g;
  };
  /** "This side up" mark: two hairline arrows (classic carton print). */
  function sideUp(x, y, s, color) {
    const d = "M" + (x) + " " + (y + s) + "V" + y + "M" + (x - s * 0.3) + " " + (y + s * 0.3) + "L" + x + " " + y + "L" + (x + s * 0.3) + " " + (y + s * 0.3);
    const d2 = "M" + (x + s * 0.7) + " " + (y + s) + "V" + y + "M" + (x + s * 0.4) + " " + (y + s * 0.3) + "L" + (x + s * 0.7) + " " + y + "L" + (x + s) + " " + (y + s * 0.3);
    return svg("path", { d: d + d2 + "M" + (x - s * 0.3) + " " + (y + s * 1.25) + "H" + (x + s), fill: "none", stroke: color, "stroke-width": 1.1 });
  }

  // ------------------------------------------------------------------ cartons
  const lerp = (a, b, t) => a + (b - a) * t;
  const ptsLerp = (A, B, t) => A.map((p, i) => [lerp(p[0], B[i][0], t), lerp(p[1], B[i][1], t)]);
  const ptsAttr = (pts) => pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");

  function labelBlock(g, id, name, sub, x, y, w, h) {
    g.append(
      svg("rect", { x, y, width: w, height: h, fill: P.paper, stroke: P.sage, "stroke-width": 1 }),
      svg("rect", { x, y, width: 6, height: h, fill: P.ember }),
      svgText({ x: x + 16, y: y + 30, class: "ct-id", fill: P.forest }, id),
      svg("path", { d: "M" + (x + 16) + " " + (y + 40) + "H" + (x + w - 12), stroke: P.sage, "stroke-width": 0.8 }),
      svgText({ x: x + 16, y: y + 62, class: "ct-name", fill: P.forest }, name),
      svgText({ x: x + 16, y: y + 82, class: "ct-sub", fill: P.sage }, sub || ""));
  }

  /**
   * carton({variant: "A"|"B", id: "01", name: "Cash forecast", sub: "13 weeks", label: true})
   * -> { root, setOpen(p 0..1), glint, variant }.  setOpen moves the flaps (hinge) and the cut tape.
   */
  art.carton = function carton(opts) {
    const o = Object.assign({ variant: "A", id: "", name: "", sub: "", label: true }, opts);
    return o.variant === "B" ? cartonB(o) : cartonA(o);
  };

  function cartonA(o) {
    const id = "ct" + (++uid);
    const root = svg("svg", { viewBox: "0 0 240 236", class: "carton carton-a", "aria-hidden": "true", focusable: "false" });
    const glintGrad = svg("linearGradient", { id: id + "-gl", x1: 0, x2: 1, y1: 0, y2: 0 },
      svg("stop", { offset: 0, "stop-color": P.paper, "stop-opacity": 0 }),
      svg("stop", { offset: 0.5, "stop-color": P.paper, "stop-opacity": 0.55 }),
      svg("stop", { offset: 1, "stop-color": P.paper, "stop-opacity": 0 }));
    const clip = svg("clipPath", { id: id + "-tape" }, svg("rect", { x: 108, y: 54, width: 24, height: 76 }));
    root.append(svg("defs", {}, glintGrad, clip));

    // Flaps (behind the body top edge). Closed: flat on the top edge. Open: hinged up and outwards.
    const L0 = [[10, 66], [120, 66], [120, 66], [10, 66]];
    const L1 = [[10, 66], [120, 66], [100, 14], [-2, 26]];
    const R0 = [[120, 66], [230, 66], [230, 66], [120, 66]];
    const R1 = [[120, 66], [230, 66], [242, 26], [140, 14]];
    const inner = svg("rect", { x: 10, y: 58, width: 220, height: 8, fill: P.slate, opacity: 0 });
    const flapL = svg("polygon", { points: ptsAttr(L0), fill: P.paperShade, stroke: P.sage, "stroke-width": 1.1 });
    const flapR = svg("polygon", { points: ptsAttr(R0), fill: P.paperShade, stroke: P.sage, "stroke-width": 1.1 });
    const flapShadeL = svg("polygon", { points: ptsAttr(L0), fill: P.sage, opacity: 0.16 });
    const flapShadeR = svg("polygon", { points: ptsAttr(R0), fill: P.sage, opacity: 0.1 });
    root.append(inner, flapL, flapShadeL, flapR, flapShadeR);

    // Body: front face + tonal steps + fold lines.
    root.append(
      svg("rect", { x: 10, y: 66, width: 220, height: 160, fill: P.paperShade, stroke: P.sage, "stroke-width": 1.2 }),
      svg("rect", { x: 10, y: 66, width: 220, height: 22, fill: P.sage, opacity: 0.12 }),
      svg("rect", { x: 10, y: 212, width: 220, height: 14, fill: P.sage, opacity: 0.08 }),
      svg("path", { d: "M10 88H230M120 66V88M10 66L22 88M230 66L218 88", stroke: P.sage, "stroke-width": 0.8, fill: "none" }));
    // Tape over the seam; the top part is "cut" when the flaps open.
    const tapeTop = svg("rect", { x: 108, y: 54, width: 24, height: 34, fill: P.ember });
    const tapeLow = svg("rect", { x: 108, y: 88, width: 24, height: 42, fill: P.ember });
    const glint = svg("rect", { x: 92, y: 54, width: 22, height: 76, fill: "url(#" + id + "-gl)", class: "ct-glint", "clip-path": "url(#" + id + "-tape)" });
    root.append(tapeTop, tapeLow, glint, svg("path", { d: "M108 130H132", stroke: P.slate, "stroke-width": 0.8, opacity: 0.35 }));
    // Print: label, "this side up", barcode.
    if (o.label) labelBlock(root, o.id, o.name, o.sub, 22, 120, 150, 94);
    root.append(sideUp(190, 140, 22, P.sage));
    const bc = art.barcode(o.id + o.name, 40, 22, P.sage);
    bc.setAttribute("x", 184); bc.setAttribute("y", 188);
    root.append(bc);

    function setOpen(p) {
      const t = GC.clamp(p, 0, 1);
      const l = ptsAttr(ptsLerp(L0, L1, t)), r = ptsAttr(ptsLerp(R0, R1, t));
      flapL.setAttribute("points", l); flapShadeL.setAttribute("points", l);
      flapR.setAttribute("points", r); flapShadeR.setAttribute("points", r);
      inner.setAttribute("opacity", (0.55 * t).toFixed(3));
      tapeTop.setAttribute("opacity", (1 - t).toFixed(3));
    }
    setOpen(0);
    return { root, setOpen, glint, variant: "A" };
  }

  function cartonB(o) {
    const id = "ct" + (++uid);
    const root = svg("svg", { viewBox: "-20 0 280 250", class: "carton carton-b", "aria-hidden": "true", focusable: "false" });
    const glintGrad = svg("linearGradient", { id: id + "-gl", x1: 0, x2: 1, y1: 0, y2: 0 },
      svg("stop", { offset: 0, "stop-color": P.paper, "stop-opacity": 0 }),
      svg("stop", { offset: 0.5, "stop-color": P.paper, "stop-opacity": 0.55 }),
      svg("stop", { offset: 1, "stop-color": P.paper, "stop-opacity": 0 }));
    const clip = svg("clipPath", { id: id + "-tape" }, svg("polygon", { points: "86,98 104,100 104,150 86,148" }));
    root.append(svg("defs", {}, glintGrad, clip));
    // Faces (3 tonal steps): top lightest (paper), front paper-shade, side paper-shade + sage.
    const A = [20, 92], B = [170, 112], C = [240, 86], D = [90, 66];
    const mAB = [95, 102], mDC = [165, 76];
    const inner = svg("polygon", { points: ptsAttr([A, B, C, D]), fill: P.slate, opacity: 0 });
    root.append(inner);
    // Flaps: closed = the two halves of the top face. Each hinges on its outer edge (A-D left, B-C right),
    // so that edge stays fixed while the free edge swings up and out.
    const R0h = [B, C, mDC, mAB], R1h = [B, C, [C[0] + 18, C[1] - 70], [B[0] + 12, B[1] - 78]];
    const L0h = [A, D, mDC, mAB], L1h = [A, D, [D[0] - 34, D[1] - 66], [A[0] - 40, A[1] - 74]];
    const flapL = svg("polygon", { points: ptsAttr(L0h), fill: P.paper, stroke: P.sage, "stroke-width": 1.1 });
    const flapR = svg("polygon", { points: ptsAttr(R0h), fill: P.paper, stroke: P.sage, "stroke-width": 1.1 });
    const front = svg("polygon", { points: ptsAttr([A, B, [170, 228], [20, 208]]), fill: P.paperShade, stroke: P.sage, "stroke-width": 1.2 });
    const side = svg("polygon", { points: ptsAttr([B, C, [240, 200], [170, 228]]), fill: P.paperShade, stroke: P.sage, "stroke-width": 1.2 });
    const sideShade = svg("polygon", { points: ptsAttr([B, C, [240, 200], [170, 228]]), fill: P.sage, opacity: 0.2 });
    root.append(front, side, sideShade,
      svg("path", { d: "M20 192L170 212L240 186", stroke: P.sage, "stroke-width": 0.8, fill: "none", opacity: 0.6 }));
    // Tape: along the top seam (part of the flaps, so it fades as they open) and down the front face.
    const tapeTop = svg("polygon", { points: "86,98 104,100 174,74 156,72", fill: P.ember });
    const tapeFront = svg("polygon", { points: "86,98 104,100 104,150 86,148", fill: P.ember });
    const glint = svg("rect", { x: 70, y: 96, width: 20, height: 56, fill: "url(#" + id + "-gl)", class: "ct-glint", "clip-path": "url(#" + id + "-tape)" });
    root.append(flapL, flapR, tapeTop, tapeFront, glint);
    if (o.label) {
      const lg = svg("g", { transform: "matrix(1 0.1333 0 1 20 92)" });
      labelBlock(lg, o.id, o.name, o.sub, 10, 16, 132, 94); // local front face is 150 x 116
      root.append(lg);
    }
    const sideMarks = svg("g", { transform: "matrix(1 -0.371 0 1 170 112)" }, sideUp(24, 44, 20, P.sage));
    root.append(sideMarks);

    function setOpen(p) {
      const t = GC.clamp(p, 0, 1);
      flapL.setAttribute("points", ptsAttr(ptsLerp(L0h, L1h, t)));
      flapR.setAttribute("points", ptsAttr(ptsLerp(R0h, R1h, t)));
      inner.setAttribute("opacity", (0.6 * t).toFixed(3));
      tapeTop.setAttribute("opacity", (1 - t).toFixed(3));
    }
    setOpen(0);
    return { root, setOpen, glint, variant: "B" };
  }

  // ------------------------------------------------------------------ cash chart
  /**
   * chart(doc, {w, h, theme: "dark"|"light", labelSize, axisW, labelH, weekStep})
   * Plots the engine's precomputed closings; JS does no money maths. Below zero is always shown the same way:
   * an alert hatch under the zero line, the word "Shortfall" and true minus signs.
   */
  art.chart = function chart(doc, opt) {
    const o = Object.assign({ theme: "dark", labelSize: 28, axisW: 128, labelH: 50, weekStep: 1, shortfallLabel: true }, opt);
    const { w, h } = o;
    const LAKH = 100000, HALF = LAKH / 2;
    const id = "ch" + (++uid);
    const now = doc.weeks.map((wk) => wk.closing);
    const top3 = doc.weeks.map((wk) => wk.closing_if_top3);
    const all = now.concat(top3);
    const lo = Math.floor((Math.min.apply(null, all) - LAKH / 5) / HALF) * HALF;
    const hi = Math.ceil((Math.max.apply(null, all) + LAKH / 5) / HALF) * HALF;
    const tick0 = Math.ceil(lo / LAKH) * LAKH;
    const px0 = o.axisW, px1 = w - Math.max(28, Math.ceil(o.labelSize * 1.9)), py0 = 16, py1 = h - o.labelH;
    const n = doc.weeks.length;
    const xFor = (i) => px0 + (i * (px1 - px0)) / (n - 1);
    const yFor = (v) => py0 + ((hi - v) / (hi - lo)) * (py1 - py0);
    const zeroY = yFor(0);
    const root = svg("svg", { viewBox: "0 0 " + w + " " + h, class: "chart chart-" + o.theme, role: "img",
      "aria-label": n + "-week cash forecast chart. The same numbers are in the table of weeks." });
    const hatchId = id + "-hatch", belowId = id + "-below", areaId = id + "-area", revealId = id + "-reveal";
    const areaPath = svg("path", { d: "" });
    const revealRect = svg("rect", { x: px0, y: 0, width: px1 - px0 + 20, height: h });
    root.append(svg("defs", {},
      svg("pattern", { id: hatchId, width: 14, height: 14, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" },
        svg("rect", { x: 0, y: 0, width: 4, height: 14, fill: P.alert })),
      svg("clipPath", { id: belowId }, svg("rect", { x: px0, y: zeroY, width: px1 - px0, height: py1 - zeroY + 20 })),
      svg("clipPath", { id: areaId }, areaPath),
      svg("clipPath", { id: revealId }, revealRect)));
    root.append(svg("rect", { x: 0, y: 0, width: w, height: h, class: "ch-plate" }));
    const grid = svg("g", { class: "ch-grid" });
    const axisLabels = svg("g", { class: "ch-axis" });
    for (let v = tick0; v <= hi; v += LAKH) {
      if (v !== 0) grid.append(svg("line", { x1: px0, x2: px1, y1: yFor(v), y2: yFor(v), class: "ch-gridline" }));
      axisLabels.append(svgText({ x: px0 - 16, y: yFor(v), class: "ch-label", "text-anchor": "end", "dominant-baseline": "central", "font-size": o.labelSize }, GC.fmt.axis(v)));
    }
    const weekLabels = svg("g", { class: "ch-weeks" });
    doc.weeks.forEach((wk, i) => {
      if (i % o.weekStep) return;
      weekLabels.append(svgText({ x: xFor(i), y: h - 10, class: "ch-label ch-week", "text-anchor": "middle", "font-size": o.labelSize }, wk.label));
    });
    root.append(grid, axisLabels, weekLabels);
    const hatchRect = svg("rect", { x: px0 - 60, y: py0 - 60, width: px1 - px0 + 120, height: py1 - py0 + 120, fill: "url(#" + hatchId + ")", class: "ch-hatch" });
    const hatchG = svg("g", { "clip-path": "url(#" + belowId + ")" },
      svg("g", { "clip-path": "url(#" + areaId + ")" }, svg("g", { "clip-path": "url(#" + revealId + ")" }, hatchRect)));
    root.append(hatchG);
    const zeroLine = svg("line", { x1: px0, x2: px1, y1: zeroY, y2: zeroY, class: "ch-zero" });
    const ghost = svg("path", { d: "", class: "ch-ghost" });
    const line = svg("path", { d: "", class: "ch-line" });
    root.append(zeroLine, ghost, line);
    const points = doc.weeks.map(() => svg("circle", { r: 9, class: "ch-point" }));
    const pointsG = svg("g", { class: "ch-points" }, points);
    root.append(pointsG);
    // "Shortfall" label inside the hatched region (word + alert marker, never colour alone).
    let shortfall = null;
    if (o.shortfallLabel) {
      const lowI = doc.summary.lowest.week - 1;
      const sx = xFor(lowI) + 18, sy = Math.min(py1 - 12, zeroY + 46);
      shortfall = svg("g", { class: "ch-shortfall" },
        svg("rect", { x: sx - 6, y: sy - 30, width: o.labelSize * 6.4, height: 40, class: "ch-sf-plate" }),
        svg("path", { d: "M" + (sx + 6) + " " + (sy - 24) + "l10 18h-20z", fill: P.alert }),
        svgText({ x: sx + 22, y: sy - 4, class: "ch-sf-text", "font-size": o.labelSize * 0.86 }, "Shortfall"));
      root.append(shortfall);
    }
    const pathFor = (vals) => vals.map((v, i) => (i ? "L" : "M") + xFor(i).toFixed(1) + " " + yFor(v).toFixed(1)).join(" ");
    function setValues(vals) {
      const d = pathFor(vals);
      line.setAttribute("d", d);
      areaPath.setAttribute("d", d + " L" + xFor(n - 1).toFixed(1) + " " + zeroY.toFixed(1) + " L" + xFor(0).toFixed(1) + " " + zeroY.toFixed(1) + " Z");
      vals.forEach((v, i) => { points[i].setAttribute("cx", xFor(i).toFixed(1)); points[i].setAttribute("cy", yFor(v).toFixed(1)); });
    }
    function setGhost(vals) { ghost.setAttribute("d", vals ? pathFor(vals) : ""); }
    setValues(now);
    return {
      root, line, ghost, points, hatchRect, revealRect, zeroLine, weekLabels, axisLabels, grid, areaPath, shortfall,
      now, top3, setValues, setGhost, xFor, yFor,
      plot: { x0: px0, x1: px1, y0: py0, y1: py1, zeroY },
      lengthFraction(i, vals) {
        vals = vals || now;
        let total = 0, upto = 0;
        for (let k = 1; k < n; k++) {
          const seg = Math.hypot(xFor(k) - xFor(k - 1), yFor(vals[k]) - yFor(vals[k - 1]));
          total += seg;
          if (k <= i) upto += seg;
        }
        return upto / total;
      },
      hatchPeriodX: 14 * Math.SQRT2,
    };
  };

  /**
   * The four features of GapCast (GAPCAST_BUILD.md §1), one carton each. Nothing else gets a carton.
   * Labels are words or counts read from demo.json; no figure is invented.
   */
  art.features = function features(d) {
    return [
      { id: "01", key: "forecast", name: "Cash forecast", sub: d.weeks.length + " weeks" },
      { id: "02", key: "owed", name: "Money owed", sub: d.claims.length + " claims" },
      { id: "03", key: "whatif", name: "What-if", sub: "top 3 paid" },
      { id: "04", key: "messages", name: "Claim messages", sub: "drafts" },
    ];
  };

  /** Visually hidden table of the weeks (the chart's text alternative). */
  art.weeksTable = function weeksTable(d) {
    const { el } = GC, F = GC.fmt;
    const th = (t) => el("th", { text: t, attrs: { scope: "col" } });
    return el("table", { cls: "vh" },
      el("caption", { text: "Cash forecast, " + d.weeks.length + " weeks from " + F.longDate(d.meta.as_of) + " (fictional)" }),
      el("thead", {}, el("tr", {}, th("Week of"), th("Cash in"), th("Cash out"), th("Closing cash"), th("Closing if top 3 claims paid"))),
      el("tbody", {}, d.weeks.map((w) => el("tr", {},
        el("th", { text: w.label, attrs: { scope: "row" } }), el("td", { text: F.inr(w.cash_in) }), el("td", { text: F.inr(w.cash_out) }),
        el("td", { text: F.inr(w.closing) }), el("td", { text: F.inr(w.closing_if_top3) })))));
  };
})();
