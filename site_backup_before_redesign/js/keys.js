// Keyboard and presenter clicker. The mouse does nothing in Stage mode.
export function bindKeys(h) {
  const html = document.documentElement;
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    const dash = html.dataset.mode === "dashboard";

    // Keys that work in both modes.
    if (k === "b" || k === "B" || k === ".") { e.preventDefault(); h.blank(); return; }
    if (k === "f" || k === "F") { e.preventDefault(); h.fullscreen(); return; }

    if (dash) {
      if (k === "Escape" || k === "d" || k === "D") { e.preventDefault(); h.closeDashboard(); }
      return; // Tab, Enter and Space keep their normal meaning on the dashboard.
    }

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
