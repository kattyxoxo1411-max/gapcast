// GapCast money layer: a supporting visual language of original, generic cash objects on a <canvas>.
// Loose notes (guilloche-style linework, denomination numerals, currency codes; no real banknote art, portraits,
// emblems or serial numbers), coins, banded bundles and paperwork (invoices, claim slips, credit notes, ledger,
// statement). Every rupee figure printed on the paperwork comes from demo.json.
// Performance: sprites are pre-rendered once per depth layer (the NEAR layer's soft blur is baked in, never a
// runtime filter); each frame only moves and draws them (transform + opacity). Particles are pooled, capped
// (60 desktop / 25 low-power), paused offscreen and when motion is off. One loop: GSAP's ticker.
(function () {
  "use strict";
  const GC = window.GC;
  const P = GC.art.P;
  const money = (GC.money = Object.create(null));

  const FONT_UI = "'Inter Tight', sans-serif";
  const FONT_NUM = "'IBM Plex Mono', monospace";
  const SYMBOLS = [ // ~70% INR; other currencies are supporting texture only (symbols and codes, no amounts)
    { sym: "₹", code: "INR", w: 7 }, { sym: "$", code: "USD", w: 1 }, { sym: "€", code: "EUR", w: 1 },
    { sym: "£", code: "GBP", w: 0.5 }, { sym: "¥", code: "JPY", w: 0.5 }, { sym: "AED", code: "AED", w: 0.5 },
  ];
  const DENOMS = { INR: ["500", "200", "100"], USD: ["100", "20"], EUR: ["50", "20"], GBP: ["20", "10"], JPY: ["1000"], AED: ["100", "50"] };

  // ------------------------------------------------------------------ painters (unit sizes; caller scales)
  function guilloche(ctx, cx, cy, R, loops, color, alpha, lw) {
    ctx.save();
    ctx.strokeStyle = color; ctx.globalAlpha *= alpha; ctx.lineWidth = lw;
    for (let k = 0; k < loops; k++) {
      ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const t = (i / 180) * Math.PI * 2;
        const r = R * (0.62 + 0.22 * Math.sin(7 * t + k * 0.9) + 0.08 * Math.sin(13 * t - k));
        const x = cx + r * Math.cos(t) * 1.35, y = cy + r * Math.sin(t) * 0.82;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Loose note, 200 x 96. o = {sym, code, denom, tone: "mint"|"paper"} */
  function paintNote(ctx, o) {
    const w = 200, h = 96;
    ctx.fillStyle = o.tone === "mint" ? P.mint : P.paperShade;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = P.sage; ctx.lineWidth = 1.2; ctx.strokeRect(0.6, 0.6, w - 1.2, h - 1.2);
    ctx.globalAlpha = 0.55; ctx.lineWidth = 0.6; ctx.strokeRect(6, 6, w - 12, h - 12); ctx.globalAlpha = 1;
    guilloche(ctx, 128, 50, 34, 5, P.sage, 0.45, 0.6);
    // medallion with the currency symbol (geometric, no portrait or emblem)
    ctx.fillStyle = P.sage; ctx.globalAlpha = 0.1; ctx.beginPath(); ctx.arc(40, 48, 27, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = P.sage; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(40, 48, 27, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(40, 48, 22, 0, Math.PI * 2); ctx.globalAlpha = 0.5; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = P.forest; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = (o.sym.length > 1 ? "600 15px " : "600 30px ") + FONT_UI;
    ctx.fillText(o.sym, 40, 50);
    ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
    ctx.font = "600 22px " + FONT_NUM; ctx.fillText(o.denom, w - 12, 28);
    ctx.textAlign = "left"; ctx.fillStyle = P.sage;
    ctx.font = "500 10px " + FONT_NUM; ctx.fillText(o.code, 76, 22);
    ctx.font = "500 12px " + FONT_NUM; ctx.fillText(o.denom, 76, h - 12);
    // micro-line of dots (security-print feel, no serial number)
    for (let x = 120; x < w - 14; x += 4) { ctx.fillRect(x, h - 15, 1.2, 1.2); }
  }

  /** Coin, 64 x 64. Muted metallic finish: a gradient between palette tokens only (paper → paper-shade → sage). */
  function paintCoin(ctx, o) {
    const c = 32, r = 30;
    const g = ctx.createRadialGradient(c - 9, c - 10, 2, c, c, r);
    g.addColorStop(0, P.paper); g.addColorStop(0.55, P.paperShade); g.addColorStop(1, P.sage);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = P.sage; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.globalAlpha = 0.55; ctx.lineWidth = 1;
    for (let i = 0; i < 56; i++) { // reeded edge
      const a = (i / 56) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * (r - 4), c + Math.sin(a) * (r - 4)); ctx.lineTo(c + Math.cos(a) * (r - 0.5), c + Math.sin(a) * (r - 0.5)); ctx.stroke();
    }
    ctx.globalAlpha = 0.6; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.arc(c, c, r - 8, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = P.forest; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = (o.sym.length > 1 ? "600 12px " : "600 24px ") + FONT_UI;
    ctx.fillText(o.sym, c, c + 1);
  }

  /** Banded bundle, 212 x 112: layered notes, slight offsets, a paper band. */
  function paintBundle(ctx, o) {
    for (let k = 3; k >= 0; k--) {
      ctx.save();
      ctx.translate(4 + k * 2.2, 4 + k * 3.2);
      paintNote(ctx, o);
      if (k) { ctx.fillStyle = P.sage; ctx.globalAlpha = 0.06 * k; ctx.fillRect(0, 0, 200, 96); }
      ctx.restore();
    }
    const bx = 98, bw = 30;
    ctx.fillStyle = P.paper; ctx.fillRect(bx, 2, bw, 108);
    ctx.strokeStyle = P.sage; ctx.lineWidth = 0.8; ctx.strokeRect(bx + 0.4, 2.4, bw - 0.8, 107.2);
    ctx.fillStyle = P.ember; ctx.fillRect(bx, 10, bw, 3); ctx.fillRect(bx, 99, bw, 3);
    ctx.save(); ctx.translate(bx + bw / 2 + 4, 56); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = P.forest; ctx.textAlign = "center"; ctx.font = "600 11px " + FONT_NUM;
    ctx.fillText(o.code + " · " + o.denom, 0, 0); ctx.restore();
  }

  /** Paperwork, 168 x 214: real headings, columns and demo.json values. o = {title, sub, rows: [[l, r]], total, stamp} */
  function paintPaper(ctx, o) {
    const w = 168, h = 214;
    ctx.fillStyle = P.paper; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = P.sage; ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
    // folded corner (2 tonal steps)
    ctx.fillStyle = P.paperShade; ctx.beginPath(); ctx.moveTo(w - 22, 0); ctx.lineTo(w, 22); ctx.lineTo(w - 22, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.forest; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.font = "600 12.5px " + FONT_UI; ctx.fillText(o.title, 12, 24);
    ctx.fillStyle = P.sage; ctx.font = "400 8.5px " + FONT_NUM; ctx.fillText(o.sub, 12, 38);
    ctx.fillRect(12, 46, w - 24, 0.8);
    ctx.font = "500 7.5px " + FONT_NUM; ctx.fillText(o.cols[0], 12, 58); ctx.textAlign = "right"; ctx.fillText(o.cols[1], w - 12, 58);
    let y = 74;
    ctx.font = "400 8.5px " + FONT_NUM;
    for (const [l, r] of o.rows) {
      ctx.fillStyle = P.forest; ctx.textAlign = "left"; ctx.fillText(l, 12, y); ctx.textAlign = "right"; ctx.fillText(r, w - 12, y);
      ctx.fillStyle = P.sage; ctx.globalAlpha = 0.35; ctx.fillRect(12, y + 5, w - 24, 0.6); ctx.globalAlpha = 1;
      y += 17;
    }
    if (o.total) {
      ctx.fillStyle = P.forest; ctx.fillRect(12, y - 6, w - 24, 1);
      ctx.font = "600 9.5px " + FONT_NUM; ctx.textAlign = "left"; ctx.fillText(o.total[0], 12, y + 9);
      ctx.textAlign = "right"; ctx.fillText(o.total[1], w - 12, y + 9);
    }
    if (o.stamp) {
      ctx.save(); ctx.translate(98, 172); ctx.rotate(-0.21);
      ctx.strokeStyle = P.ember; ctx.lineWidth = 2.4; ctx.strokeRect(-46, -17, 92, 34);
      ctx.lineWidth = 0.8; ctx.strokeRect(-42, -13, 84, 26);
      ctx.fillStyle = P.ember; ctx.font = "600 19px " + FONT_UI; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(o.stamp, 0, 1); ctx.restore();
    }
  }

  const PAINT = {
    note: { w: 200, h: 96, paint: paintNote },
    coin: { w: 64, h: 64, paint: paintCoin },
    bundle: { w: 212, h: 112, paint: paintBundle },
    paper: { w: 168, h: 214, paint: paintPaper },
  };

  /** Paperwork specs built from demo.json (never invented figures). */
  function paperSpecs(d) {
    const F = GC.fmt;
    const specs = [];
    d.claims.filter((c) => c.top3).forEach((c) => specs.push({
      title: "Claim slip · " + F.pad2(c.rank), sub: c.supplier + " · " + c.days_pending + " days",
      cols: ["BILL", "STATUS"], rows: c.bills.slice(0, 3).map((b) => [b, "OPEN"]), total: ["CLAIM", F.inr(c.amount)], stamp: "CLAIM" }));
    const credit = d.claims.find((c) => c.reason_type === "damage_credit") || d.claims[1];
    specs.push({ title: "Credit note · pending", sub: credit.supplier, cols: ["BILL", "AMOUNT"],
      rows: credit.bills.map((b) => [b, F.inr(credit.amount)]), total: ["DUE TO YOU", F.inr(credit.amount)] });
    specs.push({ title: "Sales invoices", sub: d.meta.distributor.replace(" (fictional)", ""), cols: ["WEEK OF", "CASH IN"],
      rows: d.weeks.slice(0, 5).map((w) => [w.label, F.inr(w.cash_in)]) });
    specs.push({ title: "Cash ledger", sub: "Closing by week", cols: ["WEEK OF", "CLOSING"],
      rows: d.weeks.slice(0, 6).map((w) => [w.label, F.inr(w.closing)]) });
    const big = d.big_payments[0];
    specs.push({ title: "Bank statement", sub: "As of " + F.dotDate(d.meta.as_of), cols: ["LINE", "AMOUNT"],
      rows: [["Opening", F.inr(d.opening_balance)]].concat(big ? [[big.payee, F.MINUS + F.inr(big.amount)]] : []) });
    return specs;
  }

  /** Paint one object into a 2D context at unit size (used by the style tile and by the sprite cache). */
  money.paint = function paint(ctx, kind, spec) { PAINT[kind].paint(ctx, spec); };
  money.size = (kind) => ({ w: PAINT[kind].w, h: PAINT[kind].h });
  money.paperSpecs = paperSpecs;
  money.noteSpec = function noteSpec(i, tone) {
    const s = SYMBOLS[i % SYMBOLS.length];
    const den = DENOMS[s.code];
    return { sym: s.sym, code: s.code, denom: den[i % den.length], tone: tone || "paper" };
  };

  // ------------------------------------------------------------------ the layer
  const LAYERS = [ // depth: scale, opacity, speed, baked blur (px at unit size)
    { name: "far", scale: 0.36, alpha: 0.3, speed: 0.5, blur: 0, share: 0.42 },
    { name: "mid", scale: 0.62, alpha: 0.88, speed: 1, blur: 0, share: 0.4 },
    { name: "near", scale: 1.05, alpha: 0.5, speed: 1.6, blur: 3.2, share: 0.18 },
  ];

  function pickSymbol(r) {
    const total = SYMBOLS.reduce((a, s) => a + s.w, 0);
    let x = r() * total;
    for (const s of SYMBOLS) { x -= s.w; if (x <= 0) return s; }
    return SYMBOLS[0];
  }

  /**
   * new MoneyLayer({canvas, d, seed, max, tone: "dark"|"light", width, height, avoid: () => [{x,y,w,h}], allow: {x,y,w,h}})
   * width/height are layer units (stage px for Stage, CSS px for the dashboard hero).
   */
  class MoneyLayer {
    constructor(o) {
      this.canvas = o.canvas;
      this.ctx = o.canvas.getContext("2d", { alpha: true });
      this.d = o.d;
      this.W = o.width; this.H = o.height;
      this.max = o.max || (GC.lowPower ? GC.CONFIG.money.lowPower : GC.CONFIG.money.desktop);
      this.avoidFn = o.avoid || (() => []);
      this.avoidRects = [];
      this.tone = o.tone || "dark";
      this.rand = GC.rng(o.seed || GC.CONFIG.money.seed);
      this.px = 1;
      this.sprites = new Map();
      this.parts = [];
      this.running = false;
      this.visible = true;
      this.enabled = GC.motion.on;
      this.time = 0;
      this.tick = this.tick.bind(this);
      this.specs = paperSpecs(o.d);
      this.build();
      if ("IntersectionObserver" in window) {
        this.io = new IntersectionObserver((es) => { this.visible = es[0].isIntersecting; this.sync(); }, { threshold: 0 });
        this.io.observe(this.canvas);
      }
      this.onVis = () => this.sync();
      document.addEventListener("visibilitychange", this.onVis);
      this.offMotion = GC.motion.onChange((on) => { this.enabled = on; this.sync(); });
    }

    build() {
      const r = this.rand;
      const kinds = [["note", 0.36], ["coin", 0.26], ["bundle", 0.1], ["paper", 0.28]];
      for (let i = 0; i < this.max; i++) {
        let x = r(), kind = "note";
        for (const [k, s] of kinds) { x -= s; if (x <= 0) { kind = k; break; } }
        let li = 0, y = r();
        for (let k = 0; k < LAYERS.length; k++) { y -= LAYERS[k].share; if (y <= 0) { li = k; break; } }
        if (y > 0) li = LAYERS.length - 1;
        const sym = pickSymbol(r);
        const den = DENOMS[sym.code];
        let spec;
        if (kind === "paper") spec = this.specs[Math.floor(r() * this.specs.length)];
        else spec = { sym: sym.sym, code: sym.code, denom: den[Math.floor(r() * den.length)], tone: r() < 0.35 ? "mint" : "paper" };
        const L = LAYERS[li];
        this.parts.push({
          kind, spec, li, key: kind + "|" + JSON.stringify(spec) + "|" + li,
          x: r() * this.W, y: r() * this.H,
          vx: (6 + r() * 12) * L.speed, vy: (r() - 0.5) * 4 * L.speed,
          rot: (r() - 0.5) * 0.7, vr: (r() - 0.5) * (kind === "coin" ? 0.5 : 0.08),
          bob: 4 + r() * 10, ph: r() * Math.PI * 2, f: 0.15 + r() * 0.25,
          a: 0, burst: 0, bx: 0, by: 0,
        });
      }
      this.parts.sort((p, q) => p.li - q.li); // far first, near last
    }

    /** Pixels per layer unit (canvas backing store). Re-bakes sprites at the new resolution. */
    resize(width, height, px) {
      if (!(width > 0 && height > 0)) return; // hidden (display: none): keep the last real size
      const sx = this.W > 0 ? width / this.W : 1, sy = this.H > 0 ? height / this.H : 1;
      if (sx !== 1 || sy !== 1) this.parts.forEach((p) => { p.x *= sx; p.y *= sy; }); // keep the composition
      this.W = width; this.H = height;
      this.px = Math.min(2.5, Math.max(0.5, px));
      this.canvas.width = Math.round(width * this.px);
      this.canvas.height = Math.round(height * this.px);
      this.sprites.clear();
      this.refreshAvoid();
      if (!this.running) this.draw(0);
    }

    sprite(p) {
      let s = this.sprites.get(p.key);
      if (s) return s;
      const L = LAYERS[p.li], base = PAINT[p.kind];
      const k = L.scale * this.px;
      const pad = Math.ceil(L.blur * 3 * k) + 2;
      const c = document.createElement("canvas");
      c.width = Math.ceil(base.w * k) + pad * 2; c.height = Math.ceil(base.h * k) + pad * 2;
      const x = c.getContext("2d");
      if (L.blur) {
        // Pre-render the soft blur once: paint sharp to a temp canvas, then draw it through a blur filter.
        const t = document.createElement("canvas");
        t.width = c.width; t.height = c.height;
        const tx = t.getContext("2d");
        tx.translate(pad, pad); tx.scale(k, k); PAINT[p.kind].paint(tx, p.spec);
        x.filter = "blur(" + (L.blur * k).toFixed(1) + "px)";
        x.drawImage(t, 0, 0);
        x.filter = "none";
      } else {
        x.translate(pad, pad); x.scale(k, k); PAINT[p.kind].paint(x, p.spec);
      }
      s = { c, w: c.width / this.px, h: c.height / this.px };
      this.sprites.set(p.key, s);
      return s;
    }

    refreshAvoid() { this.avoidRects = this.avoidFn() || []; }
    setAvoid(fn) { this.avoidFn = fn; this.refreshAvoid(); }

    sync() {
      const want = this.enabled && this.visible && document.visibilityState === "visible" && !this.paused;
      if (want && !this.running) { this.running = true; window.gsap.ticker.add(this.tick); }
      else if (!want && this.running) { this.running = false; window.gsap.ticker.remove(this.tick); }
      if (!this.enabled) this.clear();
      this.canvas.classList.toggle("is-off", !this.enabled);
    }
    start() { this.paused = false; this.sync(); }
    pause() { this.paused = true; this.sync(); }
    clear() { this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); }

    /** One small controlled burst from (x, y), then the objects settle back into their drift. */
    burst(x, y, n) {
      if (!this.enabled) return;
      const r = this.rand;
      const mids = this.parts.filter((p) => p.li === 1);
      for (let i = 0; i < Math.min(n || 8, mids.length); i++) {
        const p = mids[(i * 7) % mids.length];
        const a = -Math.PI / 2 + (r() - 0.5) * 2.2, v = 260 + r() * 300;
        p.x = x; p.y = y; p.bx = Math.cos(a) * v; p.by = Math.sin(a) * v; p.burst = 1; p.a = 0.95;
      }
    }

    tick(time, dtMs) {
      const dt = Math.min(0.05, (dtMs || 16) / 1000);
      this.time += dt;
      this.update(dt);
      this.draw();
    }

    update(dt) {
      const W = this.W, H = this.H, rects = this.avoidRects, pad = 14;
      for (const p of this.parts) {
        const L = LAYERS[p.li];
        const s = this.sprites.get(p.key);
        if (p.burst > 0) {
          p.x += p.bx * dt; p.y += p.by * dt;
          const f = Math.exp(-3.2 * dt); p.bx *= f; p.by *= f;
          p.burst -= dt * 0.8;
        }
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        const mw = s ? s.w : 100, mh = s ? s.h : 100;
        if (p.x - mw / 2 > W) p.x = -mw / 2; else if (p.x + mw / 2 < 0) p.x = W + mw / 2;
        if (p.y - mh / 2 > H) p.y = -mh / 2; else if (p.y + mh / 2 < 0) p.y = H + mh / 2;
        // Never over important content: fade out anything that touches an avoid rect.
        const yy = p.y + Math.sin(this.time * p.f * Math.PI * 2 + p.ph) * p.bob;
        p.dy = yy - p.y;
        let target = L.alpha;
        const hw = mw * 0.55, hh = mh * 0.55;
        for (let i = 0; i < rects.length; i++) {
          const R = rects[i];
          if (p.x + hw > R.x - pad && p.x - hw < R.x + R.w + pad && yy + hh > R.y - pad && yy - hh < R.y + R.h + pad) { target = 0; break; }
        }
        p.a += (target - p.a) * Math.min(1, dt * 6);
      }
    }

    draw() {
      const ctx = this.ctx, px = this.px;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      if (!this.enabled) return;
      for (const p of this.parts) {
        if (p.a < 0.01) continue;
        const s = this.sprite(p);
        const c = Math.cos(p.rot), si = Math.sin(p.rot);
        ctx.globalAlpha = p.a;
        ctx.setTransform(c * px, si * px, -si * px, c * px, p.x * px, (p.y + (p.dy || 0)) * px);
        ctx.drawImage(s.c, -s.w / 2, -s.h / 2, s.w, s.h);
      }
      ctx.globalAlpha = 1;
    }

    /** Seat every particle at a fixed time (repeatable stills for screenshots). */
    settle(seconds) {
      this.refreshAvoid();
      for (let t = 0; t < seconds; t += 0.05) { this.time += 0.05; this.update(0.05); }
      this.parts.forEach((p) => { p.a = (this.enabled ? p.a : 0); });
      this.draw();
    }

    count() { return this.enabled ? this.parts.filter((p) => p.a > 0.02).length : 0; }

    destroy() {
      this.pause();
      if (this.io) this.io.disconnect();
      document.removeEventListener("visibilitychange", this.onVis);
      this.offMotion();
      this.sprites.clear();
    }
  }
  money.MoneyLayer = MoneyLayer;
})();
