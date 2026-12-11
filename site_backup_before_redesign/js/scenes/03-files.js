// Scene 3: 3 files in. Also used, compressed to 3 s, by the dashboard's LOAD DEMO FILES.
import { critical, el, place } from "../dom.js";
import { scrambleTo } from "../fx.js";
import { inr } from "../format.js";
import { arrow } from "../icons.js";
import { txt, win } from "./kit.js";

export function countsLine(d) {
  const c = d.meta.counts;
  return `READ: ${c.purchase_bills} bills · ${c.credit_notes} credit notes · ${c.scheme_circulars} scheme circulars · ${c.sales_invoices} invoices · ${c.bank_lines} bank lines`;
}

/** Builds the scene into `root` and adds its timeline to `tl`. `speed` > 1 compresses it (dashboard). */
export function buildFiles({ d, root, tl, speed = 1, withHeadline = true, origin = { x: 0, y: 0 } }) {
  const k = 1 / speed;
  const o = (p) => ({ ...p, x: p.x + origin.x, y: p.y + origin.y });
  const head = withHeadline ? txt("headline is-upper s-h1", "3 FILES IN.", o({ x: 96, y: 96 })) : null;

  const specs = [
    ["purchase_bills.pdf", "bills · credit notes · scheme terms"],
    ["sales_invoices.xlsx", "Tally / Excel export"],
    ["bank_statement.csv", `+ opening balance ${inr(d.opening_balance)}`],
  ];
  const bars = [];
  const wins = specs.map(([name, sub], i) => {
    const pb = el("div", { cls: "pbar", attrs: { "aria-hidden": "true" } }, ...Array.from({ length: 10 }, () => el("i")));
    bars.push(Array.from(pb.children));
    return win(name, el("div", {}, el("div", { cls: "win-sub", text: sub }), pb), o({ x: 96 + i * 584, y: 252, w: 560 }), i === 2 ? "shadow-white" : "");
  });
  const scan = place(el("div", { cls: "scanline", attrs: { "aria-hidden": "true" } }), o({ x: 90, y: 240 }));
  const counts = critical(place(el("div", { cls: "read c-acid" }), o({ x: 96, y: 508 })));

  const engines = [
    ["Cash engine", `${d.weeks.length}-week forecast`],
    ["Claims engine", "money owed"],
  ].map(([n, s], i) => critical(place(el("div", { cls: "engine" },
    el("div", { cls: "engine-name", text: n }), el("div", { cls: "engine-sub", text: s.toUpperCase() })), o({ x: 96 + i * 584, y: 288, w: 560 }))));
  const arr = place(el("div", { attrs: { "aria-hidden": "true" } }, arrow(130, 44, "#C6FF00", 6)), o({ x: 1268, y: 330 }));
  const screen = critical(place(el("div", { cls: "screen-box", text: "1 screen" }), o({ x: 1420, y: 306 })));

  root.append(...[head, ...wins, scan, counts, ...engines, arr, screen].filter(Boolean));

  if (head) tl.fromTo(head, { autoAlpha: 0, x: -40 }, { autoAlpha: 1, x: 0, duration: 0.4 * k, ease: "steps(6)" }, 0);
  wins.forEach((w, i) => {
    tl.fromTo(w, { x: -160, y: -60, autoAlpha: 0 }, { x: 0, y: 0, autoAlpha: 1, duration: 0.4 * k, ease: "expo.out" }, (0.3 + i * 0.25) * k);
    tl.fromTo(bars[i], { scaleX: 0, autoAlpha: 0 }, { scaleX: 1, autoAlpha: 1, duration: 0.08 * k, ease: "steps(1)", stagger: 0.09 * k }, (0.9 + i * 0.2) * k);
  });
  tl.fromTo(scan, { x: 0, autoAlpha: 0 }, { x: 1740, autoAlpha: 1, duration: 0.8 * k, ease: "power1.inOut" }, 2.3 * k);
  tl.to(scan, { autoAlpha: 0, duration: 0.1 * k }, ">");
  scrambleTo(tl, counts, countsLine(d), 2.6 * k, 0.7 * k);
  tl.addLabel("collapse", 4.0 * k);
  tl.to(wins, { scale: 0.2, autoAlpha: 0, x: (i) => (i === 0 ? 40 : i === 1 ? -240 : -900), y: 40, duration: 0.35 * k, ease: "expo.in", stagger: 0.06 * k }, "collapse");
  engines.forEach((e, i) => tl.fromTo(e, { scale: 0.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.35 * k, ease: "back.out(2)" }, `collapse+=${(0.35 + i * 0.15) * k}`));
  tl.fromTo(arr, { scaleX: 0, autoAlpha: 0 }, { scaleX: 1, autoAlpha: 1, transformOrigin: "0 50%", duration: 0.3 * k, ease: "steps(6)" }, `collapse+=${0.9 * k}`);
  tl.fromTo(screen, { scale: 1.4, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.35 * k, ease: "back.out(2)" }, `collapse+=${1.2 * k}`);
  return { wins, engines, screen };
}

export default {
  readout: () => "3 FILES IN",
  build({ d, root, tl }) {
    buildFiles({ d, root, tl });
    const foot = txt("foot", "Demo files are fictional.", { x: 96, y: 700, w: 380 });
    root.append(foot);
    tl.fromTo(foot, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 5.4);
    return {};
  },
};
