// Scene 2: The problem. No statistics on this scene.
import { critical, el, place } from "../dom.js";
import { arrow } from "../icons.js";
import { hatchBar, sticker, txt, win } from "./kit.js";

const { SplitText } = window;

export default {
  readout: () => "THE PROBLEM",
  build({ root, tl }) {
    const h1 = txt("headline is-upper", "PROFITABLE ON PAPER.", { x: 96, y: 96 });
    const h2 = txt("headline is-upper c-acid", "SHORT ON CASH.", { x: 96, y: 206 });
    h1.style.fontSize = "104px";
    h2.style.fontSize = "104px";
    const under = hatchBar({ x: 100, y: 322, w: 1110 });

    const cards = [
      ["STEP_01.EXE", "You pay suppliers now", ""],
      ["STEP_02.EXE", "Shops pay you later", ""],
      ["STEP_03.EXE", "The gap in between", "is-acid"],
    ].map(([t, body, cls], i) => win(t, el("div", { cls: "win-text", text: body }), { x: 96 + i * 614, y: 372, w: 500 }, cls));
    const arrows = [0, 1].map((i) => place(el("div", { attrs: { "aria-hidden": "true" } }, arrow(84, 32, "#C6FF00", 5)), { x: 610 + i * 614, y: 440 }));

    const beat = txt("body", "Plus money suppliers owe you, stuck in PDFs, paper and WhatsApp.", { x: 96, y: 590 });
    const files = [
      sticker(el("span", { text: "SCHEME_CIRCULAR.PDF" }), { x: 120, y: 712 }, "is-square"),
      sticker(el("span", { text: "CREDIT NOTE · PENDING" }), { x: 1456, y: 712 }, "is-outline"),
      sticker(el("span", { text: "PAPER LEDGER" }), { x: 1500, y: 812 }, "is-white"),
    ];
    files.forEach((f) => { f.style.fontSize = "24px"; });
    root.append(h1, h2, under, ...cards, ...arrows, beat, ...files);

    const split = new SplitText([h1, h2], { type: "lines" });
    tl.fromTo(split.lines, { yPercent: 60, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.45, ease: "expo.out", stagger: 0.18 }, 0);
    tl.fromTo(under, { scaleX: 0 }, { scaleX: 1, transformOrigin: "0 50%", duration: 0.4, ease: "steps(6)" }, 0.55);
    cards.forEach((c, i) => {
      const at = 1.0 + i * 0.55;
      tl.fromTo(c, { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4, ease: "steps(6)" }, at);
      if (arrows[i]) tl.fromTo(arrows[i], { x: -24, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.3, ease: "expo.out" }, at + 0.35);
    });
    tl.addLabel("beat", 3.2);
    tl.fromTo(beat, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: "expo.out" }, "beat");
    const rot = [-4, 3, -5];
    files.forEach((f, i) => {
      tl.fromTo(f, { scale: 1.4, autoAlpha: 0, rotation: rot[i] }, { scale: 1, autoAlpha: 1, rotation: rot[i], duration: 0.35, ease: "back.out(2)" }, `beat+=${0.4 + i * 0.2}`);
    });
    return {};
  },
};
