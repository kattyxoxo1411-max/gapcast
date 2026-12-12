// GapCast money orbit (classic script): ONE shared, wide elliptical path around the four-carton constellation.
// Coins, generic notes, cash bundles, invoices, credit-note slips and documents ride the same ring, which turns slowly
// and steadily. One shared rAF loop, transforms + opacity only, paused offscreen, when paused, and when motion is off.
(function () {
  "use strict";
  const GC = window.GC;
  const { el } = GC;

  const KINDS = ["coin", "note", "invoice", "coin", "bundle", "credit", "coin", "note", "doc", "coin", "bundle", "invoice", "note", "coin", "credit", "note"];
  const TILT = 72 * Math.PI / 180; // ring plane tilt (seen from slightly above)

  /** createOrbit(host, { rx, ry, faceZone }) -> controller. host must sit inside a preserve-3d scene, at its centre. */
  GC.createOrbit = function createOrbit(host, opts) {
    const o = opts || {};
    const count = GC.lowPower ? GC.CONFIG.orbit.lowPower : GC.CONFIG.orbit.desktop;
    const rnd = GC.rng(2026);
    const ring = el("div", { cls: "orbit-ring", attrs: { "aria-hidden": "true" } });
    host.append(ring);
    let ci = 0;
    const objs = KINDS.slice(0, count).map((kind, i) => {
      const cur = GC.CURRENCIES[(ci * 5 + 3) % GC.CURRENCIES.length]; // spread the twelve currencies, one each
      if (kind === "coin" || kind === "note" || kind === "bundle") ci += 1;
      const node = el("div", { cls: "orbit-obj k-" + kind, attrs: { "aria-hidden": "true" } }, GC.art.moneyObject(kind, cur));
      host.append(node);
      return { node, kind, phase: (i / count) * Math.PI * 2 + (rnd() - 0.5) * 0.18, rr: 0.94 + rnd() * 0.12, spin: (rnd() - 0.5) * 40, bob: rnd() * Math.PI * 2 };
    });
    let rx = o.rx || 470, ry = o.ry || 330;
    let angle = 0, speed = 1, speedTarget = 1, dim = 1, dimTarget = 1, running = false, visible = true, raf = 0, last = 0;
    const faceHalf = o.faceZone || 0.42; // front arc over the cartons fades so it never covers a label

    function frame(t) {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      speed += (speedTarget - speed) * Math.min(1, dt * 3);
      dim += (dimTarget - dim) * Math.min(1, dt * 4);
      angle += dt * speed * (Math.PI * 2) / GC.CONFIG.orbit.secondsPerTurn;
      render();
      if (running) raf = requestAnimationFrame(frame);
    }
    function render() {
      const ct = Math.cos(TILT), st = Math.sin(TILT);
      for (const ob of objs) {
        const a = angle + ob.phase;
        const lx = Math.cos(a) * rx * ob.rr, ly = Math.sin(a) * ry * ob.rr;
        const x = lx, y = ly * ct, z = ly * st;
        let alpha = 1;
        if (z > 0) { // front half: fade where the ring crosses the cartons
          const k = Math.abs(x) / (rx * faceHalf);
          if (k < 1) alpha = 0.16 + 0.84 * k * k;
        } else {
          alpha = 0.55 + 0.45 * (1 + z / (ry * st)); // back half recedes a little
        }
        ob.node.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px," + z.toFixed(1) + "px) rotate(" + (ob.spin + Math.sin(a * 2 + ob.bob) * 6).toFixed(1) + "deg)";
        ob.node.style.opacity = (Math.max(0, Math.min(1, alpha)) * dim).toFixed(3);
      }
    }
    function want() { return GC.motion.on && visible && document.documentElement.dataset.paused !== "1"; }
    function sync() {
      const go = want();
      if (go && !running) { running = true; last = 0; raf = requestAnimationFrame(frame); }
      else if (!go && running) { running = false; cancelAnimationFrame(raf); }
      if (!go) render();
    }
    function size(w) {
      rx = Math.max(150, w * 0.5);
      ry = rx * 0.7;
      ring.style.width = (rx * 2) + "px";
      ring.style.height = (ry * 2) + "px";
      ring.style.marginLeft = (-rx) + "px";
      ring.style.marginTop = (-ry) + "px";
      render();
    }
    const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; sync(); }, { threshold: 0 });
    io.observe(host);
    GC.motion.onChange(sync);
    render();
    return {
      sync, size,
      slow(on) { speedTarget = on ? 0.4 : 1; },
      dimTo(v) { dimTarget = v; if (!running) { dim = v; render(); } },
    };
  };
})();
