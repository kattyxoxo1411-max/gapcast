// Stage mode: persistent layer, scene player, transitions, auto-advance, HUD, guides.
import { CONFIG } from "./config.js";
import { el, place } from "./dom.js";
import { dotDate, pad2 } from "./format.js";
import { barcode, crosshair, star } from "./icons.js";
import s1 from "./scenes/01-boot.js";
import s2 from "./scenes/02-problem.js";
import s3 from "./scenes/03-files.js";
import s4 from "./scenes/04-forecast.js";
import s5 from "./scenes/05-owed.js";
import s6 from "./scenes/06-whatif.js";
import s7 from "./scenes/07-message.js";
import s8 from "./scenes/08-honest.js";
import s9 from "./scenes/09-outro.js";

const { gsap } = window;
export const SCENES = [s1, s2, s3, s4, s5, s6, s7, s8, s9];
const TICKER = ["See the gap", "Claim the cash", "13-week cash forecast", "Money suppliers owe you", "Code does the maths", "The owner decides", "Demo · fictional data"];

function buildPersist(d, layer) {
  const W = CONFIG.stage.width;
  const logo = el("div", { cls: "p-logo p-dim" }, el("span", { text: "GAPCAST.EXE" }), star(18), el("span", { cls: "v", text: "v0.1" }));
  const vertical = el("div", { cls: "p-vertical p-dim", text: `${d.weeks.length}-WEEK CASH FORECAST // MONEY SUPPLIERS OWE` });
  const readout = el("div", { cls: "p-readout p-dim" });
  const fict = el("div", { cls: "p-fict p-dim" }, barcode("ALL NAMES & NUMBERS FICTIONAL", 150, 26), el("span", { text: "ALL NAMES & NUMBERS FICTIONAL" }));
  const crosses = ["tl", "tr", "bl", "br"].map((c) => el("div", { cls: `p-cross p-dim ${c}` }, crosshair(32)));
  const run = () => el("div", { cls: "ticker-run" }, ...TICKER.flatMap((t) => [el("span", { text: t.replace("13-week", `${d.weeks.length}-week`) }), star(22, "#0A0A0A")]));
  const track = el("div", { cls: "ticker-track" }, run(), run());
  const ticker = el("div", { cls: "ticker" }, track);
  layer.append(logo, vertical, readout, fict, ...crosses, ticker);
  return {
    track,
    setReadout(text) {
      readout.textContent = `AS OF ${dotDate(d.meta.as_of)} · ${text} · ${d.meta.distributor.toUpperCase()}`;
    },
    width: W,
  };
}

function buildHud(hud) {
  const bar = el("div", { cls: "hud-bar" });
  const text = el("div", { cls: "hud-text" });
  const note = el("div", { cls: "hud-note", text: "WAKE LOCK OFF: SET SCREEN SLEEP TO NEVER" });
  note.hidden = true;
  hud.append(bar, text, note);
  return { bar, text, note };
}

function buildGuides(g) {
  const { width: W, height: H } = CONFIG.stage;
  const m = Math.round(CONFIG.margin * W);
  const b = CONFIG.speakerBand;
  g.append(
    place(el("div", { cls: "g-margin" }), { x: m, y: m, w: W - 2 * m, h: H - 2 * m }),
    place(el("div", { cls: "g-band" }), { x: b.x0 * W, y: b.y0 * H, w: (b.x1 - b.x0) * W, h: (b.y1 - b.y0) * H }),
    place(el("div", { cls: "g-label", text: "SPEAKER BAND · ONLY TICKER AND TEXTURE HERE" }), { x: b.x0 * W + 16, y: b.y0 * H + 16 }),
    place(el("div", { cls: "g-label", text: "96 PX PROJECTOR MARGIN" }), { x: m + 12, y: m + 12 }),
  );
}

export function createStage({ d, params }) {
  const html = document.documentElement;
  const scenesEl = document.getElementById("scenes");
  const wipe = document.getElementById("wipe");
  const persist = buildPersist(d, document.getElementById("persist"));
  const hud = buildHud(document.getElementById("hud"));
  buildGuides(document.getElementById("guides"));
  const panel = el("div", { cls: "wipe-panel" });
  const slices = [0, 1, 2].map(() => el("div", { cls: "glitch-slice" }));
  wipe.append(panel, ...slices);

  const still = params.still;
  html.classList.toggle("is-still", still);
  // The ticker scrolls by CSS (compositor thread), so it stays smooth while the main thread builds a scene.
  // Speed: 80 px/s. One run is half the track, so the loop is seamless.
  persist.track.style.setProperty("--ticker-dur", `${(persist.track.firstChild.offsetWidth / 80).toFixed(2)}s`);
  let reduced = false;
  let auto = params.auto;
  let cur = null;
  let busy = false;
  let autoCall = null;
  let pre = null; // the next scene, built ahead and hidden, so a transition never has to build one
  let preCall = null;
  let started = false;

  // Ambient motion lives in matchMedia, so it is reverted automatically if reduced motion switches on.
  const mm = gsap.matchMedia();
  mm.add({ reduce: "(prefers-reduced-motion: reduce)", full: "(prefers-reduced-motion: no-preference)" }, (c) => {
    reduced = c.conditions.reduce;
    if (reduced || still) return undefined;
    gsap.to("#grain", { x: () => gsap.utils.random(-90, 90, 3), y: () => gsap.utils.random(-90, 90, 3), duration: 0.12, ease: "steps(1)", repeat: -1, repeatRefresh: true });
    gsap.to("#halftone", { x: 70, y: -36, duration: 9, ease: "sine.inOut", repeat: -1, yoyo: true });
    return undefined;
  });

  function setHud(i) {
    hud.text.textContent = `${pad2(i)}/${pad2(SCENES.length)} · ${auto ? "AUTO" : "MANUAL"}`;
    const sx = i / SCENES.length;
    if (reduced || still) gsap.set(hud.bar, { scaleX: sx });
    else gsap.to(hud.bar, { scaleX: sx, duration: 0.3, ease: "steps(4)" });
    html.dataset.auto = auto ? "1" : "0";
  }

  function mount(i) {
    const scene = SCENES[i - 1];
    const root = el("div", { cls: "scene", data: { scene: i } });
    scenesEl.append(root);
    const tl = gsap.timeline({ paused: true });
    let api = {};
    const t0 = performance.now();
    const ctx = gsap.context(() => { api = scene.build({ d, root, tl }) || {}; });
    performance.measure(`gapcast:build:${i}`, { start: t0, end: performance.now() }); // read by the perf test
    return { i, root, tl, ctx, idle: api.idle, idling: false };
  }

  function unmount(m) {
    m.tl.kill();
    m.ctx.kill(); // kill, never revert: SplitText's revert writes HTML strings (blocked by Trusted Types)
    m.root.remove();
  }

  function startIdle(m) {
    if (m.idling || still || reduced || !m.idle || m !== cur) return;
    m.idling = true;
    m.ctx.add(() => m.idle());
  }

  function finish(m) {
    m.tl.progress(1).pause();
    startIdle(m);
    schedulePre(m, 0.05); // nothing is animating in, so build the next scene almost at once
  }

  function play(m) {
    if (still || reduced) { finish(m); return; }
    m.tl.eventCallback("onComplete", () => { startIdle(m); schedulePre(m, 0.4); });
    m.tl.play(0);
  }

  // Pre-build: once a scene has finished entering, build the next one hidden. Building costs 35-75 ms
  // on this laptop (DOM + first layout); doing it here keeps every transition free of long tasks.
  function nextIndex(i) {
    if (i < SCENES.length) return i + 1;
    return auto ? 1 : 0;
  }
  function schedulePre(m, delay = 0.4) {
    if (preCall) { preCall.kill(); preCall = null; }
    if (still) return;
    preCall = gsap.delayedCall(delay, () => {
      preCall = null;
      if (m !== cur) return;
      const j = nextIndex(m.i);
      if (!j || (pre && pre.i === j)) return;
      if (pre) unmount(pre);
      pre = mount(j);
      pre.root.style.visibility = "hidden";
    });
  }
  function take(i) {
    if (pre && pre.i === i) {
      const m = pre;
      pre = null;
      m.root.style.visibility = "";
      return m;
    }
    if (pre) { unmount(pre); pre = null; }
    return mount(i);
  }

  // i = the scene now on screen (or arriving): during a wipe, cur is still the old scene.
  function scheduleAuto(i = cur ? cur.i : 0) {
    if (autoCall) { autoCall.kill(); autoCall = null; }
    if (!auto || !i) return;
    autoCall = gsap.delayedCall(CONFIG.durations[i - 1], () => {
      autoCall = null;
      if (i < SCENES.length) show(i + 1, "play");
      else show(1, "play", true);
    });
  }

  function announce(i) {
    html.dataset.scene = String(i);
    setHud(i);
    persist.setReadout(SCENES[i - 1].readout(d));
  }

  function show(i, how, glitch = false) {
    if (busy) return;
    if (preCall) { preCall.kill(); preCall = null; }
    const prev = cur;
    announce(i);
    const swap = () => {
      if (prev) unmount(prev);
      cur = take(i);
      if (how === "play") play(cur); else finish(cur);
      html.dataset.ready = "1";
    };
    if (!prev || still) { swap(); scheduleAuto(i); return; }
    busy = true;
    const done = () => { busy = false; };
    if (reduced) {
      // Reduced motion: a 0.2 s opacity crossfade to the finished state.
      const old = prev;
      cur = take(i);
      finish(cur);
      gsap.fromTo(cur.root, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: "none" });
      gsap.to(old.root, { autoAlpha: 0, duration: 0.2, ease: "none", onComplete: () => { unmount(old); done(); } });
    } else if (glitch) {
      // Hard cut with a 2-frame glitch slice (9 -> 1 in auto). Small dark slices, never a white flash.
      const t = gsap.timeline({ onComplete: done });
      t.set(wipe, { autoAlpha: 1 });
      t.set(slices, { autoAlpha: 1, y: (k) => 180 + k * 290 + gsap.utils.random(-60, 60, 1), height: (k) => [70, 120, 50][k], x: (k) => [-48, 36, -20][k] });
      t.add(swap);
      t.set(slices, { autoAlpha: 0 }, "+=0.07");
      t.set(wipe, { autoAlpha: 0 });
    } else {
      // Stepped wipe: a black panel with acid edges sweeps across; scenes swap while covered.
      const t = gsap.timeline({ onComplete: done });
      const half = CONFIG.transitionSec / 2;
      t.set(wipe, { autoAlpha: 1 });
      t.fromTo(panel, { xPercent: -102 }, { xPercent: 0, duration: half, ease: "steps(5)" });
      t.add(swap);
      t.to(panel, { xPercent: 102, duration: half, ease: "steps(5)" });
      t.set(wipe, { autoAlpha: 0 });
    }
    scheduleAuto(i);
  }

  return {
    start() {
      if (started) return;
      started = true;
      gsap.set(slices, { autoAlpha: 0 });
      show(params.scene, params.still ? "finished" : "play");
    },
    next() {
      if (busy || !cur) return;
      if (cur.tl.progress() < 1) { finish(cur); return; } // first press completes the entrance
      if (cur.i < SCENES.length) show(cur.i + 1, "play");
      else if (auto) show(1, "play", true);
    },
    prev() {
      if (busy || !cur || cur.i <= 1) return;
      show(cur.i - 1, "finished");
    },
    jump(i) {
      if (busy || !cur) return;
      if (i === cur.i) { finish(cur); return; }
      show(i, "finished");
    },
    restart() {
      if (busy || !cur) return;
      show(1, "play");
    },
    toggleAuto() {
      auto = !auto;
      if (cur) { setHud(cur.i); schedulePre(cur); } // at scene 9 the next scene depends on auto
      scheduleAuto();
    },
    pauseAuto(paused) {
      if (paused) { if (autoCall) autoCall.pause(); } else if (autoCall) autoCall.resume();
    },
    wakeNote(on) { hud.note.hidden = !on; },
    get scene() { return cur ? cur.i : 0; },
  };
}
