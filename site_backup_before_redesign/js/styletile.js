// Style tile: every token and component on one static 1920x1080 page. Numbers come from demo.json.
import { createChart } from "./chart.js";
import { loadDemo } from "./data.js";
import { el, place } from "./dom.js";
import { inr, inrLakh, weekLabel } from "./format.js";
import { fitFrame, fontsReady } from "./frame.js";
import { arrow, barcode, check, crosshair, star, windowControls } from "./icons.js";

const frame = document.getElementById("frame");
const tile = document.getElementById("tile");
fitFrame(frame);

function lum(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

function heading(text, x, y) {
  return place(el("div", { cls: "st-h", text }), { x, y });
}

function win(title, x, y, w, body, cls = "") {
  const node = el("div", { cls: `win ${cls}` },
    el("div", { cls: "win-bar" }, el("span", { text: title }), windowControls()),
    el("div", { cls: "win-body" }, body));
  return place(node, { x, y, w });
}

async function main() {
  await fontsReady();
  const d = await loadDemo();
  const low = d.summary.lowest;
  const lowWeek = d.weeks[low.week - 1];
  const c1 = d.claims[0];

  tile.append(
    place(el("div", { cls: "f-display s-h2 c-acid", text: "GAPCAST" }), { x: 96, y: 72 }),
    place(el("div", { cls: "f-mono s-read c-dim", text: "Style tile · three colours, three typefaces, one hatch" }), { x: 96, y: 186 }),
  );

  // Palette + contrast
  tile.append(heading("Colour", 96, 250));
  const sw = [["st-black", "#0A0A0A", "black"], ["st-white", "#F4F4EE", "white"], ["st-acid", "#C6FF00", "acid"],
    ["st-white-dim", "white 60%", "dim text"], ["st-line", "white 18%", "lines"], ["st-acid-dim", "acid 35%", "acid dim"]];
  sw.forEach(([cls, hex, name], i) => {
    const x = 96 + (i % 3) * 196, y = 286 + Math.floor(i / 3) * 190;
    tile.append(place(el("div", { cls: `st-swatch ${cls}` }), { x, y }),
      place(el("div", { cls: "st-swatch-label", text: `${name}\n${hex}` }), { x, y: y + 120 }));
  });
  const pairs = [["white on black", "#F4F4EE", "#0A0A0A"], ["acid on black", "#C6FF00", "#0A0A0A"],
    ["black on acid", "#0A0A0A", "#C6FF00"], ["black on white", "#0A0A0A", "#F4F4EE"]];
  pairs.forEach(([name, fg, bg], i) => {
    tile.append(place(el("div", { cls: "f-mono s-micro c-white", text: `${name}  ${ratio(fg, bg).toFixed(1)}:1` }), { x: 96 + (i % 2) * 290, y: 736 + Math.floor(i / 2) * 28 }));
  });

  // Type
  tile.append(heading("Type", 720, 250));
  tile.append(
    place(el("div", { cls: "f-display s-h2", text: "SHORT ON CASH." }), { x: 720, y: 282 }),
    place(el("div", { cls: "f-display s-num c-acid", text: inr(low.amount) }), { x: 720, y: 392 }),
    place(el("div", { cls: "f-display7 s-lead", text: `Cash goes ${inrLakh(-low.amount)} short.` }), { x: 720, y: 506 }),
    place(el("div", { cls: "f-mono s-body", text: `> forecast window: 13 weeks · ${weekLabel(lowWeek.start)}` }), { x: 720, y: 590 }),
    place(el("div", { cls: "f-micro s-read c-dim", text: "Silkscreen micro labels" }), { x: 720, y: 642 }),
  );

  // Stat chips beside the big number: positive, and below-zero (hatch block + true minus).
  const pos = el("div", { cls: "chip" }, el("span", { cls: "chip-label", text: "Owed" }), el("span", { cls: "chip-value", text: inr(d.totals.owed) }));
  const neg = el("div", { cls: "chip is-neg" }, el("span", { cls: "chip-label", text: "Lowest" }), el("span", { cls: "chip-value", text: inr(low.amount) }));
  tile.append(place(pos, { x: 1560, y: 906 }), place(neg, { x: 1460, y: 404 }));

  // Textures (top right)
  tile.append(heading("Textures: grain · scanlines · halftone · hatch", 1180, 60));
  const tex = (cls, x) => place(el("div", { cls: "st-tex" }, el("div", { cls: `tex ${cls}` })), { x, y: 96, w: 150, h: 120 });
  tile.append(tex("tex-grain", 1180), tex("tex-scan", 1340));
  tile.append(place(el("div", { cls: "st-tex" }, el("div", { cls: "tex tex-halftone" })), { x: 1500, y: 96, w: 150, h: 120 }));
  tile.append(place(el("div", { cls: "st-tex hatch" }), { x: 1660, y: 96, w: 164, h: 120 }));

  // Components
  tile.append(heading("Components", 720, 708));
  const bar = el("div", { cls: "st-bar" }, ...Array.from({ length: 10 }, (_, i) => el("span", { cls: i < 6 ? "" : "off" })));
  tile.append(win("purchase_bills.pdf", 720, 744, 420, el("div", {},
    el("div", { cls: "f-mono s-read", text: "bills · credit notes" }), el("div", { attrs: { "aria-hidden": "true" } }, bar))));

  const row = (c, top) => el("div", { cls: `st-row${top ? " is-top" : ""}` },
    el("span", { text: String(c.rank).padStart(2, "0") }), el("span", { text: c.supplier }),
    el("span", { text: "" }), el("span", { cls: "amt", text: inr(c.amount) }));
  tile.append(place(row(c1, true), { x: 1200, y: 744, w: 624 }), place(row(d.claims[3], false), { x: 1200, y: 816, w: 624 }));

  const btn = el("button", { cls: "btn", text: "Copy", attrs: { type: "button" } });
  const btn2 = el("button", { cls: "btn is-ghost", attrs: { type: "button" } }, check(24, "#C6FF00"), el("span", { text: "Copied" }));
  tile.append(place(btn, { x: 1200, y: 910 }), place(btn2, { x: 1350, y: 910 }));

  const st1 = el("div", { cls: "sticker" }, star(22, "#0A0A0A"), el("span", { text: "Claim first" }));
  const st2 = el("div", { cls: "sticker is-outline" }, el("span", { text: "Demo · fictional data" }));
  st1.style.transform = "rotate(-5deg)";
  st2.style.transform = "rotate(4deg)";
  tile.append(place(st1, { x: 730, y: 938 }), place(st2, { x: 1170, y: 640 }));
  st2.style.transform = "rotate(-3deg)";

  // Chart (small) and the SVG symbols
  const chart = createChart(d, { x: 96, y: 800, w: 580, h: 180, labelSize: 14, axisW: 64, labelH: 24, weekStep: 3 });
  tile.append(chart.root);
  const icons = el("div", { cls: "abs" }, star(40), arrow(90, 40), crosshair(40), barcode("ALL NAMES & NUMBERS FICTIONAL", 160, 40));
  icons.style.display = "flex";
  icons.style.gap = "24px";
  icons.style.alignItems = "center";
  tile.append(place(icons, { x: 96, y: 676 }));

  const tick = el("div", { cls: "st-ticker" });
  ["See the gap", "Claim the cash", "Demo · fictional data"].forEach((t) => tick.append(el("span", { text: t }), star(26, "#0A0A0A")));
  tile.append(place(tick, { y: 1016 }));

  document.documentElement.dataset.ready = "1";
}

main().catch(() => {
  tile.replaceChildren(place(el("div", { cls: "f-mono s-body", text: "Demo data failed its check. Run the engine again." }), { x: 96, y: 96 }));
  document.documentElement.dataset.ready = "1";
});
