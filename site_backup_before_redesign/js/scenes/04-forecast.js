// Scene 4: The forecast.
import { createChart } from "../chart.js";
import { critical, el, place } from "../dom.js";
import { shake, timeAtProgress } from "../fx.js";
import { dayMonthLong, inr, inrLakh, longDate, pad2 } from "../format.js";
import { chip, chipColumn, txt } from "./kit.js";

const { gsap, SplitText } = window;
export const CHART_BOX = { x: 96, y: 316, w: 1728, h: 350 };
const DRAW = 1.8;
const DRAW_EASE = "power2.inOut";

/** Fraction of the line where it first crosses below zero (for syncing the shake). */
function crossFraction(chart, vals) {
  const i = vals.findIndex((v) => v < 0);
  if (i < 1) return 0;
  const f0 = chart.lengthFraction(i - 1, vals), f1 = chart.lengthFraction(i, vals);
  return f0 + (f1 - f0) * (vals[i - 1] / (vals[i - 1] - vals[i]));
}

export function lowSticker(d, pos) {
  const low = d.summary.lowest;
  const wk = d.weeks[low.week - 1];
  const node = el("div", { cls: "sticker big-sticker" },
    el("div", { cls: "num", text: inr(low.amount) }),
    el("div", { cls: "lbl" }, el("div", { text: "WEEK OF" }), el("div", { text: wk.label })));
  node.style.flexDirection = "row";
  node.style.alignItems = "center";
  node.style.gap = "22px";
  return critical(place(node, pos));
}

export default {
  readout: (d) => `LOW WK ${pad2(d.summary.lowest.week)}`,
  build({ d, root, tl }) {
    const low = d.summary.lowest;
    const lowWeek = d.weeks[low.week - 1];
    const backWeek = d.weeks[d.summary.first_week_above_zero_after_gap - 1];

    const title = el("div", { cls: "headline is-upper s-h2" },
      el("span", { cls: "split-line", text: `NEXT ${d.weeks.length}` }), el("span", { cls: "split-line", text: "WEEKS" }));
    critical(place(title, { x: 96, y: 96 }));
    const sentence = txt("lead", `Cash goes ${inrLakh(-low.amount)} short in the week of ${dayMonthLong(lowWeek.start)}.`, { x: 680, y: 100, w: 1144 });
    const subtitle = txt("read c-dim", `${d.meta.distributor} · as of ${longDate(d.meta.as_of)}`, { x: 680, y: 250 });

    const chart = createChart(d, CHART_BOX);
    const lowPt = chart.points[low.week - 1];
    lowPt.classList.add("is-low");

    // The sticker sits in the empty area below zero, right of the dip (the line is above zero there).
    const st = lowSticker(d, { x: 770, y: 481 });

    const chips = [
      chip("Lowest", inr(low.amount), { x: 96, y: 700 }, { neg: true, stack: true }),
      chip("Weeks below zero", String(d.summary.weeks_below_zero), null),
      chip("Back above zero", `WK ${pad2(backWeek.n)} · ${backWeek.label}`, null, { stack: true }),
    ];
    root.append(title, sentence, subtitle, chart.root, st, chips[0], chipColumn(chips.slice(1), { r: 96, y: 700 }));

    const split = new SplitText(title.children, { type: "chars" });
    tl.fromTo(split.chars, { yPercent: 100, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.3, ease: "steps(6)", stagger: 0.025 }, 0);
    tl.fromTo(sentence, { autoAlpha: 0, x: 30 }, { autoAlpha: 1, x: 0, duration: 0.45, ease: "expo.out" }, 0.3);
    tl.fromTo(subtitle, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 0.5);
    tl.fromTo([chart.grid, chart.axisLabels, chart.zeroLine], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, ease: "steps(3)" }, 0.5);
    tl.fromTo(chart.weekLabels.children, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.2, stagger: 0.03, ease: "expo.out" }, 0.6);

    tl.addLabel("draw", 1.0);
    tl.fromTo(chart.line, { drawSVG: "0%" }, { drawSVG: "100%", duration: DRAW, ease: DRAW_EASE }, "draw");
    tl.fromTo(chart.revealRect, { scaleX: 0 }, { scaleX: 1, transformOrigin: "0 0", duration: DRAW, ease: DRAW_EASE }, "draw");
    chart.points.forEach((pt, i) => {
      const t = timeAtProgress(DRAW_EASE, DRAW, chart.lengthFraction(i));
      tl.fromTo(pt, { scale: 0, transformOrigin: "50% 50%" }, { scale: 1, duration: 0.25, ease: "back.out(2)" }, `draw+=${t}`);
    });
    const tCross = timeAtProgress(DRAW_EASE, DRAW, crossFraction(chart, chart.now));
    shake(tl, root, `draw+=${tCross}`);
    const tLow = timeAtProgress(DRAW_EASE, DRAW, chart.lengthFraction(low.week - 1));
    tl.fromTo(st, { scale: 1.4, autoAlpha: 0, rotation: -3 }, { scale: 1, autoAlpha: 1, rotation: -3, duration: 0.35, ease: "back.out(2)" }, `draw+=${tLow + 0.2}`);
    chips.forEach((c, i) => tl.fromTo(c, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: "expo.out" }, `draw+=${DRAW + 0.3 + i * 0.12}`));

    return {
      idle() {
        gsap.to(lowPt, { scale: 1.15, transformOrigin: "50% 50%", duration: 1.2, ease: "sine.inOut", repeat: -1, yoyo: true });
        gsap.fromTo(chart.hatchRect, { x: 0 }, { x: chart.hatchPeriodX, duration: 3, ease: "none", repeat: -1 });
      },
    };
  },
};
