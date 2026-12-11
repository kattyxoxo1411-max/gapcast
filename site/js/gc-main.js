// GapCast entry point (classic script). Loads fonts and the demo data, then starts Stage or Dashboard mode.
// Works from 127.0.0.1 (start-gapcast.bat) and straight from disk (file://): no modules, no fetch.
(function () {
  "use strict";
  const GC = window.GC;
  const gsap = window.gsap;
  const { el, art } = GC;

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
      }, GC.CONFIG.cursorHideMs);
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
      } catch (e) {
        lock = null;
        stage.wakeNote(true);
      }
    }
    document.addEventListener("visibilitychange", acquire);
    return { acquire, release() { if (lock) { lock.release().catch(() => {}); lock = null; } } };
  }

  /** The visible motion indicator (pill). M toggles motion live in both modes. */
  function motionFlag() {
    const flag = document.getElementById("motion-flag");
    let t = 0;
    const show = (on) => {
      flag.textContent = on ? "Motion on" : "Motion off · press M to turn it on";
      flag.classList.add("is-shown");
      clearTimeout(t);
      t = setTimeout(() => flag.classList.remove("is-shown"), 1800);
    };
    flag.textContent = GC.motion.on ? "Motion on" : "Motion off · press M to turn it on";
    GC.motion.onChange(show);
  }

  /** On-screen presenter controls (Stage). Mouse clicks never move focus, so the clicker keys keep working. */
  function presenter(stage, h) {
    const host = document.getElementById("presenter");
    const btn = (cls, label, children, fn) => {
      const b = el("button", { cls: "pc-btn " + cls, attrs: { type: "button", "aria-label": label, title: label } }, children);
      b.addEventListener("pointerdown", (e) => e.preventDefault());
      b.addEventListener("click", fn);
      return b;
    };
    const auto = btn("pc-auto", "Auto-play (A)", el("span", { text: "Auto" }), () => stage.toggleAuto());
    const motion = btn("pc-motion", "Motion (M)", el("span", { text: "Motion" }), () => GC.motion.toggle());
    host.append(
      btn("pc-prev", "Previous scene (Left arrow)", art.arrow(18, 14, "currentColor", 2.2), () => stage.prev()),
      btn("pc-next", "Next scene (Right arrow)", art.arrow(18, 14, "currentColor", 2.2), () => stage.next()),
      auto, motion,
      btn("pc-full", "Full screen (F)", el("span", { text: "Full screen" }), h.fullscreen),
      btn("pc-dash", "Dashboard (D)", el("span", { text: "Dashboard" }), h.openDashboard));
    const sync = () => {
      auto.setAttribute("aria-pressed", String(stage.auto));
      motion.setAttribute("aria-pressed", String(GC.motion.on));
    };
    stage.onChange(sync);
    GC.motion.onChange(sync);
    sync();
  }

  function bindKeys(h) {
    const html = document.documentElement;
    window.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      const dash = html.dataset.mode === "dashboard";
      // Keys that work in both modes.
      if (k === "b" || k === "B" || k === ".") { e.preventDefault(); h.blank(); return; }
      if (k === "f" || k === "F") { e.preventDefault(); h.fullscreen(); return; }
      if (k === "m" || k === "M") { e.preventDefault(); GC.motion.toggle(); return; }
      if (dash) {
        if (k === "Escape" || k === "d" || k === "D") { e.preventDefault(); h.closeDashboard(); return; }
        if (/^[1-4]$/.test(k)) { e.preventDefault(); h.openCarton(Number(k)); }
        return; // Tab, Enter and Space keep their normal meaning on the dashboard.
      }
      // A focused presenter button handles its own Enter/Space.
      if ((k === "Enter" || k === " ") && e.target instanceof HTMLButtonElement) return;
      let handled = true;
      switch (k) {
        case "ArrowRight": case " ": case "PageDown": case "Enter": if (!e.repeat) h.next(); break;
        case "ArrowLeft": case "PageUp": case "Backspace": if (!e.repeat) h.prev(); break;
        case "a": case "A": h.toggleAuto(); break;
        case "h": case "H": document.body.classList.toggle("hud-hidden"); break;
        case "g": case "G": document.body.classList.toggle("show-guides"); break;
        case "d": case "D": h.openDashboard(); break;
        case "r": case "R": h.restart(); break;
        default:
          if (/^[1-9]$/.test(k)) h.jump(Number(k));
          else handled = false;
      }
      if (handled) e.preventDefault();
    });
  }

  function fail(frame) {
    frame.append(GC.place(el("div", { cls: "s-body", text: "Demo data failed its safety check. Run the engine again: .venv\\Scripts\\python -m engine.build" }), { x: 96, y: 96, w: 1600 }));
    document.documentElement.dataset.ready = "1";
  }

  function main() {
    const note = document.getElementById("boot-note");
    if (note) note.remove(); // the app is running: the "did not start" note is not needed
    const html = document.documentElement;
    const frame = document.getElementById("frame");
    GC.fitFrame(frame);
    const params = readParams();
    gsap.registerPlugin(window.SplitText, window.DrawSVGPlugin, window.ScrollTrigger);
    GC.motion.sync();
    motionFlag();

    let d;
    try { d = GC.loadDemo(); } catch (e) { fail(frame); return; }

    GC.fontsReady().then(() => {
      const stage = GC.createStage({ d, params });
      const dash = GC.createDashboard({ d, params });
      const wake = wakeLock(stage);
      if (params.auto) document.body.classList.add("hud-hidden");
      const toStage = () => { dash.close(); stage.pauseAuto(false); stage.start(); wake.acquire(); };
      const toDash = () => { stage.pauseAuto(true); wake.release(); dash.open(); html.dataset.ready = "1"; };
      const h = {
        next: () => stage.next(),
        prev: () => stage.prev(),
        jump: (i) => stage.jump(i),
        restart: () => stage.restart(),
        toggleAuto: () => stage.toggleAuto(),
        openDashboard: toDash,
        closeDashboard: () => { if (!dash.dismiss()) toStage(); },
        openCarton: (n) => dash.openKey(n),
        blank: () => document.body.classList.toggle("is-blank"),
        fullscreen: () => {
          const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
          if (p && p.catch) p.catch(() => {});
        },
      };
      bindKeys(h);
      presenter(stage, h);
      hideIdleCursor();
      document.addEventListener("click", (e) => {
        const t = e.target instanceof Element ? e.target.closest("#to-stage") : null;
        if (t) toStage();
      });
      if (params.dashboard) toDash(); else toStage();
    });
  }

  main();
})();
