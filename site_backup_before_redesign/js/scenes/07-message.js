// Scene 7: The claim message. The rank-1 message from demo.json types on, then COPY is pressed.
import { CONFIG } from "../config.js";
import { critical, el, place } from "../dom.js";
import { toggleAt, typeOn } from "../fx.js";
import { check, star } from "../icons.js";
import { sticker, txt, win } from "./kit.js";

export default {
  readout: (d) => `DRAFT 01 · ${d.claims[0].supplier.toUpperCase()}`,
  build({ d, root, tl }) {
    const c = d.claims[0];
    const head = txt("headline is-upper s-h2", "DRAFTED. NOT SENT.", { x: 96, y: 96 });
    const typed = el("span");
    const caret = el("span", { cls: "caret", attrs: { "aria-hidden": "true" } });
    const rest = el("span", { cls: "rest", attrs: { "aria-hidden": "true" } });
    const msg = el("div", { cls: "msg", attrs: { "aria-label": c.message } }, typed, caret, rest);

    const copyLabel = el("span", { text: "Copy" });
    const tick = check(26, "#C6FF00");
    tick.style.display = "none";
    const btn = critical(place(el("div", { cls: "btn", attrs: { "aria-hidden": "true" } }, tick, copyLabel), { x: 1360, y: 548 }));
    const w = win(`DRAFT_01.TXT · ${c.supplier}`, msg, { x: 96, y: 212, w: 1220 });
    const st = sticker([el("div", { cls: "st-line" }, star(22, "#0A0A0A"), el("span", { text: "The owner hits send." })), el("div", { text: "Not us." })], { x: 1360, y: 260 }, "is-square");
    st.style.flexDirection = "column";
    st.style.alignItems = "flex-start";
    st.style.gap = "6px";
    root.append(head, w, btn, st);

    tl.fromTo(head, { autoAlpha: 0, x: -40 }, { autoAlpha: 1, x: 0, duration: 0.4, ease: "steps(6)" }, 0);
    tl.fromTo(w, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: "expo.out" }, 0.25);
    typeOn(tl, typed, c.message, 0.7, CONFIG.typeCharsPerSec, rest);
    tl.addLabel("copy", ">+0.3");
    tl.fromTo(btn, { scale: 1 }, { scale: 0.96, duration: 0.08, ease: "power1.in" }, "copy");
    tl.to(btn, { scale: 1, duration: 0.18, ease: "back.out(3)" }, "copy+=0.08");
    toggleAt(tl, "copy+=0.08", () => {
      copyLabel.textContent = "Copied";
      tick.style.display = "block";
      btn.classList.add("is-ghost");
      caret.style.visibility = "hidden";
    }, () => {
      copyLabel.textContent = "Copy";
      tick.style.display = "none";
      btn.classList.remove("is-ghost");
      caret.style.visibility = "visible";
    });
    tl.fromTo(st, { scale: 1.4, autoAlpha: 0, rotation: 5 }, { scale: 1, autoAlpha: 1, rotation: 5, duration: 0.35, ease: "back.out(2)" }, "copy+=0.5");
    return {};
  },
};
