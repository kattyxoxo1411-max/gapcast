// GapCast entry point (classic script). Loads fonts and the demo data, then starts Stage (default) or Dashboard.
// Works from 127.0.0.1 (start-gapcast.bat) and straight from disk (file://): no modules, no fetch.
(function () {
  "use strict";
  const GC = window.GC;
  const gsap = window.gsap;
  const { el } = GC;

  /** Strict URL whitelist. Values are only compared, never written into the page. */
  function readParams() {
    const q = new URLSearchParams(window.location.search);
    const scene = q.get("scene");
    return Object.freeze({
      scene: scene !== null && /^[1-9]$/.test(scene) ? Number(scene) : 1,
      still: q.get("still") === "1",
      dashboard: q.get("mode") === "dashboard",
      hud: q.get("auto") !== "1", // ?auto=1 used to start auto-advance; scenes never advance by themselves now, so it only hides the bar
    });
  }

  function motionFlag() {
    const flag = document.getElementById("motion-flag");
    let t = 0;
    GC.motion.onChange((on) => {
      flag.textContent = on ? "Motion on" : "Motion reduced · press M to turn it back on";
      flag.classList.add("is-shown");
      clearTimeout(t);
      t = setTimeout(() => flag.classList.remove("is-shown"), 1800);
    });
  }

  function fail() {
    const root = document.getElementById("stage");
    root.append(el("p", { cls: "boot-fail", text: "Demo data failed its safety check. Run the engine again: .venv\\Scripts\\python -m engine.build" }));
    document.documentElement.dataset.ready = "1";
  }

  function main() {
    const note = document.getElementById("boot-note");
    if (note) note.remove();
    const html = document.documentElement;
    const params = readParams();
    gsap.registerPlugin(window.DrawSVGPlugin, window.ScrollTrigger);
    GC.motion.sync();
    motionFlag();

    let d;
    try { d = GC.loadDemo(); } catch (e) { fail(); return; }

    GC.fontsReady().then(() => {
      const stage = GC.createStage({ d, params });
      const dash = GC.createDashboard({ d, params });
      if (!params.hud) document.body.classList.add("hud-hidden");
      let stageY = 0;
      const toDash = () => {
        if (html.dataset.mode === "dashboard") return;
        stage.closePanel();
        stageY = window.scrollY;
        html.dataset.mode = "dashboard";
        stage.hide();
        dash.open();
        html.dataset.ready = "1";
      };
      const toStage = () => {
        if (html.dataset.mode === "stage") return;
        dash.close();
        html.dataset.mode = "stage";
        stage.show();
        window.scrollTo(0, stageY);
        html.dataset.ready = "1";
      };
      document.addEventListener("click", (e) => {
        const t = e.target instanceof Element ? e.target : null;
        if (!t) return;
        if (t.closest("#to-dashboard, #to-dashboard-2")) toDash();
        else if (t.closest("#to-stage, #to-stage-2")) toStage();
      });

      window.addEventListener("keydown", (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const k = e.key;
        const inField = e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable]");
        if (inField) return;
        const dashMode = html.dataset.mode === "dashboard";
        if (k === "m" || k === "M") { e.preventDefault(); GC.motion.toggle(); return; }
        if (k === "f" || k === "F") {
          e.preventDefault();
          const p = document.fullscreenElement ? document.exitFullscreen() : html.requestFullscreen();
          if (p && p.catch) p.catch(() => {});
          return;
        }
        if (k === "b" || k === "B" || k === ".") { e.preventDefault(); document.body.classList.toggle("is-blank"); return; }
        if (dashMode) {
          if (k === "Escape") { e.preventDefault(); if (!dash.dismiss()) toStage(); }
          else if (k === "d" || k === "D") { e.preventDefault(); if (!dash.dismiss()) toStage(); }
          return; // Tab, Enter, Space and arrows keep their normal meaning on the dashboard.
        }
        if (stage.panelOpen) { if (k === "Escape") { e.preventDefault(); stage.closePanel(); } return; }
        const onButton = e.target instanceof HTMLButtonElement || (e.target instanceof Element && e.target.closest("[role='button']"));
        let handled = true;
        switch (k) {
          case "ArrowRight": case "PageDown": case "j": case "J": if (!e.repeat) stage.next(); break;
          case "ArrowLeft": case "PageUp": case "k": case "K": if (!e.repeat) stage.prev(); break;
          case "p": case "P": stage.togglePause(); break;
          case "r": case "R": stage.replay(); break;
          case "h": case "H": document.body.classList.toggle("hud-hidden"); break;
          case "d": case "D": toDash(); break;
          default:
            if (/^[1-9]$/.test(k) && !onButton) stage.jump(Number(k));
            else handled = false;
        }
        if (handled) e.preventDefault();
      });

      if (params.dashboard) { toDash(); }
      else { html.dataset.mode = "stage"; stage.show(); stage.start(params.scene); html.dataset.ready = "1"; }
    });
  }

  main();
})();
