// Text effects for timelines. textContent only: no HTML strings (Trusted Types stays strict).
// Every effect is a tween on a plain object, so tl.progress(1) always lands on the exact final text.
import { inr } from "./format.js";

const { gsap } = window;
const SCRAMBLE = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#/";

function scrambled(text, p) {
  const keep = Math.floor(text.length * p);
  let out = text.slice(0, keep);
  for (let i = keep; i < text.length; i++) {
    const ch = text[i];
    out += ch === " " || ch === "·" ? ch : SCRAMBLE[(Math.random() * SCRAMBLE.length) | 0];
  }
  return out;
}

/** Scramble node's text into `text` (stand-in for ScrambleTextPlugin, which writes innerHTML). */
export function scrambleTo(tl, node, text, at, duration = 0.6) {
  node.textContent = "";
  const o = { p: 0 };
  tl.to(o, {
    p: 1, duration, ease: "none",
    onUpdate() { node.textContent = o.p >= 1 ? text : scrambled(text, o.p); },
  }, at);
}

/** Type `text` into node at charsPerSec. `rest` (optional) holds the untyped part, hidden, so layout never jumps. */
export function typeOn(tl, node, text, at, charsPerSec, rest = null) {
  node.textContent = "";
  if (rest) rest.textContent = text;
  const o = { n: 0 };
  tl.to(o, {
    n: text.length, duration: text.length / charsPerSec, ease: "none",
    onUpdate() {
      const n = Math.floor(o.n);
      node.textContent = text.slice(0, n);
      if (rest) rest.textContent = text.slice(n);
    },
  }, at);
}

/** Count from 0 to `amount` in integer rupee steps, Indian format throughout; ends on inr(amount) exactly. */
export function countUp(tl, node, amount, at, duration = 1.4) {
  node.textContent = inr(0);
  const o = { v: 0 };
  tl.to(o, {
    v: amount, duration, ease: "power2.out",
    onUpdate() { node.textContent = inr(o.v >= amount ? amount : Math.round(o.v)); },
    onComplete() { node.textContent = inr(amount); },
  }, at);
}

/** Sticker slam: scale 1.4 -> 1 with a little overshoot. */
export function slam(tl, node, at, rotation = 0) {
  tl.fromTo(node, { scale: 1.4, autoAlpha: 0, rotation }, { scale: 1, autoAlpha: 1, rotation, duration: 0.35, ease: "back.out(2)" }, at);
}

/** One 3px shake, 0.25 s, on a scene root (never on the scaled frame). */
export function shake(tl, node, at) {
  tl.fromTo(node, { x: 0 }, { x: 3, duration: 0.05, repeat: 4, yoyo: true, ease: "none", immediateRender: false }, at);
  tl.set(node, { x: 0 }, ">");
}

/** Time (s) at which an eased tween of `duration` reaches progress `p` (inverse of the ease, by bisection). */
export function timeAtProgress(easeName, duration, p) {
  const ease = gsap.parseEase(easeName);
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (ease(mid) < p) lo = mid; else hi = mid;
  }
  return hi * duration;
}

/** A state switch on the timeline: `on()` once the playhead passes `at`, `off()` before it.
 *  Works when jumping with tl.progress(1), unlike tl.call(). */
export function toggleAt(tl, at, on, off) {
  const o = { p: 0 };
  let state = null;
  tl.fromTo(o, { p: 0 }, {
    p: 1, duration: 0.001, ease: "none", immediateRender: false,
    onUpdate() {
      const next = o.p >= 1;
      if (next !== state) { state = next; (next ? on : off)(); }
    },
  }, at);
}
