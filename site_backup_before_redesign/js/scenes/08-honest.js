// Scene 8: How it stays honest.
import { critical, el, place } from "../dom.js";
import { check } from "../icons.js";

const { SplitText } = window;

export default {
  readout: () => "READ-ONLY · NO MONEY MOVES",
  build({ root, tl }) {
    const lines = [["01", "CODE DOES THE MATHS."], ["02", "AI READS THE PDFs."], ["03", "THE OWNER DECIDES."]].map(([i, t], k) =>
      critical(place(el("div", { cls: "slam-line" }, el("span", { cls: "slam-idx", text: i }), el("span", { cls: `slam-text${k === 2 ? " c-acid" : ""}`, text: t })), { x: 96, y: 96 + k * 112 })));
    const tags = ["Read-only", "No money moves", "Nothing sent without the owner", "AI text checked against the numbers"];
    const row = critical(place(el("div", { cls: "chips-row" }, ...tags.map((t, i) => el("span", { cls: "tag" }, check(24, "#F4F4EE"), el("span", { text: t })))), { x: 96, y: 470, w: 1500 }));
    root.append(...lines, row);

    lines.forEach((ln, k) => {
      const text = ln.lastChild;
      const split = new SplitText(text, { type: "chars" });
      const at = k * 0.7;
      tl.fromTo(ln.firstChild, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15, ease: "steps(2)" }, at);
      tl.fromTo(split.chars, { yPercent: -80, autoAlpha: 0, scale: 1.3 }, { yPercent: 0, autoAlpha: 1, scale: 1, duration: 0.3, ease: "expo.out", stagger: 0.02 }, at + 0.05);
    });
    tl.fromTo(row.children, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: "steps(4)", stagger: 0.15 }, 2.4);
    return {};
  },
};
