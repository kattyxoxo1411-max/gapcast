// Scene 9: Outro.
import { CONFIG } from "../config.js";
import { critical, el, place } from "../dom.js";
import { txt } from "./kit.js";

const { SplitText } = window;

export default {
  readout: () => "SEE THE GAP · CLAIM THE CASH",
  build({ root, tl }) {
    const word = critical(place(el("div", { cls: "mega", text: "GAPCAST", attrs: { "aria-label": "GapCast" } }), { x: 96, y: 150 }));
    const tag = txt("sub", "SEE THE GAP. CLAIM THE CASH.", { x: 96, y: 408 });
    const built = txt("body", "Built for India's FMCG distributors.", { x: 96, y: 480 });
    const parts = [word, tag, built];
    if (CONFIG.teamLine) parts.push(txt("body c-dim", CONFIG.teamLine, { x: 96, y: 530 }));
    const foot = txt("foot", "Prototype on fictional data. Not legal, tax or financial advice.", { x: 96, y: 612 });
    parts.push(foot);
    root.append(...parts);

    const split = new SplitText(word, { type: "chars" });
    tl.fromTo(split.chars, { yPercent: 110, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.4, ease: "steps(6)", stagger: 0.05 }, 0);
    tl.fromTo(parts.slice(1), { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: "expo.out", stagger: 0.2 }, 0.7);
    return {};
  },
};
