// Every symbol is drawn as inline SVG. None of the fonts contain ✦ ✓ → (checked by scripts/font_check.mjs).
import { svg } from "./dom.js";

const ACID = "#C6FF00";
const WHITE = "#F4F4EE";
const BLACK = "#0A0A0A";

/** Four-point star (the ✦ mark). */
export function star(size = 24, fill = ACID) {
  return svg("svg", { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": "true", class: "ico" },
    svg("path", { d: "M12 0 L14.6 9.4 L24 12 L14.6 14.6 L12 24 L9.4 14.6 L0 12 L9.4 9.4 Z", fill }));
}

/** Tick (the ✓ mark). */
export function check(size = 28, stroke = BLACK) {
  return svg("svg", { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": "true", class: "ico" },
    svg("path", { d: "M3 12.5 L9.5 19 L21 5", fill: "none", stroke, "stroke-width": 3.5, "stroke-linecap": "square" }));
}

/** Right arrow (the → mark), drawn at any length. */
export function arrow(length = 64, height = 28, stroke = ACID, weight = 4) {
  const mid = height / 2;
  const head = Math.min(height / 2, 14);
  return svg("svg", { width: length, height, viewBox: `0 0 ${length} ${height}`, "aria-hidden": "true", class: "ico" },
    svg("path", {
      d: `M0 ${mid} H${length - weight} M${length - head - weight} ${mid - head} L${length - weight} ${mid} L${length - head - weight} ${mid + head}`,
      fill: "none", stroke, "stroke-width": weight, "stroke-linecap": "square", "stroke-linejoin": "miter",
    }));
}

/** Registration crosshair for the corners. */
export function crosshair(size = 40, stroke = WHITE) {
  const c = size / 2;
  return svg("svg", { width: size, height: size, viewBox: `0 0 ${size} ${size}`, "aria-hidden": "true", class: "ico" },
    svg("circle", { cx: c, cy: c, r: size * 0.28, fill: "none", stroke, "stroke-width": 2 }),
    svg("path", { d: `M${c} 0 V${size} M0 ${c} H${size}`, stroke, "stroke-width": 2 }));
}

/** The _ □ × controls of a Y2K window title bar. */
export function windowControls(stroke = BLACK) {
  const g = (x, ...kids) => svg("g", { transform: `translate(${x} 0)` }, ...kids);
  return svg("svg", { width: 104, height: 28, viewBox: "0 0 104 28", "aria-hidden": "true", class: "ico" },
    g(0, svg("rect", { x: 1, y: 1, width: 28, height: 26, fill: "none", stroke, "stroke-width": 2 }),
      svg("path", { d: "M8 20 H22", stroke, "stroke-width": 3 })),
    g(37, svg("rect", { x: 1, y: 1, width: 28, height: 26, fill: "none", stroke, "stroke-width": 2 }),
      svg("rect", { x: 8, y: 7, width: 14, height: 13, fill: "none", stroke, "stroke-width": 3 })),
    g(74, svg("rect", { x: 1, y: 1, width: 28, height: 26, fill: "none", stroke, "stroke-width": 2 }),
      svg("path", { d: "M9 8 L21 20 M21 8 L9 20", stroke, "stroke-width": 3 })));
}

/** Decorative barcode. Bar widths come from the text's characters, so it is stable, not random. */
export function barcode(text, width = 260, height = 56, fill = WHITE) {
  const bars = [];
  let x = 0;
  const codes = Array.from(text).map((ch) => ch.charCodeAt(0));
  for (let i = 0; x < width - 4; i++) {
    const c = codes[i % codes.length] + i * 7;
    const w = 2 + (c % 4);
    if (i % 2 === 0) bars.push(svg("rect", { x, y: 0, width: w, height, fill }));
    x += w + 1 + ((c >> 2) % 3);
  }
  return svg("svg", { width, height, viewBox: `0 0 ${width} ${height}`, "aria-hidden": "true", class: "ico" }, ...bars);
}

/** Hatch <pattern> definition for SVG charts: 45° acid lines. */
export function hatchPattern(id, period = 16, weight = 3) {
  return svg("pattern", { id, width: period, height: period, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" },
    svg("rect", { x: 0, y: 0, width: weight, height: period, fill: ACID }));
}
