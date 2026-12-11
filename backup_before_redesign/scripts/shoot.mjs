// Playwright checks in the already-installed Microsoft Edge (GAPCAST_BUILD.md §14 items 5, 6, 9).
//   node scripts/shoot.mjs styletile          style tile screenshots (1920x1080, 1024x768)
//   node scripts/shoot.mjs stage [--reduced]  scenes 1-9 (?still=1) at 3 sizes + all checks
//   node scripts/shoot.mjs dashboard [--reduced]
//   node scripts/shoot.mjs fonts             confirms ₹2,00,000 renders with no fallback font
//   node scripts/shoot.mjs loop              one auto loop, a screenshot every 2 s
//   node scripts/shoot.mjs perf              3 auto loops at 4x CPU throttle: fps, long tasks, heap
//   node scripts/shoot.mjs keys              keyboard controls + dashboard keyboard walkthrough + copy
// Starts scripts/serve.py itself on 127.0.0.1:8000 (or GAPCAST_PORT, e.g. while the show server runs on 8000)
// and closes the browser and server at the end.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.GAPCAST_PORT || 8000);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error("GAPCAST_PORT must be 1024-65535");
const ORIGIN_HOST = `127.0.0.1:${PORT}`;
const BASE = `http://${ORIGIN_HOST}/`;
const SIZES = [[1920, 1080], [1366, 768], [1024, 768]];
const args = process.argv.slice(2);
const mode = args[0] || "stage";
const reduced = args.includes("--reduced");
const useChrome = args.includes("--chrome"); // default: Edge (the presenting browser)
const SHOTS = join(ROOT, "design", useChrome ? "screenshots-chrome" : "screenshots");

const { CONFIG } = await import(pathToFileURL(join(ROOT, "site", "js", "config.js")).href);
const fmt = await import(pathToFileURL(join(ROOT, "site", "js", "format.js")).href);
const demo = JSON.parse(readFileSync(join(ROOT, "site", "data", "demo.json"), "utf8"));

// Every ₹ string that may appear on screen: formats of demo.json values, plus the chart's whole-lakh axis ticks.
function allowedRupees() {
  const vals = new Set([demo.opening_balance, demo.totals.owed, demo.totals.top3,
    demo.summary.lowest.amount, demo.summary.lowest_if_top3.amount]);
  for (const w of demo.weeks) [w.cash_in, w.cash_out, w.closing, w.closing_if_top3].forEach((v) => vals.add(v));
  for (const c of demo.claims) vals.add(c.amount);
  for (const b of demo.big_payments) vals.add(b.amount);
  const ok = new Set();
  for (const v of vals) {
    for (const s of [fmt.inr(v), fmt.inr(-v), fmt.inrLakh(v), fmt.inrLakh(-v), fmt.axis(v)]) { ok.add(s); ok.add(`+${s}`); }
  }
  const ticks = new Set();
  for (let k = -10; k <= 10; k++) ticks.add(fmt.axis(k * 100000));
  return { ok, ticks };
}

function python() {
  const win = join(ROOT, ".venv", "Scripts", "python.exe");
  return existsSync(win) ? win : join(ROOT, ".venv", "bin", "python");
}

async function startServer() {
  const child = spawn(python(), ["-u", join(ROOT, "scripts", "serve.py"), "--port", String(PORT)], { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] });
  process.on("exit", () => child.kill());
  let errText = "";
  child.stderr.on("data", (b) => { errText += b.toString(); });
  await new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error(`server did not start: ${errText}`)), 15000);
    child.stdout.on("data", (b) => { if (b.toString().includes("GapCast is running")) { clearTimeout(t); res(); } });
    child.on("exit", (code) => { clearTimeout(t); rej(new Error(`server exited (${code}): ${errText}`)); });
  });
  return child;
}

const problems = [];
function problem(where, msg) {
  problems.push(`${where}: ${msg}`);
}

async function newPage(browser, w, h, where, opts = {}) {
  const context = await browser.newContext({
    viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: reduced || opts.reduced ? "reduce" : "no-preference",
    serviceWorkers: "block", ...(opts.context || {}),
  });
  const page = await context.newPage();
  const tag = () => `${where} @${w}x${h}${reduced ? " reduced" : ""}`;
  page.on("console", (m) => {
    if (["error", "warning", "assert"].includes(m.type())) problem(tag(), `console ${m.type()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => problem(tag(), `page error: ${e.message}`));
  // The browser's own log (CSP, Permissions-Policy "Unrecognized feature", deprecations, network errors).
  const cdpLog = await context.newCDPSession(page);
  await cdpLog.send("Log.enable");
  cdpLog.on("Log.entryAdded", ({ entry }) => {
    if (entry.level === "warning" || entry.level === "error") problem(tag(), `browser log ${entry.level} (${entry.source}): ${entry.text}`);
  });
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.host !== ORIGIN_HOST) problem(tag(), `request to another host: ${r.url()}`);
  });
  page.on("requestfailed", (r) => problem(tag(), `request failed: ${r.url()} ${r.failure()?.errorText}`));
  page.on("response", (r) => { if (r.status() >= 400) problem(tag(), `HTTP ${r.status()} for ${r.url()}`); });
  await page.addInitScript(() => {
    Object.defineProperty(window, "__cspViolations", { value: [], writable: false });
    document.addEventListener("securitypolicyviolation", (e) => window.__cspViolations.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  return { context, page, tag };
}

async function gotoReady(page, url) {
  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => document.documentElement.dataset.ready === "1", null, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
}

async function checkCsp(page, tag) {
  const v = await page.evaluate(() => window.__cspViolations.slice());
  v.forEach((x) => problem(tag, `CSP violation: ${x}`));
}

/** Layout checks on the logical 1920x1080 stage. */
async function checkLayout(page, tag, { minFont }) {
  const band = CONFIG.speakerBand;
  const res = await page.evaluate(({ band, minFont }) => {
    const f = document.getElementById("frame");
    const s = +f.dataset.scale, ox = +f.dataset.ox, oy = +f.dataset.oy;
    const W = 1920, H = 1080, M = 96;
    const bx0 = band.x0 * W, bx1 = band.x1 * W, by0 = band.y0 * H, by1 = band.y1 * H;
    const visible = (n) => {
      for (let p = n; p && p.nodeType === 1; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity < 0.05) return false;
      }
      return true;
    };
    // Ink box of a text run: range rects cover the font's whole ascent/descent, which for Unbounded
    // sits well above the capitals. Canvas metrics give the real glyph top and bottom.
    const cv = document.createElement("canvas").getContext("2d");
    const ink = (t, q) => {
      const cs = getComputedStyle(t.parentElement);
      cv.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const str = cs.textTransform === "uppercase" ? t.textContent.toUpperCase() : t.textContent;
      const m = cv.measureText(str.trim());
      const k = q.height / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent);
      return { left: q.left, right: q.right, top: q.top + (m.fontBoundingBoxAscent - m.actualBoundingBoxAscent) * k, bottom: q.top + (m.fontBoundingBoxAscent + m.actualBoundingBoxDescent) * k };
    };
    const skip = (n) => !visible(n) || n.closest("[inert]"); // inert = behind an open panel on purpose
    const issues = [];
    const boxes = [];
    for (const n of document.querySelectorAll("[data-critical]")) {
      if (skip(n)) continue;
      const r = n.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      // Box = the element's own box joined with every visible text run inside it (catches text that overflows its box).
      let L = r.left, T = r.top, R = r.right, B = r.bottom;
      const tw = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
      for (let t = tw.nextNode(); t; t = tw.nextNode()) {
        if (!t.textContent.trim() || !visible(t.parentElement)) continue;
        const rg = document.createRange();
        rg.selectNodeContents(t);
        for (const q0 of rg.getClientRects()) {
          if (!q0.width || !q0.height) continue;
          const q = ink(t, q0);
          L = Math.min(L, q.left); T = Math.min(T, q.top); R = Math.max(R, q.right); B = Math.max(B, q.bottom);
        }
      }
      const b = { x: (L - ox) / s, y: (T - oy) / s, w: (R - L) / s, h: (B - T) / s };
      const name = (n.getAttribute("aria-label") || n.textContent || n.className.baseVal || n.className || n.tagName).toString().replace(/\s+/g, " ").slice(0, 50);
      boxes.push({ name, ...b });
      const e = 0.5;
      if (b.x < bx1 - e && b.x + b.w > bx0 + e && b.y < by1 - e && b.y + b.h > by0 + e) issues.push(`in speaker band: "${name}" box ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}x${Math.round(b.h)}`);
      if (b.x < M - e || b.y < M - e || b.x + b.w > W - M + e || b.y + b.h > H - M + e) issues.push(`inside 96px margin: "${name}" box ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}x${Math.round(b.h)}`);
      // Text size inside critical content.
      const walker = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
      for (let t = walker.nextNode(); t; t = walker.nextNode()) {
        if (!t.textContent.trim() || !visible(t.parentElement)) continue;
        const fs = parseFloat(getComputedStyle(t.parentElement).fontSize);
        if (fs < minFont - 0.01) issues.push(`text below ${minFont}px (${fs}px): "${t.textContent.trim().slice(0, 40)}"`);
      }
    }
    // Occlusion: every critical text run must be the top painted thing at 3 points along it.
    // Pointer events are forced on (inline style, CSP-safe) so hit testing sees every layer, then restored.
    const all = [...document.querySelectorAll("*")];
    const saved = all.map((e) => e.style ? e.style.pointerEvents : "");
    all.forEach((e) => { if (e.style) e.style.pointerEvents = "auto"; });
    const paints = (e) => {
      if (e instanceof SVGElement) return !(e instanceof SVGSVGElement) && !(e instanceof SVGGElement) && !e.closest("defs, clipPath, mask");
      const cs = getComputedStyle(e);
      if (+cs.opacity < 0.05) return false;
      const bg = cs.backgroundColor;
      const hasBg = bg && bg !== "transparent" && !/rgba\(.*,\s*0\)$/.test(bg);
      return hasBg || cs.backgroundImage !== "none" || ["IMG", "CANVAS", "VIDEO"].includes(e.tagName)
        || [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
    };
    const seen = new Set();
    for (const n of document.querySelectorAll("[data-critical]")) {
      if (skip(n)) continue;
      const tw = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
      for (let t = tw.nextNode(); t; t = tw.nextNode()) {
        if (seen.has(t) || !t.textContent.trim() || !visible(t.parentElement)) continue;
        seen.add(t);
        const rg = document.createRange();
        rg.selectNodeContents(t);
        for (const q of rg.getClientRects()) {
          if (q.width < 2 || q.height < 2) continue;
          for (const fx of [0.2, 0.5, 0.8]) {
            const stack = document.elementsFromPoint(q.left + q.width * fx, q.top + q.height / 2);
            for (const e of stack) {
              if (e === t.parentElement || e.contains(t.parentElement)) break; // reached the text: nothing on top
              if (n.contains(e) || !paints(e)) continue; // same critical group, or a transparent layer
              const who = (e.getAttribute("aria-label") || e.textContent || e.className.baseVal || e.className || e.tagName).toString().replace(/\s+/g, " ").trim().slice(0, 30);
              issues.push(`covered: "${t.textContent.trim().slice(0, 30)}" is under "${who}"`);
              break;
            }
          }
        }
      }
    }
    all.forEach((e, i) => { if (e.style) e.style.pointerEvents = saved[i]; });
    // Overflow of the stage by any visible element with text.
    const frameText = [];
    const walker = document.createTreeWalker(f, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      if (!t.textContent.trim() || !visible(t.parentElement)) continue;
      frameText.push(t.textContent);
      const r = t.parentElement.getBoundingClientRect();
      const x0 = (r.left - ox) / s, x1 = (r.right - ox) / s;
      if (t.parentElement.closest("[data-critical]") && (x0 < -1 || x1 > W + 1)) issues.push(`overflows stage: "${t.textContent.trim().slice(0, 40)}"`);
    }
    return { issues, boxes, text: frameText.join(" \n ") };
  }, { band, minFont });
  res.issues.forEach((i) => problem(tag, i));
  return res;
}

function checkRupees(text, tag) {
  const { ok, ticks } = allowedRupees();
  const found = text.match(/[+−-]?₹[\d,]+(?:\.\d+)?(?: lakh|L)?/g) || [];
  for (const f of found) {
    if (f.startsWith("-")) problem(tag, `hyphen used as minus: ${f}`);
    else if (!ok.has(f) && !ticks.has(f)) problem(tag, `₹ figure not from demo.json: ${f}`);
  }
  return found;
}

async function shotStyletile(browser) {
  mkdirSync(join(SHOTS, "styletile"), { recursive: true });
  for (const [w, h] of [[1920, 1080], [1024, 768]]) {
    const { context, page, tag } = await newPage(browser, w, h, "styletile");
    await gotoReady(page, `${BASE}styletile.html`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(SHOTS, "styletile", `styletile-${w}x${h}.png`) });
    await checkCsp(page, tag());
    checkRupees(await page.evaluate(() => document.getElementById("frame").innerText), tag());
    await context.close();
  }
}

// §6.6 copy, filled from demo.json. Every string must appear in the scene's rendered text
// (innerText, so CSS uppercase is applied; compared case-blind with whitespace collapsed).
function expectedCopy() {
  const d = demo, s = d.summary, c1 = d.claims[0];
  const low = d.weeks[s.lowest.week - 1], back = d.weeks[s.first_week_above_zero_after_gap - 1];
  const cnt = d.meta.counts;
  return {
    0: ["GAPCAST.EXE", "v0.1", "13-WEEK CASH FORECAST // MONEY SUPPLIERS OWE", "ALL NAMES & NUMBERS FICTIONAL"],
    1: ["> booting GAPCAST.EXE", "> files: 3 · engines: 2 · screens: 1", `> forecast window: ${d.weeks.length} weeks`, "> status: READY",
      "GAPCAST", "SEE THE GAP. CLAIM THE CASH.", "DEMO · FICTIONAL DATA"],
    2: ["PROFITABLE ON PAPER.", "SHORT ON CASH.", "YOU PAY SUPPLIERS NOW", "SHOPS PAY YOU LATER", "THE GAP IN BETWEEN",
      "Plus money suppliers owe you, stuck in PDFs, paper and WhatsApp.", "SCHEME_CIRCULAR.PDF", "CREDIT NOTE · PENDING", "PAPER LEDGER"],
    3: ["3 FILES IN.", `READ: ${cnt.purchase_bills} bills · ${cnt.credit_notes} credit notes · ${cnt.scheme_circulars} scheme circulars · ${cnt.sales_invoices} invoices · ${cnt.bank_lines} bank lines`,
      "CASH ENGINE", "13-WEEK FORECAST", "CLAIMS ENGINE", "MONEY OWED", "1 SCREEN", "Demo files are fictional."],
    4: [`NEXT ${d.weeks.length} WEEKS`, `${d.meta.distributor} · as of ${fmt.longDate(d.meta.as_of)}`,
      `Cash goes ${fmt.inrLakh(-s.lowest.amount)} short in the week of ${fmt.dayMonthLong(low.start)}.`,
      fmt.inr(s.lowest.amount), `WEEK OF ${low.label}`, `LOWEST ${fmt.inr(s.lowest.amount)}`, `WEEKS BELOW ZERO ${s.weeks_below_zero}`,
      `BACK ABOVE ZERO WK ${fmt.pad2(back.n)} · ${back.label}`],
    5: ["SUPPLIERS OWE YOU", fmt.inr(d.totals.owed), "Ranked by amount, then oldest first. Every claim shows its bills.", "CLAIM FIRST",
      "Suppliers and bills are fictional.", ...d.claims.flatMap((c) => [c.supplier, c.reason, c.bills.join(", "), `${c.days_pending} days`, fmt.inr(c.amount)])],
    6: ["WHAT IF THE TOP 3 PAY?", `It doesn't fix everything. It shows which ${fmt.inr(d.totals.top3)} to chase first.`,
      `GAP ${fmt.inr(s.lowest.amount)}`, fmt.inr(s.lowest_if_top3.amount), `WEEKS BELOW ZERO ${s.weeks_below_zero}`, String(s.weeks_below_zero_if_top3),
      `+${fmt.inr(d.totals.top3)}`, "BACK FROM 3 CLAIMS"],
    7: ["DRAFTED. NOT SENT.", `DRAFT_01.TXT · ${c1.supplier}`, c1.message, "COPIED", "THE OWNER HITS SEND. NOT US."],
    8: ["01", "CODE DOES THE MATHS.", "02", "AI READS THE PDFs.", "03", "THE OWNER DECIDES.",
      "READ-ONLY", "NO MONEY MOVES", "NOTHING SENT WITHOUT THE OWNER", "AI TEXT CHECKED AGAINST THE NUMBERS"],
    9: ["GAPCAST", "SEE THE GAP. CLAIM THE CASH.", "Built for India's FMCG distributors.", "Prototype on fictional data. Not legal, tax or financial advice."],
  };
}
const norm = (t) => t.replace(/\s+/g, " ").trim().toUpperCase();

async function shotStage(browser) {
  const dir = join(SHOTS, reduced ? "stage-reduced" : "stage");
  mkdirSync(dir, { recursive: true });
  const report = [];
  for (const [w, h] of SIZES) {
    const { context, page, tag } = await newPage(browser, w, h, "stage");
    for (let n = 1; n <= 9; n++) {
      await gotoReady(page, `${BASE}?scene=${n}&still=1`);
      await page.waitForTimeout(150);
      const where = `${tag()} scene ${n}`;
      await page.screenshot({ path: join(dir, `scene${n}-${w}x${h}.png`) });
      const res = await checkLayout(page, where, { minFont: 28 });
      const rupees = checkRupees(res.text, where);
      if (!/fictional/i.test(res.text)) problem(where, `"fictional" not visible`);
      if (w === 1920) {
        const seen = norm(await page.evaluate(() => document.getElementById("frame").innerText));
        const missing = [...expectedCopy()[0], ...expectedCopy()[n]].filter((x) => !seen.includes(norm(x)));
        missing.forEach((x) => problem(where, `copy missing (§6.6): "${x}"`));
        report.push(`scene ${n}: copy ${missing.length ? "MISSING " + missing.length : "all " + (expectedCopy()[0].length + expectedCopy()[n].length) + " strings found"}`);
      }
      await checkCsp(page, where);
      if (w === 1920) report.push(`scene ${n}: ${res.boxes.length} critical boxes, ₹ figures: ${[...new Set(rupees)].join(" ") || "none"}`);
    }
    await context.close();
  }
  console.log(report.join("\n"));
}

async function shotDashboard(browser) {
  const dir = join(SHOTS, reduced ? "dashboard-reduced" : "dashboard");
  mkdirSync(dir, { recursive: true });
  for (const [w, h] of SIZES) {
    const { context, page, tag } = await newPage(browser, w, h, "dashboard");
    await gotoReady(page, `${BASE}?mode=dashboard&still=1`);
    await page.screenshot({ path: join(dir, `dash-empty-${w}x${h}.png`) });
    await page.click("#load-demo");
    await page.waitForFunction(() => document.documentElement.dataset.dash === "loaded", null, { timeout: 15000 });
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(dir, `dash-now-${w}x${h}.png`) });
    let res = await checkLayout(page, `${tag()} dashboard now`, { minFont: 22 });
    checkRupees(res.text, `${tag()} dashboard now`);
    if (!/fictional/i.test(res.text)) problem(tag(), `"fictional" not visible on dashboard`);
    await page.click("#tog-top3");
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(dir, `dash-top3-${w}x${h}.png`) });
    res = await checkLayout(page, `${tag()} dashboard top3`, { minFont: 22 });
    checkRupees(res.text, `${tag()} dashboard top3`);
    await page.click("[data-claim='1']");
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(dir, `dash-message-${w}x${h}.png`) });
    res = await checkLayout(page, `${tag()} dashboard message`, { minFont: 22 });
    checkRupees(res.text, `${tag()} dashboard message`);
    await checkCsp(page, tag());
    await context.close();
  }
}

async function fontCheck(browser) {
  const { context, page, tag } = await newPage(browser, 1920, 1080, "fonts");
  await gotoReady(page, `${BASE}styletile.html`);
  const cdp = await context.newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const text = fmt.inr(-demo.summary.lowest.amount); // "₹2,00,000" (§8.2 check)
  const out = [];
  for (const cls of ["f-mono s-body", "f-display s-num", "f-mono7 s-body"]) {
    await page.evaluate(({ cls, text }) => {
      const n = document.createElement("div");
      n.className = cls;
      n.id = "fontprobe";
      n.textContent = text;
      document.getElementById("frame").append(n);
    }, { cls, text });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#fontprobe" });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    out.push({ cls, text, fonts });
    if (!fonts.length) problem(tag(), `no font information returned for ${cls}: check not valid`);
    if (cls.includes("mono") && !fonts.some((f) => /Unbounded/i.test(f.familyName))) problem(tag(), `₹ not drawn by Unbounded in ${cls}`);
    const allowed = /Unbounded|JetBrains/i;
    for (const f of fonts) {
      if (!allowed.test(f.familyName) || !f.isCustomFont) problem(tag(), `fallback font used for ${text} (${cls}): ${f.familyName}`);
    }
    await page.evaluate(() => document.getElementById("fontprobe").remove());
  }
  await context.close();
  for (const o of out) console.log(`${o.text} [${o.cls}] -> ${o.fonts.map((f) => `${f.familyName} (${f.isCustomFont ? "self-hosted" : "SYSTEM"}, ${f.glyphCount} glyphs)`).join(" + ")}`);
}

async function loop(browser) {
  const dir = join(SHOTS, "loop");
  mkdirSync(dir, { recursive: true });
  const { context, page, tag } = await newPage(browser, 1920, 1080, "loop");
  // Record every scene announcement (a MutationObserver sees repeats of the same value too).
  await page.addInitScript(() => {
    const log = [];
    Object.defineProperty(window, "__scenes", { value: log });
    // Init scripts run before <html> exists, so watch the document and keep only <html> changes.
    new MutationObserver((recs) => recs.forEach((r) => {
      if (r.target === document.documentElement) log.push([performance.now(), r.target.dataset.scene]);
    })).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-scene"] });
  });
  await gotoReady(page, `${BASE}?auto=1`);
  const total = CONFIG.durations.reduce((a, b) => a + b, 0);
  const t0 = Date.now();
  let i = 0;
  while ((Date.now() - t0) / 1000 < total + 6) {
    const due = t0 + i * 2000;
    const wait = due - Date.now();
    if (wait > 0) await page.waitForTimeout(wait);
    const sc = await page.evaluate(() => document.documentElement.dataset.scene);
    // A pre-built (hidden) scene must stay fully hidden: no descendant may override visibility.
    const leak = await page.evaluate(() => {
      for (const r of document.querySelectorAll("#scenes > .scene")) {
        if (getComputedStyle(r).visibility !== "hidden") continue;
        const v = [...r.querySelectorAll("*")].find((e) => getComputedStyle(e).visibility === "visible");
        if (v) return `${r.dataset.scene}: ${v.className.baseVal ?? v.className}`;
      }
      return "";
    });
    if (leak) problem(tag(), `loop: hidden pre-built scene shows through (${leak})`);
    await page.screenshot({ path: join(dir, `t${String(i * 2).padStart(3, "0")}s-scene${sc}.png`) });
    i++;
  }
  // Timing: scenes 1..9 then back to 1, each held for its configured duration (within 0.6 s).
  const seq = await page.evaluate(() => window.__scenes.map(([t, s]) => [t / 1000, +s]));
  const got = seq.map(([, s]) => s);
  const wantSeq = [...CONFIG.durations.map((_, k) => k + 1), 1];
  const okSeq = wantSeq.every((s, k) => got[k] === s);
  if (!okSeq) problem(tag(), `loop: scene order ${got.join(",")} (want ${wantSeq.join(",")} with no repeats)`);
  const held = [];
  for (let k = 1; k < Math.min(seq.length, wantSeq.length); k++) {
    const dt = seq[k][0] - seq[k - 1][0];
    held.push(`${seq[k - 1][1]}:${dt.toFixed(2)}s`);
    if (Math.abs(dt - CONFIG.durations[k - 1]) > 0.6) problem(tag(), `loop: scene ${seq[k - 1][1]} held ${dt.toFixed(2)}s, want ${CONFIG.durations[k - 1]}s`);
  }
  console.log(`loop: scene order ${got.join(",")}; held ${held.join(" ")}`);
  await checkCsp(page, tag());
  await context.close();
  console.log(`loop: ${i} screenshots over ${total + 6}s`);
}

async function perf(browser) {
  // §9.4 targets: >= 50 fps in transitions (no throttle), >= 30 fps at 4x CPU throttle,
  // no long task > 50 ms in a transition, JS heap flat (+-10%) after 3 auto loops.
  const total = CONFIG.durations.reduce((a, b) => a + b, 0);
  const TRANS = CONFIG.transitionSec + 0.3; // a transition window: the wipe plus the first beat of the entrance
  const instrument = () => {
    // Frame times go into a buffer allocated up front, so the measuring itself doesn't grow the heap.
    const st = { frames: new Float64Array(40000), n: 0, long: [], scenes: [] };
    Object.defineProperty(window, "__perf", { value: st });
    const tick = (t) => { if (st.n < st.frames.length) st.frames[st.n++] = t; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    new PerformanceObserver((l) => l.getEntries().forEach((e) => st.long.push([e.startTime, e.duration]))).observe({ type: "longtask", buffered: true });
    new MutationObserver((recs) => recs.forEach((r) => { if (r.target === document.documentElement) st.scenes.push(performance.now()); }))
      .observe(document, { subtree: true, attributes: true, attributeFilter: ["data-scene"] });
  };
  // fps of the frames inside [a, b): frame count / span.
  const fpsIn = (frames, a, b) => {
    const f = frames.filter((t) => t >= a && t < b);
    return f.length > 1 ? ((f.length - 1) * 1000) / (f.at(-1) - f[0]) : 0;
  };
  const analyse = (st) => {
    const wins = st.scenes.slice(1).map((t) => [t, t + TRANS * 1000]); // skip the first load
    const transFps = wins.map(([a, b]) => fpsIn(st.frames, a, b));
    const longInTrans = st.long.filter(([t, d]) => wins.some(([a, b]) => t < b && t + d > a));
    const longOutside = st.long.filter((x) => !longInTrans.includes(x));
    const secs = [];
    for (let t = st.frames[0]; t + 1000 < st.frames.at(-1); t += 1000) secs.push(fpsIn(st.frames, t, t + 1000));
    secs.sort((a, b) => a - b);
    return {
      transitions: wins.length,
      minTransitionFps: +Math.min(...transFps).toFixed(1),
      avgFps: +fpsIn(st.frames, st.frames[0], st.frames.at(-1) + 1).toFixed(1),
      worst1sFps: +(secs[0] || 0).toFixed(1),
      p5_1sFps: +(secs[Math.floor(secs.length * 0.05)] || 0).toFixed(1),
      longTasks: st.long.length,
      longTasksInTransitions: longInTrans.length,
      longestInTransitionMs: +Math.max(0, ...longInTrans.map(([, d]) => d)).toFixed(1),
      longestOutsideTransitionsMs: +Math.max(0, ...longOutside.map(([, d]) => d)).toFixed(1),
    };
  };

  // Run A: no throttle, one loop, transitions.
  {
    const { context, page } = await newPage(browser, 1920, 1080, "perf-a");
    await page.addInitScript(instrument);
    await gotoReady(page, `${BASE}?auto=1`);
    await page.waitForTimeout((total + 2) * 1000);
    const st = await page.evaluate(() => { const p = window.__perf; return { frames: Array.from(p.frames.subarray(0, p.n)), long: p.long, scenes: p.scenes }; });
    await context.close();
    var a = analyse(st);
    console.log("run A (no throttle, 1 loop):", JSON.stringify(a));
  }
  // Run B: 4x CPU throttle, 3 loops, fps + heap.
  const { context, page, tag } = await newPage(browser, 1920, 1080, "perf-b");
  await page.addInitScript(instrument);
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await gotoReady(page, `${BASE}?auto=1`);
  const heap = async () => {
    await cdp.send("HeapProfiler.collectGarbage");
    const { metrics } = await cdp.send("Performance.getMetrics");
    return metrics.find((m) => m.name === "JSHeapUsedSize").value / 1048576;
  };
  await page.waitForTimeout(total * 1000); // loop 1 warms caches and fonts
  const heaps = [await heap()];
  for (let n = 2; n <= 3; n++) {
    await page.waitForTimeout(total * 1000);
    heaps.push(await heap());
    console.log(`run B loop ${n} done, heap ${heaps.at(-1).toFixed(2)} MB`);
  }
  const st = await page.evaluate(() => { const p = window.__perf; return { frames: Array.from(p.frames.subarray(0, p.n)), long: p.long, scenes: p.scenes }; });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await checkCsp(page, tag());
  await context.close();
  const b = analyse(st);
  const heapChange = ((heaps.at(-1) - heaps[0]) / heaps[0]) * 100;
  const result = {
    note: "Headless Edge on this laptop. Run A: no throttle, 1 loop. Run B: 4x CPU throttle, 3 loops; heap measured after GC at the end of loops 1, 2 and 3.",
    runA_noThrottle: a,
    runB_throttle4x: { ...b, heapMB: heaps.map((x) => +x.toFixed(2)), heapChangeLoop1to3Pct: +heapChange.toFixed(1) },
  };
  console.log(JSON.stringify(result, null, 2));
  writeFileSync(join(ROOT, "design", "perf.json"), JSON.stringify(result, null, 2));
  if (a.minTransitionFps < 50) problem("perf", `transition fps ${a.minTransitionFps} < 50 (no throttle)`);
  if (a.longTasksInTransitions > 0 && a.longestInTransitionMs > 50) problem("perf", `long task ${a.longestInTransitionMs} ms in a transition (no throttle)`);
  if (b.p5_1sFps < 30) problem("perf", `4x throttle: 5th-percentile 1 s fps ${b.p5_1sFps} < 30`);
  if (Math.abs(heapChange) > 10) problem("perf", `heap changed ${heapChange.toFixed(1)}% over loops 1-3 (> 10%)`);
}

async function keys(browser) {
  const { context, page, tag } = await newPage(browser, 1920, 1080, "keys", { context: { permissions: ["clipboard-read", "clipboard-write"] } });
  const scene = () => page.evaluate(() => +document.documentElement.dataset.scene);
  const log = [];
  await gotoReady(page, `${BASE}?scene=1`);
  const expect = (cond, what) => { log.push(`${cond ? "PASS" : "FAIL"}  ${what}`); if (!cond) problem(tag(), `keys: ${what}`); };
  await page.keyboard.press("PageDown"); await page.waitForTimeout(150);
  await page.keyboard.press("PageDown"); await page.waitForTimeout(900);
  expect(await scene() === 2, "PageDown finishes the entrance, then the next PageDown moves to scene 2");
  await page.keyboard.press("ArrowRight"); await page.waitForTimeout(150); await page.keyboard.press("ArrowRight"); await page.waitForTimeout(900);
  expect(await scene() === 3, "ArrowRight moves to scene 3");
  await page.keyboard.press("PageUp"); await page.waitForTimeout(900);
  expect(await scene() === 2, "PageUp goes back to scene 2");
  await page.keyboard.press("7"); await page.waitForTimeout(900);
  expect(await scene() === 7, "key 7 jumps to scene 7");
  await page.keyboard.press("b"); await page.waitForTimeout(200);
  expect(await page.evaluate(() => document.body.classList.contains("is-blank")), "B blanks the screen");
  await page.keyboard.press("."); await page.waitForTimeout(200);
  expect(!(await page.evaluate(() => document.body.classList.contains("is-blank"))), ". unblanks");
  await page.keyboard.press("g"); await page.waitForTimeout(200);
  expect(await page.evaluate(() => document.body.classList.contains("show-guides")), "G shows the speaker band overlay");
  await page.keyboard.press("g");
  await page.keyboard.press("h"); await page.waitForTimeout(200);
  expect(await page.evaluate(() => document.body.classList.contains("hud-hidden")), "H hides the HUD");
  await page.keyboard.press("h");
  await page.mouse.click(960, 300); await page.waitForTimeout(600);
  expect(await scene() === 7, "a mouse click does nothing");
  await page.keyboard.press("r"); await page.waitForTimeout(900);
  expect(await scene() === 1, "R restarts at scene 1");
  await page.keyboard.press("a"); await page.waitForTimeout(200);
  expect(await page.evaluate(() => document.documentElement.dataset.auto === "1"), "A turns auto-advance on");
  await page.keyboard.press("a");
  await page.keyboard.press("d"); await page.waitForTimeout(600);
  expect(await page.evaluate(() => document.documentElement.dataset.mode === "dashboard"), "D opens the dashboard");

  // Dashboard keyboard-only walkthrough.
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement && document.activeElement.id === "load-demo"), "Tab reaches LOAD DEMO FILES first");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.documentElement.dataset.dash === "loaded", null, { timeout: 15000 });
  const order = [];
  const rings = [];
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const a = document.activeElement;
      if (!a || a === document.body) return { name: "body", ring: "" };
      const cs = getComputedStyle(a);
      return { name: a.id || (a.dataset.claim && `claim ${a.dataset.claim}`) || `${a.tagName.toLowerCase()}.${a.className}`, ring: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}` };
    });
    order.push(stop.name);
    rings.push(stop);
  }
  log.push(`      tab order: ${order.join(" > ")}`);
  const want = ["tog-now", "tog-top3", "claim 1", "claim 2", "claim 3", "claim 4", "claim 5"];
  expect(want.every((w, i) => order[i] === w), "Tab order after LOAD: toggle (2), then claims 1-5");
  const bad = rings.filter((r) => r.name !== "body" && !/solid 3px rgb\(198, 255, 0\)/.test(r.ring));
  expect(bad.length === 0, `every Tab stop shows a solid 3px acid focus ring${bad.length ? ` (bad: ${bad.map((b) => `${b.name}=${b.ring}`).join(", ")})` : ""}`);
  await page.focus("#tog-top3");
  await page.keyboard.press("Enter"); await page.waitForTimeout(800);
  expect(await page.evaluate(() => document.getElementById("tog-top3").getAttribute("aria-pressed") === "true"), "Enter on IF TOP 3 PAID switches the chart");
  await page.focus("[data-claim='1']");
  await page.keyboard.press("Enter"); await page.waitForTimeout(500);
  expect(await page.evaluate(() => !document.getElementById("msg-text").closest(".d-panel").hidden), "Enter on a claim opens its drafted message");
  expect(await page.evaluate(() => document.activeElement && document.activeElement.id === "copy-msg"), "focus moves to COPY when the message opens");
  await page.keyboard.press("Enter"); await page.waitForTimeout(400);
  // The Windows clipboard stores line breaks as CRLF; the text itself must match exactly.
  const clip = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n");
  if (clip !== demo1()) log.push(`      clipboard: ${JSON.stringify(clip)}\n      expected:  ${JSON.stringify(demo1())}`);
  expect(clip === demo1(), "COPY puts the exact drafted message on the clipboard");
  expect(await page.evaluate(() => document.getElementById("copy-msg").textContent.trim().toUpperCase() === "COPIED"), "button shows COPIED");
  await page.keyboard.press("Escape"); await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.getElementById("msg-text").closest(".d-panel").hidden && document.activeElement.dataset.claim === "1"), "first Esc closes the message and returns focus to its claim");
  await page.keyboard.press("Escape"); await page.waitForTimeout(600);
  expect(await page.evaluate(() => document.documentElement.dataset.mode === "stage"), "Esc returns to Stage mode");
  await checkCsp(page, tag());
  await context.close();
  console.log(log.join("\n"));
  function demo1() { return demo.claims[0].message; }
}

// §2 "only 3 colours, plus their transparencies": compositing the three colours with any alpha can only
// make colours inside the RGB triangle they span. Each pixel's distance to that triangle is measured;
// a foreign colour (a blue focus ring, a grey that isn't our white, pure #000) sits outside it.
async function palette(browser) {
  const PAL = [[0x0A, 0x0A, 0x0A], [0xF4, 0xF4, 0xEE], [0xC6, 0xFF, 0x00]];
  const TOL = 6; // RGB units: rounding in blends, plus the grain's tiny dither
  const dirs = ["stage", "stage-reduced", "dashboard", "dashboard-reduced", "styletile", "loop"].map((x) => join(SHOTS, x));
  const files = dirs.filter((d) => existsSync(d)).flatMap((d) => readdirSync(d).filter((f) => f.endsWith(".png")).map((f) => join(d, f)));
  if (!files.length) { problem("palette", "no screenshots found: run the stage/dashboard/loop modes first"); return; }
  const context = await browser.newContext(); // about:blank, no server, no network
  const page = await context.newPage();
  let worst = { d: 0 };
  const lines = [];
  for (const f of files) {
    const r = await page.evaluate(async ({ b64, PAL, TOL }) => {
      const bin = atob(b64);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const bmp = await createImageBitmap(new Blob([u8], { type: "image/png" }));
      const cv = new OffscreenCanvas(bmp.width, bmp.height);
      const g = cv.getContext("2d", { colorSpace: "srgb" });
      g.drawImage(bmp, 0, 0);
      const px = g.getImageData(0, 0, bmp.width, bmp.height).data;
      const [A, B, C] = PAL;
      const sub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
      const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
      const AB = sub(B, A), AC = sub(C, A);
      // Closest point on triangle ABC to P (Ericson, Real-Time Collision Detection 5.1.5).
      const dist = (P) => {
        const AP = sub(P, A), d1 = dot(AB, AP), d2 = dot(AC, AP);
        let Q;
        if (d1 <= 0 && d2 <= 0) Q = A;
        else {
          const BP = sub(P, B), d3 = dot(AB, BP), d4 = dot(AC, BP);
          if (d3 >= 0 && d4 <= d3) Q = B;
          else {
            const CP = sub(P, C), d5 = dot(AB, CP), d6 = dot(AC, CP);
            const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
            if (d6 >= 0 && d5 <= d6) Q = C;
            else if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); Q = [A[0] + v * AB[0], A[1] + v * AB[1], A[2] + v * AB[2]]; }
            else if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); Q = [A[0] + w * AC[0], A[1] + w * AC[1], A[2] + w * AC[2]]; }
            else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); Q = [B[0] + w * (C[0] - B[0]), B[1] + w * (C[1] - B[1]), B[2] + w * (C[2] - B[2])]; }
            else { const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; Q = [A[0] + AB[0] * v + AC[0] * w, A[1] + AB[1] * v + AC[1] * w, A[2] + AB[2] * v + AC[2] * w]; }
          }
        }
        return Math.hypot(P[0] - Q[0], P[1] - Q[1], P[2] - Q[2]);
      };
      const cache = new Map();
      let off = 0, max = 0, maxRgb = null, n = 0;
      for (let i = 0; i < px.length; i += 4) {
        const key = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
        let d = cache.get(key);
        if (d === undefined) { d = dist([px[i], px[i + 1], px[i + 2]]); cache.set(key, d); }
        n++;
        if (d > TOL) off++;
        if (d > max) { max = d; maxRgb = [px[i], px[i + 1], px[i + 2]]; }
      }
      return { n, off, max, maxRgb, colours: cache.size };
    }, { b64: readFileSync(f).toString("base64"), PAL, TOL });
    const name = f.slice(SHOTS.length + 1);
    if (r.max > worst.d) worst = { d: r.max, rgb: r.maxRgb, name };
    if (r.off > 0) problem("palette", `${name}: ${r.off} of ${r.n} pixels off-palette (worst rgb(${r.maxRgb}) is ${r.max.toFixed(1)} from the triangle)`);
    lines.push(`${name}: max ${r.max.toFixed(1)}`);
  }
  await context.close();
  console.log(`palette: ${files.length} screenshots, every pixel within ${TOL} of the black/white/acid triangle? ${worst.d <= TOL ? "yes" : "NO"}; worst ${worst.d.toFixed(2)} (rgb(${worst.rgb}) in ${worst.name})`);
}

const server = await startServer();
let browser;
try {
  // Grayscale text smoothing, as start-gapcast.bat uses on show day: Windows ClearType adds blue/orange
  // fringes to every glyph edge, which are off-palette and look wrong on a projector anyway.
  browser = await chromium.launch({ channel: useChrome ? "chrome" : "msedge", headless: true, args: ["--disable-lcd-text"] });
  console.log(`${useChrome ? "Chrome" : "Edge"} ${browser.version()} (headless), mode=${mode}${reduced ? " reduced-motion" : ""}`);
  if (mode === "styletile") await shotStyletile(browser);
  else if (mode === "stage") await shotStage(browser);
  else if (mode === "dashboard") await shotDashboard(browser);
  else if (mode === "fonts") await fontCheck(browser);
  else if (mode === "palette") await palette(browser);
  else if (mode === "loop") await loop(browser);
  else if (mode === "perf") await perf(browser);
  else if (mode === "keys") await keys(browser);
  else throw new Error(`unknown mode ${mode}`);
} catch (e) {
  problem("harness", e.stack || String(e));
} finally {
  if (browser) await browser.close();
  server.kill();
}
if (problems.length) {
  console.log(`\nFAIL: ${problems.length} problem(s)`);
  for (const p of [...new Set(problems)]) console.log("  " + p);
  process.exit(1);
}
console.log("\nPASS: no console errors or warnings, no CSP violations, no other hosts, layout rules met");
