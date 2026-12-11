// Small builders shared by the scenes. Static layout only: positions are set once, motion uses transforms.
import { critical, el, place } from "../dom.js";
import { windowControls } from "../icons.js";

/** A positioned text block. Critical by default (checked against the speaker band and margins). */
export function txt(cls, text, pos, { isCritical = true } = {}) {
  const node = place(el("div", { cls, text }), pos);
  return isCritical ? critical(node) : node;
}

/** Y2K window: title bar with file name + _ □ ×, 3px border, static hard shadow. */
export function win(title, body, pos, cls = "") {
  const node = el("div", { cls: `win ${cls}` },
    el("div", { cls: "win-bar" }, el("span", { text: title }), windowControls()),
    el("div", { cls: "win-body" }, body));
  return critical(place(node, pos));
}

export function sticker(children, pos, cls = "") {
  return place(el("div", { cls: `sticker ${cls}` }, children), pos);
}

/** Stat chip. Negative values get the hatch block (the one "below zero" look). */
export function chip(label, value, pos, { neg = false, stack = false } = {}) {
  const node = el("div", { cls: `chip is-stage${neg ? " is-neg" : ""}${stack ? " is-stack" : ""}` },
    el("span", { cls: "chip-label", text: label }),
    typeof value === "string" ? el("span", { cls: "chip-value", text: value }) : value);
  return critical(pos ? place(node, pos) : node);
}

// A stack of chips that share one width (the widest), placed as a group, e.g. on the right margin.
export function chipColumn(chips, pos) {
  return place(el("div", { cls: "chip-col" }, ...chips), pos);
}

export function hatchBar(pos) {
  return place(el("div", { cls: "hatch-bar", attrs: { "aria-hidden": "true" } }), pos);
}
