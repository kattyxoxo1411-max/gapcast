// Scene 1: Boot + logo.
import { critical, el, place } from "../dom.js";
import { scrambleTo } from "../fx.js";
import { star } from "../icons.js";
import { sticker } from "./kit.js";

const { gsap, SplitText } = window;

export default {
  readout: () => "BOOT",
  build({ d, root, tl }) {
    // Each line: plain text segments and acid values (values scramble in).
    const lines = [
      ["> booting ", ["GAPCAST.EXE"]],
      ["> files: ", ["3"], " · engines: ", ["2"], " · screens: ", ["1"]],
      ["> forecast window: ", [`${d.weeks.length} weeks`]],
      ["> status: ", ["READY"]],
    ];
    const term = critical(place(el("div", { cls: "term" }), { x: 96, y: 108 }));
    const rows = lines.map((segs) => {
      const vals = [];
      const row = el("div", {}, ...segs.map((s) => {
        if (typeof s === "string") return el("span", { text: s });
        const v = el("span", { cls: "val" });
        vals.push([v, s[0]]);
        return v;
      }));
      term.append(row);
      return { row, vals };
    });
    const caret = el("span", { cls: "caret", attrs: { "aria-hidden": "true" } });
    rows[3].row.append(caret);

    const burst = place(el("div", { cls: "tex tex-halftone is-acid burst", attrs: { "aria-hidden": "true" } }), {});
    const word = critical(place(el("div", { cls: "mega", text: "GAPCAST", attrs: { "aria-label": "GapCast" } }), { x: 96, y: 330 }));
    const tag = critical(place(el("div", { cls: "sub", text: "SEE THE GAP. CLAIM THE CASH." }), { x: 96, y: 590 }));
    const st = critical(sticker([star(24, "#0A0A0A"), el("span", { text: "DEMO · FICTIONAL DATA" })], { x: 1330, y: 150 }));
    root.append(burst, term, word, tag, st);

    rows.forEach((r, i) => {
      const at = i * 0.42;
      tl.fromTo(r.row, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, at);
      r.vals.forEach(([node, text]) => scrambleTo(tl, node, text, at + 0.05, 0.36));
    });
    tl.addLabel("logo", 1.75);
    tl.fromTo(burst, { scale: 0.15, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.5, ease: "expo.out" }, "logo");
    tl.to(burst, { autoAlpha: 0.35, duration: 0.6, ease: "power1.out" }, "logo+=0.5");
    const split = new SplitText(word, { type: "chars" });
    tl.fromTo(split.chars, { yPercent: -120, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.42, ease: "steps(6)", stagger: 0.05 }, "logo+=0.1");
    tl.fromTo(tag, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: "expo.out" }, "logo+=0.7");
    tl.fromTo(st, { scale: 1.4, autoAlpha: 0, rotation: -6 }, { scale: 1, autoAlpha: 1, rotation: -6, duration: 0.35, ease: "back.out(2)" }, "logo+=1.0");

    return {
      idle() {
        gsap.to(caret, { autoAlpha: 0, duration: 0.6, ease: "steps(1)", repeat: -1, yoyo: true });
        gsap.to(burst, { x: 30, y: 16, duration: 6, ease: "sine.inOut", repeat: -1, yoyo: true });
      },
    };
  },
};
