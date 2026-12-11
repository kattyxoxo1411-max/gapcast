// GapCast entry point. Loads fonts and demo data, then starts Stage or Dashboard mode.
import { CONFIG } from "./config.js";
import { createDashboard } from "./dashboard.js";
import { loadDemo } from "./data.js";
import { el, place } from "./dom.js";
import { fitFrame, fontsReady } from "./frame.js";
import { bindKeys } from "./keys.js";
import { createStage } from "./stage.js";

const { gsap, SplitText, DrawSVGPlugin } = window;
gsap.registerPlugin(SplitText, DrawSVGPlugin);

/** Strict URL whitelist. Values are only compared, never written into the page. */
function readParams() {
  const q = new URLSearchParams(window.location.search);
  const scene = q.get("scene");
  return Object.freeze({
    auto: q.get("auto") === "1",
    scene: scene !== null && /^[1-9]$/.test(scene) ? Number(scene) : 1,
    still: q.get("still") === "1",
    dashboard: q.get("mode") === "dashboard",
  });
}

function hideIdleCursor() {
  let timer = 0;
  const arm = () => {
    document.body.classList.remove("cursor-hidden");
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (document.documentElement.dataset.mode === "stage") document.body.classList.add("cursor-hidden");
    }, CONFIG.cursorHideMs);
  };
  window.addEventListener("mousemove", arm, { passive: true });
  arm();
}

function wakeLock(stage) {
  let lock = null;
  const want = () => document.documentElement.dataset.mode === "stage" && document.visibilityState === "visible";
  async function acquire() {
    if (!want() || lock) return;
    try {
      if (!("wakeLock" in navigator)) throw new Error("unsupported");
      lock = await navigator.wakeLock.request("screen");
      stage.wakeNote(false);
      lock.addEventListener("release", () => { lock = null; });
    } catch {
      lock = null;
      stage.wakeNote(true);
    }
  }
  document.addEventListener("visibilitychange", acquire);
  return {
    acquire,
    release() { if (lock) { lock.release().catch(() => {}); lock = null; } },
  };
}

async function main() {
  document.getElementById("boot-note")?.remove(); // the app is running: the "did not start" note is not needed
  const html = document.documentElement;
  const frame = document.getElementById("frame");
  fitFrame(frame);
  const params = readParams();
  await fontsReady();

  let d;
  try {
    d = await loadDemo();
  } catch {
    frame.append(place(el("div", { cls: "body", text: "Demo data failed its safety check. Run the engine again: .venv\\Scripts\\python -m engine.build" }), { x: 96, y: 96, w: 1600 }));
    html.dataset.ready = "1";
    return;
  }

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const stage = createStage({ d, params });
  const dash = createDashboard({ d, reducedMotion: () => reduce.matches });
  const wake = wakeLock(stage);
  if (params.auto) document.body.classList.add("hud-hidden");

  const toStage = () => {
    dash.close();
    stage.pauseAuto(false);
    stage.start();
    wake.acquire();
  };
  const toDash = () => {
    stage.pauseAuto(true);
    wake.release();
    dash.open();
  };

  bindKeys({
    next: () => stage.next(),
    prev: () => stage.prev(),
    jump: (i) => stage.jump(i),
    restart: () => stage.restart(),
    toggleAuto: () => stage.toggleAuto(),
    openDashboard: toDash,
    closeDashboard: () => { if (!dash.dismiss()) toStage(); },
    blank: () => document.body.classList.toggle("is-blank"),
    fullscreen: () => {
      const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
      if (p && p.catch) p.catch(() => {});
    },
  });
  hideIdleCursor();

  if (params.dashboard) {
    toDash();
    html.dataset.ready = "1";
  } else {
    toStage();
  }
}

main();
