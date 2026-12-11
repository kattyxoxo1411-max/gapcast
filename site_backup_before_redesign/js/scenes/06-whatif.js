// Scene 6: What-if. The line morphs between the two precomputed series; JS does no money maths.
import { createChart } from "../chart.js";
import { el } from "../dom.js";
import { inr } from "../format.js";
import { arrow } from "../icons.js";
import { CHART_BOX } from "./04-forecast.js";
import { chip, chipColumn, txt } from "./kit.js";

const { gsap } = window;

export default {
  readout: () => "WHAT-IF · TOP 3 PAID",
  build({ d, root, tl }) {
    const s = d.summary;
    const head = txt("headline is-upper s-h2", "WHAT IF THE TOP 3 PAY?", { x: 96, y: 96 });
    const honest = txt("sub", `It doesn't fix everything. It shows which ${inr(d.totals.top3)} to chase first.`, { x: 96, y: 208, w: 1300 });

    const chart = createChart(d, CHART_BOX);
    chart.points[s.lowest.week - 1].classList.add("is-low");

    const valueWithArrow = (a, b) => el("span", { cls: "chip-value" }, el("span", { text: a }), arrow(40, 24, "#C6FF00", 4), el("span", { text: b }));
    const gapVal = el("span", { cls: "chip-value", attrs: { "aria-label": `${inr(s.lowest.amount)} to ${inr(s.lowest_if_top3.amount)}` } });
    gapVal.style.flexDirection = "column";
    gapVal.style.alignItems = "flex-start";
    gapVal.append(el("span", { text: inr(s.lowest.amount) }), el("span", {}, arrow(40, 24, "#C6FF00", 4), el("span", { text: ` ${inr(s.lowest_if_top3.amount)}` })));
    const chips = [
      chip("Gap", gapVal, { x: 96, y: 696 }, { neg: true, stack: true }),
      chip("Weeks below zero", valueWithArrow(String(s.weeks_below_zero), String(s.weeks_below_zero_if_top3)), null, { stack: true }),
      chip("Back from 3 claims", `+${inr(d.totals.top3)}`, null, { stack: true }),
    ];
    root.append(head, honest, chart.root, chips[0], chipColumn(chips.slice(1), { r: 96, y: 696 }));

    // Start from the finished "now" chart, then morph.
    const vals = chart.now.slice();
    const morph = { t: 0 };
    tl.fromTo(head, { autoAlpha: 0, y: -30 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: "steps(6)" }, 0);
    tl.fromTo(chart.root, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 0.1);
    tl.addLabel("ghost", 0.8);
    chart.setGhost(chart.now);
    tl.fromTo(chart.ghost, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, ease: "steps(3)" }, "ghost");
    tl.fromTo(morph, { t: 0 }, {
      t: 1, duration: 1.2, ease: "power2.inOut",
      onUpdate() {
        for (let i = 0; i < vals.length; i++) vals[i] = morph.t >= 1 ? chart.top3[i] : chart.now[i] + (chart.top3[i] - chart.now[i]) * morph.t;
        chart.setValues(vals);
      },
    }, "ghost+=0.4");
    chips.forEach((c, i) => tl.fromTo(c, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: "expo.out" }, `ghost+=${1.7 + i * 0.15}`));
    tl.fromTo(honest, { autoAlpha: 0, x: 30 }, { autoAlpha: 1, x: 0, duration: 0.45, ease: "expo.out" }, "ghost+=2.4");

    return {
      idle() {
        gsap.fromTo(chart.hatchRect, { x: 0 }, { x: chart.hatchPeriodX, duration: 3, ease: "none", repeat: -1 });
      },
    };
  },
};
