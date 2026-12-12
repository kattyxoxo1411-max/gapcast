// GapCast core (classic script, no modules, so every page also works when opened from disk).
// One global namespace, GC. Formatting, safe DOM builders, the strict demo-data check, seeded random numbers,
// the motion switch (M key / prefers-reduced-motion), frame scaling and font loading.
// Security rules (GAPCAST_BUILD.md §10): DOM is built with createElement/createElementNS + textContent only.
(function () {
  "use strict";

  const GC = Object.create(null);
  window.GC = GC;

  // ---------------------------------------------------------------- config (change at the venue)
  GC.CONFIG = Object.freeze({
    stage: Object.freeze({ width: 1920, height: 1080 }),
    margin: 0.05, // keep critical content inside this margin on every edge (fraction of the stage)
    // Where the speaker stands, as fractions of the stage. Press G to see it. Adjust at the venue.
    speakerBand: Object.freeze({ x0: 0.25, x1: 0.75, y0: 0.62, y1: 1.0 }),
    // Seconds per scene in auto mode (scenes 1-9). Retime these to your speech. Total 98.
    durations: Object.freeze([8, 10, 10, 14, 14, 12, 12, 10, 8]),
    teamLine: "", // optional team line on the outro, e.g. "Team name · School"
    cursorHideMs: 1500,
    transitionSec: 0.5,
    typeCharsPerSec: 40,
    // Shared money orbit around the carton constellation: object count (low-power machines get fewer) and seconds per turn.
    orbit: Object.freeze({ desktop: 16, lowPower: 10, secondsPerTurn: 64 }),
  });

  // ---------------------------------------------------------------- world currencies (texture only: symbols and codes)
  // GapCast's amounts stay in the demo's base currency (INR). These twelve are decoration and never carry an amount
  // except the style tile's clearly labelled specimen number. No conversion happens anywhere.
  GC.CURRENCIES = Object.freeze([
    { code: "USD", sym: "$", locale: "en-US" }, { code: "EUR", sym: "€", locale: "de-DE" },
    { code: "GBP", sym: "£", locale: "en-GB" }, { code: "JPY", sym: "¥", locale: "ja-JP" },
    { code: "INR", sym: "₹", locale: "en-IN" }, { code: "BRL", sym: "R$", locale: "pt-BR" },
    { code: "AED", sym: "AED", locale: "en-AE" }, { code: "CHF", sym: "CHF", locale: "de-CH" },
    { code: "CNY", sym: "CN¥", locale: "zh-CN" }, { code: "SGD", sym: "S$", locale: "en-SG" },
    { code: "ZAR", sym: "R", locale: "en-ZA" }, { code: "MXN", sym: "MX$", locale: "es-MX" },
  ].map(Object.freeze));
  /** Format a specimen number in a currency's own locale (style tile only). Offline: Intl ships with the browser. */
  GC.fmtCurrency = function fmtCurrency(value, code, locale) {
    try { return new Intl.NumberFormat(locale, { style: "currency", currency: code }).format(value); } catch (e) { return code + " " + value; }
  };

  // ---------------------------------------------------------------- formatting (mirrors engine/money.py)
  const MINUS = "−"; // U+2212 MINUS SIGN
  const RUPEE = "₹"; // U+20B9 INDIAN RUPEE SIGN
  const LAKH = 100000;
  const MON_SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const MON_TITLE = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MON_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
    "October", "November", "December"];
  const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  function requireInt(n) {
    if (typeof n !== "number" || !Number.isSafeInteger(n)) throw new TypeError("money must be a whole number of rupees");
    return n;
  }
  function groupIndian(digits) {
    if (digits.length <= 3) return digits;
    let head = digits.slice(0, -3);
    const tail = digits.slice(-3);
    const groups = [];
    while (head.length > 2) { groups.unshift(head.slice(-2)); head = head.slice(0, -2); }
    if (head) groups.unshift(head);
    return groups.join(",") + "," + tail;
  }
  const sign = (n) => (n < 0 ? MINUS : "");
  function hundredths(n, unit) { // abs(n)/unit rounded half-up to 2 dp, in hundredths (integer maths)
    const a = Math.abs(n) * 100;
    let q = Math.floor(a / unit);
    if ((a - q * unit) * 2 >= unit) q += 1;
    return q;
  }
  function twoDpStripped(h) {
    const whole = Math.floor(h / 100), frac = h % 100;
    if (frac === 0) return String(whole);
    return (whole + "." + String(frac).padStart(2, "0")).replace(/0+$/, "");
  }
  const pad2 = (n) => String(n).padStart(2, "0");
  function parseIso(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new TypeError("not an ISO date");
    const [y, m, d] = s.split("-").map(Number);
    const t = new Date(Date.UTC(y, m - 1, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) throw new RangeError("not a real date");
    return { y, m, d, dow: (t.getUTCDay() + 6) % 7 };
  }
  GC.fmt = Object.freeze({
    MINUS, RUPEE,
    /** inr(-200000) -> "−₹2,00,000" */
    inr(n) { requireInt(n); return sign(n) + RUPEE + groupIndian(String(Math.abs(n))); },
    /** inrLakh(151800) -> "₹1.52 lakh" */
    inrLakh(n) { requireInt(n); const h = hundredths(n, LAKH); return (h ? sign(n) : "") + RUPEE + twoDpStripped(h) + " lakh"; },
    /** axis(-200000) -> "−₹2L"; axis(0) -> "₹0" */
    axis(n) { requireInt(n); if (n === 0) return RUPEE + "0"; const h = hundredths(n, LAKH); return (h ? sign(n) : "") + RUPEE + twoDpStripped(h) + "L"; },
    parseIso, pad2,
    weekLabel(iso) { const { m, d } = parseIso(iso); return pad2(d) + " " + MON_SHORT[m - 1]; },          // "21 DEC"
    longDate(iso) { const { y, m, d, dow } = parseIso(iso); return DAY_SHORT[dow] + " " + d + " " + MON_TITLE[m - 1] + " " + y; }, // "Mon 14 Dec 2026"
    dotDate(iso) { const { y, m, d } = parseIso(iso); return pad2(d) + "." + pad2(m) + "." + y; },       // "14.12.2026"
    dayMonthLong(iso) { const { m, d } = parseIso(iso); return d + " " + MON_LONG[m - 1]; },             // "21 December"
  });

  // ---------------------------------------------------------------- safe DOM builders
  const SVG_NS = "http://www.w3.org/2000/svg";
  const BLOCKED_ATTR = /^(on|style$|srcdoc$|href$|xlink:href$|src$|action$|formaction$)/i;
  function setAttrs(node, attrs) {
    for (const k of Object.keys(attrs || {})) {
      const v = attrs[k];
      if (v === undefined || v === null || v === false) continue;
      if (BLOCKED_ATTR.test(k)) throw new Error("attribute not allowed: " + k);
      node.setAttribute(k, v === true ? "" : String(v));
    }
  }
  function append(node, children) {
    for (const c of children.flat(Infinity)) {
      if (c === undefined || c === null || c === false) continue;
      node.append(typeof c === "string" ? document.createTextNode(c) : c);
    }
  }
  /** el("div", {cls, text, attrs, data}, ...children) */
  GC.el = function el(tag, opts, ...children) {
    opts = opts || {};
    const node = document.createElement(tag);
    if (opts.cls) node.className = opts.cls;
    if (opts.text !== undefined && opts.text !== null) node.textContent = String(opts.text);
    setAttrs(node, opts.attrs);
    for (const k of Object.keys(opts.data || {})) node.dataset[k] = String(opts.data[k]);
    append(node, children);
    return node;
  };
  /** svg("path", {d: "..."}, ...children) */
  GC.svg = function svg(tag, attrs, ...children) {
    const node = document.createElementNS(SVG_NS, tag);
    setAttrs(node, attrs);
    append(node, children);
    return node;
  };
  GC.svgText = function svgText(attrs, text) { const t = GC.svg("text", attrs); t.textContent = text; return t; };
  /** Absolutely place a node on the 1920x1080 stage (static layout; motion uses transforms only). */
  GC.place = function place(node, pos) {
    const p = pos || {};
    node.classList.add("abs");
    if (p.x !== undefined) node.style.left = p.x + "px";
    if (p.y !== undefined) node.style.top = p.y + "px";
    if (p.r !== undefined) node.style.right = p.r + "px";
    if (p.b !== undefined) node.style.bottom = p.b + "px";
    if (p.w !== undefined) node.style.width = p.w + "px";
    if (p.h !== undefined) node.style.height = p.h + "px";
    return node;
  };
  GC.critical = function critical(node) { node.dataset.critical = ""; return node; };

  // ---------------------------------------------------------------- demo data: parse, check, freeze
  class DataError extends Error {}
  GC.DataError = DataError;
  const TOP = ["assumptions", "big_payments", "claims", "meta", "opening_balance", "schema_version", "summary", "totals", "weeks"];
  const META = ["as_of", "city", "counts", "currency", "distributor", "fictional", "product"];
  const COUNTS = ["bank_lines", "credit_notes", "purchase_bills", "sales_invoices", "scheme_circulars"];
  const WEEK = ["cash_in", "cash_out", "closing", "closing_if_top3", "label", "n", "start"];
  const BIG = ["amount", "note", "payee", "week"];
  const SUMMARY = ["first_week_above_zero_after_gap", "first_week_above_zero_after_gap_if_top3", "gap_reduction_pct",
    "lowest", "lowest_if_top3", "weeks_below_zero", "weeks_below_zero_if_top3"];
  const CLAIM = ["amount", "bills", "days_pending", "message", "pending_since", "rank", "reason", "reason_type", "supplier", "top3"];
  const REASONS = new Set(["scheme_rebate", "damage_credit", "price_drop", "short_supply", "expiry_return", "display_rent"]);
  const LIMIT = 1e9;
  const fail = (path, msg) => { throw new DataError(path + ": " + msg); };
  function obj(v, path, keys) {
    if (v === null || typeof v !== "object" || Array.isArray(v)) fail(path, "must be an object");
    const got = Object.keys(v).sort();
    if (got.length !== keys.length || got.some((k, i) => k !== keys[i])) fail(path, "unexpected or missing keys");
  }
  function int(v, path, lo, hi) {
    lo = lo === undefined ? -LIMIT : lo; hi = hi === undefined ? LIMIT : hi;
    if (typeof v !== "number" || !Number.isSafeInteger(v)) fail(path, "must be a whole number");
    if (v < lo || v > hi) fail(path, "out of range");
  }
  function str(v, path, max, min) {
    min = min === undefined ? 1 : min;
    if (typeof v !== "string") fail(path, "must be text");
    if (v.length < min || v.length > max) fail(path, "bad length");
    if (/[\u0000-\u0009\u000B-\u001F\u007F]/.test(v)) fail(path, "control characters"); // eslint-disable-line no-control-regex
  }
  function list(v, path, lo, hi) {
    if (!Array.isArray(v)) fail(path, "must be a list");
    if (v.length < lo || v.length > hi) fail(path, "wrong number of items");
  }
  function date(v, path) {
    str(v, path, 10, 10);
    try { return parseIso(v); } catch (e) { return fail(path, "must be YYYY-MM-DD"); }
  }
  function validate(d) {
    const F = GC.fmt;
    obj(d, "$", TOP);
    if (d.schema_version !== 1) fail("schema_version", "must be 1");
    const m = d.meta;
    obj(m, "meta", META);
    if (m.product !== "GapCast") fail("meta.product", "must be GapCast");
    str(m.distributor, "meta.distributor", 60);
    if (!m.distributor.toLowerCase().includes("fictional")) fail("meta.distributor", "must say fictional");
    str(m.city, "meta.city", 40);
    const asOf = date(m.as_of, "meta.as_of");
    if (asOf.dow !== 0) fail("meta.as_of", "must be a Monday");
    if (m.currency !== "INR") fail("meta.currency", "must be INR");
    if (m.fictional !== true) fail("meta.fictional", "must be true");
    obj(m.counts, "meta.counts", COUNTS);
    for (const k of COUNTS) int(m.counts[k], "meta.counts." + k, 0, 100000);
    list(d.assumptions, "assumptions", 1, 10);
    d.assumptions.forEach((a, i) => str(a, "assumptions[" + i + "]", 120));
    int(d.opening_balance, "opening_balance");
    obj(d.totals, "totals", ["owed", "top3"]);
    int(d.totals.owed, "totals.owed", 0);
    int(d.totals.top3, "totals.top3", 0);
    list(d.weeks, "weeks", 13, 13);
    const asOfMs = Date.UTC(asOf.y, asOf.m - 1, asOf.d);
    let prev = d.opening_balance;
    d.weeks.forEach((w, i) => {
      const p = "weeks[" + i + "]";
      obj(w, p, WEEK);
      int(w.n, p + ".n", 1, 13);
      if (w.n !== i + 1) fail(p + ".n", "out of order");
      const s = date(w.start, p + ".start");
      if (Date.UTC(s.y, s.m - 1, s.d) !== asOfMs + i * 7 * 86400000) fail(p + ".start", "not consecutive Mondays");
      str(w.label, p + ".label", 6, 6);
      if (w.label !== F.weekLabel(w.start)) fail(p + ".label", "does not match start");
      int(w.cash_in, p + ".cash_in", 0);
      int(w.cash_out, p + ".cash_out", 0);
      int(w.closing, p + ".closing");
      int(w.closing_if_top3, p + ".closing_if_top3");
      if (w.closing !== prev + w.cash_in - w.cash_out) fail(p + ".closing", "does not add up");
      prev = w.closing;
      const up = w.closing_if_top3 - w.closing;
      if (up !== 0 && up !== d.totals.top3) fail(p + ".closing_if_top3", "bad what-if value");
    });
    list(d.big_payments, "big_payments", 0, 10);
    d.big_payments.forEach((b, i) => {
      const p = "big_payments[" + i + "]";
      obj(b, p, BIG);
      int(b.week, p + ".week", 1, 13);
      str(b.payee, p + ".payee", 40);
      str(b.note, p + ".note", 60);
      int(b.amount, p + ".amount", 1);
    });
    const s = d.summary;
    obj(s, "summary", SUMMARY);
    for (const k of ["lowest", "lowest_if_top3"]) {
      obj(s[k], "summary." + k, ["amount", "week"]);
      int(s[k].week, "summary." + k + ".week", 1, 13);
      int(s[k].amount, "summary." + k + ".amount");
      if (d.weeks[s[k].week - 1][k === "lowest" ? "closing" : "closing_if_top3"] !== s[k].amount) fail("summary." + k, "does not match weeks");
    }
    for (const k of ["weeks_below_zero", "weeks_below_zero_if_top3"]) int(s[k], "summary." + k, 0, 13);
    for (const k of ["first_week_above_zero_after_gap", "first_week_above_zero_after_gap_if_top3"]) {
      if (s[k] !== null) int(s[k], "summary." + k, 1, 13);
    }
    if (typeof s.gap_reduction_pct !== "number" || !Number.isFinite(s.gap_reduction_pct) || s.gap_reduction_pct < 0 || s.gap_reduction_pct > 100) {
      fail("summary.gap_reduction_pct", "must be 0-100");
    }
    if (s.weeks_below_zero !== d.weeks.filter((w) => w.closing < 0).length) fail("summary.weeks_below_zero", "mismatch");
    if (s.weeks_below_zero_if_top3 !== d.weeks.filter((w) => w.closing_if_top3 < 0).length) fail("summary.weeks_below_zero_if_top3", "mismatch");
    list(d.claims, "claims", 1, 20);
    let owed = 0, top3 = 0;
    d.claims.forEach((c, i) => {
      const p = "claims[" + i + "]";
      obj(c, p, CLAIM);
      int(c.rank, p + ".rank", 1, 20);
      if (c.rank !== i + 1) fail(p + ".rank", "out of order");
      str(c.supplier, p + ".supplier", 40);
      if (!REASONS.has(c.reason_type)) fail(p + ".reason_type", "unknown");
      str(c.reason, p + ".reason", 80);
      list(c.bills, p + ".bills", 1, 10);
      c.bills.forEach((b, j) => str(b, p + ".bills[" + j + "]", 20));
      date(c.pending_since, p + ".pending_since");
      int(c.days_pending, p + ".days_pending", 0, 3650);
      int(c.amount, p + ".amount", 1);
      if (typeof c.top3 !== "boolean" || c.top3 !== c.rank <= 3) fail(p + ".top3", "wrong flag");
      str(c.message, p + ".message", 600);
      if (!c.message.includes(F.inr(c.amount))) fail(p + ".message", "missing amount");
      for (const b of c.bills) if (!c.message.includes(b)) fail(p + ".message", "missing bill");
      if (i > 0) {
        const q = d.claims[i - 1];
        if (q.amount < c.amount || (q.amount === c.amount && q.pending_since > c.pending_since)) fail(p, "bad ranking");
      }
      owed += c.amount;
      if (c.top3) top3 += c.amount;
    });
    if (owed !== d.totals.owed) fail("totals.owed", "does not add up");
    if (top3 !== d.totals.top3) fail("totals.top3", "does not add up");
  }
  GC.validate = validate;
  function deepFreeze(v) {
    if (v && typeof v === "object") { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
    return v;
  }
  /** Parse, check and freeze a demo.json text. Throws DataError on any problem. */
  GC.parseDemo = function parseDemo(text) {
    if (typeof text !== "string") throw new DataError("demo data missing: data/demo.js did not load");
    if (text.length > 256 * 1024) throw new DataError("demo data too large");
    let doc;
    try { doc = JSON.parse(text); } catch (e) { throw new DataError("demo data is not valid JSON"); }
    validate(doc);
    return deepFreeze(doc);
  };
  /** data/demo.js (generated by the engine) sets one string; read it once, then remove the global. */
  GC.loadDemo = function loadDemo() {
    const text = window.GAPCAST_DEMO_JSON;
    try { delete window.GAPCAST_DEMO_JSON; } catch (e) { /* non-configurable: leave it */ }
    return GC.parseDemo(text);
  };

  // ---------------------------------------------------------------- seeded random (repeatable recordings)
  GC.rng = function rng(seed) {
    let a = seed >>> 0;
    return function next() { // mulberry32
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // ---------------------------------------------------------------- motion switch
  // Motion is on unless the OS asks for reduced motion, or the presenter pressed M (live toggle).
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const motionListeners = new Set();
  let userOff = false;
  function motionOn() { return !reduceMq.matches && !userOff; }
  function emitMotion() {
    document.documentElement.dataset.motion = motionOn() ? "on" : "off";
    motionListeners.forEach((fn) => fn(motionOn()));
  }
  reduceMq.addEventListener("change", emitMotion);
  GC.motion = {
    get on() { return motionOn(); },
    get reducedBySystem() { return reduceMq.matches; },
    toggle() { userOff = !userOff; emitMotion(); },
    onChange(fn) { motionListeners.add(fn); return () => motionListeners.delete(fn); },
    sync: emitMotion,
  };
  GC.lowPower = (navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory || 8) <= 4;

  // ---------------------------------------------------------------- frame scaling and fonts
  GC.fitFrame = function fitFrame(frame, onScale) {
    const W = GC.CONFIG.stage.width, H = GC.CONFIG.stage.height;
    const apply = () => {
      const vw = window.innerWidth, vh = window.innerHeight;
      const s = Math.min(vw / W, vh / H);
      const x = Math.round((vw - W * s) / 2), y = Math.round((vh - H * s) / 2);
      frame.style.transform = "translate(" + x + "px, " + y + "px) scale(" + s + ")";
      frame.dataset.scale = String(s);
      frame.dataset.ox = String(x);
      frame.dataset.oy = String(y);
      if (onScale) onScale(s);
    };
    apply();
    window.addEventListener("resize", apply, { passive: true });
    return apply;
  };
  /** Wait until every face GapCast uses is loaded, so nothing renders in a fallback font. */
  GC.fontsReady = function fontsReady() {
    const faces = [
      ["800 96px 'Anybody'", "GAPCAST0−"], ["400 96px 'Instrument Serif'", "Aa0−"], ["italic 400 96px 'Instrument Serif'", "Aa"],
      ["400 96px 'GC Rupee'", "₹"], ["400 32px 'GC Mono Rupee'", "₹"],
      ["400 32px 'Inter Tight'", "Aa0₹"], ["500 32px 'Inter Tight'", "Aa0₹"], ["600 32px 'Inter Tight'", "Aa0₹"],
      ["400 32px 'JetBrains Mono'", "A0−€"], ["500 32px 'JetBrains Mono'", "A0−€"], ["700 32px 'JetBrains Mono'", "A0−"],
      ["400 32px 'Saira Stencil One'", "GC01"],
    ];
    const all = Promise.all(faces.map((f) => document.fonts.load(f[0], f[1]).catch(() => null))).then(() => document.fonts.ready);
    // Never block the page for more than 2.5 s on a slow disk: the metric-matched fallbacks keep the layout still.
    return Promise.race([all, new Promise((r) => setTimeout(r, 2500))]);
  };

  // ---------------------------------------------------------------- colour maths (WCAG 2.x)
  GC.color = {
    hex(h) {
      const m = /^#?([0-9a-f]{6})$/i.exec(String(h).trim());
      if (!m) throw new Error("bad colour " + h);
      const n = parseInt(m[1], 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    },
    blend(fg, bg, a) { return fg.map((c, i) => Math.round(c * a + bg[i] * (1 - a))); },
    lum(rgb) {
      const L = rgb.map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
      return 0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2];
    },
    ratio(a, b) {
      const la = GC.color.lum(a), lb = GC.color.lum(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    },
  };

  // ---------------------------------------------------------------- small helpers
  GC.clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  GC.stageRect = function stageRect(node, frame) {
    // A node's box in 1920x1080 stage coordinates (undoes the frame's scale).
    const r = node.getBoundingClientRect();
    const s = Number(frame.dataset.scale) || 1, ox = Number(frame.dataset.ox) || 0, oy = Number(frame.dataset.oy) || 0;
    return { x: (r.left - ox) / s, y: (r.top - oy) / s, w: r.width / s, h: r.height / s };
  };
})();
