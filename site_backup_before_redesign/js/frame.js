// Scales the fixed 1920x1080 logical frame to fit any window with one transform, letterboxed and centred.
import { CONFIG } from "./config.js";

const { width: W, height: H } = CONFIG.stage;

export function fitFrame(frame) {
  const apply = () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const s = Math.min(vw / W, vh / H);
    const x = Math.round((vw - W * s) / 2);
    const y = Math.round((vh - H * s) / 2);
    frame.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    frame.dataset.scale = String(s);
    frame.dataset.ox = String(x);
    frame.dataset.oy = String(y);
  };
  apply();
  window.addEventListener("resize", apply, { passive: true });
  return apply;
}

/** Wait until every face GapCast uses is loaded, so nothing renders in a fallback font. */
export async function fontsReady() {
  const faces = [
    "800 96px Unbounded", "700 96px Unbounded", "700 96px 'GC Rupee'", "800 96px 'GC Rupee'",
    "400 32px 'JetBrains Mono'", "700 32px 'JetBrains Mono'", "400 20px Silkscreen",
  ];
  await Promise.all(faces.map((f) => document.fonts.load(f, f.includes("Rupee") ? "₹" : "A0−")));
  await document.fonts.ready;
}
