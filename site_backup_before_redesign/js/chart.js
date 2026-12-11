// Hand-built SVG cash chart. Plots the engine's precomputed closings; JS does no money maths.
// Below zero is always shown the same way: acid diagonal hatch under the zero line + true minus signs.
import { svg } from "./dom.js";
import { axis } from "./format.js";
import { hatchPattern } from "./icons.js";

const LAKH = 100000;
let uid = 0;

/**
 * createChart(doc, {x, y, w, h, labelSize}) -> chart API.
 * The SVG is absolutely placed on the 1920x1080 stage at (x, y).
 */
export function createChart(doc, { x, y, w, h, labelSize = 28, axisW = 128, labelH = 50, weekStep = 1 }) {
  const id = `ch${++uid}`;
  const now = doc.weeks.map((wk) => wk.closing);
  const top3 = doc.weeks.map((wk) => wk.closing_if_top3);
  const all = now.concat(top3);
  // Axis range in half lakhs, padded a little so no point sits on the frame edge. Ticks at whole lakhs.
  const HALF = LAKH / 2;
  const lo = Math.floor((Math.min(...all) - LAKH / 5) / HALF) * HALF;
  const hi = Math.ceil((Math.max(...all) + LAKH / 5) / HALF) * HALF;
  const tick0 = Math.ceil(lo / LAKH) * LAKH;
  // Right inset leaves room for half of the last centred week label ("08 MAR" is 6 mono chars, about 3.6em).
  const px0 = axisW, px1 = w - Math.max(28, Math.ceil(labelSize * 1.9)), py0 = 14, py1 = h - labelH;
  const n = doc.weeks.length;
  const xFor = (i) => px0 + (i * (px1 - px0)) / (n - 1);
  const yFor = (v) => py0 + ((hi - v) / (hi - lo)) * (py1 - py0);
  const zeroY = yFor(0);

  const root = svg("svg", {
    width: w, height: h, viewBox: `0 0 ${w} ${h}`, class: "chart", role: "img",
    "aria-label": `${doc.weeks.length}-week cash forecast chart. The same numbers are in the table of weeks.`,
    "data-critical": "",
  });
  root.style.left = `${x}px`;
  root.style.top = `${y}px`;

  const hatchId = `${id}-hatch`, belowId = `${id}-below`, areaId = `${id}-area`, revealId = `${id}-reveal`;
  const areaPath = svg("path", { d: "" });
  const revealRect = svg("rect", { x: px0, y: 0, width: px1 - px0 + 20, height: h });
  root.append(svg("defs", {},
    hatchPattern(hatchId, 18, 4),
    svg("clipPath", { id: belowId }, svg("rect", { x: px0, y: zeroY, width: px1 - px0, height: py1 - zeroY + 20 })),
    svg("clipPath", { id: areaId }, areaPath),
    svg("clipPath", { id: revealId }, revealRect)));

  // Solid plate: no texture ever shows behind the numbers.
  root.append(svg("rect", { x: 0, y: 0, width: w, height: h, class: "ch-plate" }));

  const grid = svg("g", { class: "ch-grid" });
  for (let v = tick0; v <= hi; v += LAKH) {
    if (v === 0) continue;
    grid.append(svg("line", { x1: px0, x2: px1, y1: yFor(v), y2: yFor(v), class: "ch-gridline" }));
  }
  root.append(grid);

  const axisLabels = svg("g", { class: "ch-axis" });
  for (let v = tick0; v <= hi; v += LAKH) {
    const t = svg("text", { x: px0 - 18, y: yFor(v), class: "ch-label", "text-anchor": "end", "dominant-baseline": "central", "font-size": labelSize });
    t.textContent = axis(v);
    axisLabels.append(t);
  }
  root.append(axisLabels);

  const weekLabels = svg("g", { class: "ch-weeks" });
  doc.weeks.forEach((wk, i) => {
    if (i % weekStep) return;
    const t = svg("text", { x: xFor(i), y: h - 10, class: "ch-label ch-week", "text-anchor": "middle", "font-size": labelSize });
    t.textContent = wk.label;
    weekLabels.append(t);
  });
  root.append(weekLabels);

  // Hatch region: a big hatch-filled rect clipped to (below zero) ∩ (between line and zero) ∩ (revealed so far).
  const hatchRect = svg("rect", { x: px0 - 60, y: py0 - 60, width: px1 - px0 + 120, height: py1 - py0 + 120, fill: `url(#${hatchId})` });
  const hatchG = svg("g", { "clip-path": `url(#${belowId})` },
    svg("g", { "clip-path": `url(#${areaId})` }, svg("g", { "clip-path": `url(#${revealId})` }, hatchRect)));
  root.append(hatchG);

  const zeroLine = svg("line", { x1: px0, x2: px1, y1: zeroY, y2: zeroY, class: "ch-zero" });
  root.append(zeroLine);

  const ghost = svg("path", { d: "", class: "ch-ghost" });
  const line = svg("path", { d: "", class: "ch-line" });
  root.append(ghost, line);

  const points = doc.weeks.map(() => svg("circle", { r: 10, class: "ch-point" }));
  const pointsG = svg("g", { class: "ch-points" }, ...points);
  root.append(pointsG);

  const pathFor = (vals) => vals.map((v, i) => `${i ? "L" : "M"}${xFor(i).toFixed(1)} ${yFor(v).toFixed(1)}`).join(" ");

  function setValues(vals) {
    const d = pathFor(vals);
    line.setAttribute("d", d);
    areaPath.setAttribute("d", `${d} L${xFor(n - 1).toFixed(1)} ${zeroY.toFixed(1)} L${xFor(0).toFixed(1)} ${zeroY.toFixed(1)} Z`);
    vals.forEach((v, i) => {
      points[i].setAttribute("cx", xFor(i).toFixed(1));
      points[i].setAttribute("cy", yFor(v).toFixed(1));
    });
  }

  function setGhost(vals) {
    ghost.setAttribute("d", vals ? pathFor(vals) : "");
  }

  setValues(now);

  return {
    root, line, ghost, points, hatchRect, revealRect, zeroLine, weekLabels, axisLabels, grid, areaPath,
    now, top3, setValues, setGhost,
    plot: { x0: px0, x1: px1, y0: py0, y1: py1, zeroY },
    /** Stage coordinates of week i's point for the given series. */
    pointAt(i, vals = now) {
      return { x: x + xFor(i), y: y + yFor(vals[i]) };
    },
    /** Fraction of the line's length up to week i (for syncing effects with the draw). */
    lengthFraction(i, vals = now) {
      let total = 0, upto = 0;
      for (let k = 1; k < n; k++) {
        const seg = Math.hypot(xFor(k) - xFor(k - 1), yFor(vals[k]) - yFor(vals[k - 1]));
        total += seg;
        if (k <= i) upto += seg;
      }
      return upto / total;
    },
    revealWidth: px1 - px0 + 20,
    hatchPeriodX: 18 * Math.SQRT2,
  };
}
