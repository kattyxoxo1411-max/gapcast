// Playwright checks for the redesign, in the installed Microsoft Edge (headless).
//   node scripts/shoot.mjs all                  styletile, stage, dashboard, file, fonts, keys, palette (a few minutes)
//   node scripts/shoot.mjs styletile            full-page screenshot, ₹ glyph check, contrast verdict, no overflow
//   node scripts/shoot.mjs stage [--reduced]    scenes 1-9 (?still=1) at 1920x1080, 1280x720, 2560x1440, 3840x2160 + layout rules
//   node scripts/shoot.mjs dashboard [--reduced] empty, loaded, cartons 1-4, what-if, claim message, story, at 3 sizes
//   node scripts/shoot.mjs file                 the same pages opened from disk (file://), with no server
//   node scripts/shoot.mjs fonts                ₹2,00,000 is drawn only by the self-hosted faces
//   node scripts/shoot.mjs keys                 Stage keys, presenter buttons and M; Dashboard keyboard-only walkthrough + copy
//   node scripts/shoot.mjs palette              every screenshot pixel is a token or a blend of two tokens (report)
//   node scripts/shoot.mjs loop                 one Stage auto loop: scene order and timing
//   node scripts/shoot.mjs perf                 measured fps: Stage auto loop and Dashboard intro/cartons/scroll, 1x and 4x CPU
// Starts scripts/serve.py on 127.0.0.1:8000 (or GAPCAST_PORT) and closes the browser and server at the end.
// The old (pre-redesign) version of this file is in backup_before_redesign/scripts/shoot.mjs.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";
import { chromium } from "playwright";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.GAPCAST_PORT || 8000);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error("GAPCAST_PORT must be 1024-65535");
const ORIGIN_HOST = `127.0.0.1:${PORT}`;
const HTTP = `http://${ORIGIN_HOST}/`;
const FILE = pathToFileURL(join(ROOT, "site")).href + "/";
const args = process.argv.slice(2);
const mode = args[0] || "all";
const reduced = args.includes("--reduced");
const SHOTS = join(ROOT, "design", "screenshots", "redesign");
const STAGE_SIZES = [[1920, 1080], [1280, 720], [2560, 1440], [3840, 2160]];
const DASH_SIZES = [[1920, 1080], [1366, 768], [1280, 720]];

// gc-core.js is a classic script: run it in a vm to use the same formatter and config as the page.
const sandbox = { navigator: {}, document: { documentElement: { dataset: {} } }, matchMedia: () => ({ matches: false, addEventListener() {} }) };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(readFileSync(join(ROOT, "site", "js", "gc-core.js"), "utf8"), sandbox, { filename: "gc-core.js" });
const { CONFIG, fmt } = sandbox.GC;
const demo = JSON.parse(readFileSync(join(ROOT, "site", "data", "demo.json"), "utf8"));

// Every ₹ string that may appear: formats of demo.json values, plus whole-lakh axis ticks.
function allowedRupees() {
  const vals = new Set([demo.opening_balance, demo.totals.owed, demo.totals.top3, demo.summary.lowest.amount, demo.summary.lowest_if_top3.amount]);
  for (const w of demo.weeks) [w.cash_in, w.cash_out, w.closing, w.closing_if_top3].forEach((v) => vals.add(v));
  for (const c of demo.claims) vals.add(c.amount);
  for (const b of demo.big_payments) vals.add(b.amount);
  const ok = new Set();
  for (const v of vals) for (const s of [fmt.inr(v), fmt.inr(-v), fmt.inrLakh(v), fmt.inrLakh(-v), fmt.axis(v), fmt.axis(-v)]) { ok.add(s); ok.add(`+${s}`); }
  for (let k = -10; k <= 10; k++) ok.add(fmt.axis(k * 100000));
  return ok;
}
const RUPEES_OK = allowedRupees();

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
const notes = [];
const problem = (where, msg) => problems.push(`${where}: ${msg}`);

async function newPage(browser, w, h, where, opts = {}) {
  const red = reduced || opts.reduced;
  const context = await browser.newContext({
    viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: red ? "reduce" : "no-preference",
    serviceWorkers: "block", ...(opts.context || {}),
  });
  const page = await context.newPage();
  const tag = () => `${where} @${w}x${h}${red ? " reduced" : ""}${opts.file ? " file://" : ""}`;
  page.on("console", (m) => { if (["error", "warning", "assert"].includes(m.type())) problem(tag(), `console ${m.type()}: ${m.text()}`); });
  page.on("pageerror", (e) => problem(tag(), `page error: ${e.message}`));
  const cdpLog = await context.newCDPSession(page);
  await cdpLog.send("Log.enable");
  cdpLog.on("Log.entryAdded", ({ entry }) => {
    if (entry.level === "warning" || entry.level === "error") problem(tag(), `browser log ${entry.level} (${entry.source}): ${entry.text}`);
  });
  page.on("request", (r) => {
    const u = new URL(r.url());
    const ok = opts.file ? u.protocol === "file:" : u.host === ORIGIN_HOST;
    if (!ok) problem(tag(), `request outside the site: ${r.url().slice(0, 80)}`);
  });
  page.on("requestfailed", (r) => problem(tag(), `request failed: ${r.url()} ${r.failure()?.errorText}`));
  page.on("response", (r) => { if (r.status() >= 400) problem(tag(), `HTTP ${r.status()} for ${r.url()}`); });
  await page.addInitScript(() => {
    Object.defineProperty(window, "__cspViolations", { value: [], writable: false });
    document.addEventListener("securitypolicyviolation", (e) => window.__cspViolations.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  return { context, page, tag, base: opts.file ? FILE : HTTP };
}
async function gotoReady(page, url) {
  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => document.documentElement.dataset.ready === "1", null, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
}
async function checkCsp(page, tag) {
  (await page.evaluate(() => window.__cspViolations.slice())).forEach((x) => problem(tag, `CSP violation: ${x}`));
}
function checkRupees(text, tag) {
  text = text.replace(/(₹[\d.]+)\s*\n\s*lakh/g, "$1 lakh"); // a lakh figure set on two lines (style tile kinetic type)
  const found = text.match(/[+−-]?₹\d+(?:,\d+)*(?:\.\d+)?(?: lakh|L)?/g) || [];
  for (const f of found) {
    if (f.startsWith("-")) problem(tag, `hyphen used as minus: ${f}`);
    else if (!RUPEES_OK.has(f)) problem(tag, `₹ figure not from demo.json: ${f}`);
  }
  return found;
}

/** Stage layout rules on the logical 1920x1080 frame: speaker band, 96 px margin, min text size, nothing covers text. */
async function checkLayout(page, tag, { minFont }) {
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
    // Ink box of a text run (range rects cover the font's whole ascent/descent; canvas metrics give the glyphs).
    const cv = document.createElement("canvas").getContext("2d");
    const ink = (t, q) => {
      const cs = getComputedStyle(t.parentElement);
      cv.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const str = cs.textTransform === "uppercase" ? t.textContent.toUpperCase() : t.textContent;
      const m = cv.measureText(str.trim());
      const k = q.height / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent);
      return { left: q.left, right: q.right, top: q.top + (m.fontBoundingBoxAscent - m.actualBoundingBoxAscent) * k, bottom: q.top + (m.fontBoundingBoxAscent + m.actualBoundingBoxDescent) * k };
    };
    const skip = (n) => !visible(n) || n.closest("[inert]");
    const issues = [], small = [], boxes = [];
    for (const n of document.querySelectorAll("[data-critical]")) {
      if (skip(n)) continue;
      const r = n.getBoundingClientRect();
      if (!r.width || !r.height) continue;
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
        const fs = parseFloat(getComputedStyle(t.parentElement).fontSize);
        if (fs < minFont - 0.01) small.push(`${fs}px "${t.textContent.trim().slice(0, 30)}"`);
      }
      const b = { x: (L - ox) / s, y: (T - oy) / s, w: (R - L) / s, h: (B - T) / s };
      const name = (n.getAttribute("aria-label") || n.textContent || n.className.baseVal || n.className || n.tagName).toString().replace(/\s+/g, " ").trim().slice(0, 40);
      boxes.push({ name, ...b });
      const e = 0.5;
      if (b.x < bx1 - e && b.x + b.w > bx0 + e && b.y < by1 - e && b.y + b.h > by0 + e) issues.push(`in speaker band: "${name}" ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}x${Math.round(b.h)}`);
      if (b.x < M - e || b.y < M - e || b.x + b.w > W - M + e || b.y + b.h > H - M + e) issues.push(`inside 96px margin: "${name}" ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}x${Math.round(b.h)}`);
    }
    // Occlusion: every critical text run must be the top painted thing at 3 points along it.
    const all = [...document.querySelectorAll("*")];
    const saved = all.map((e) => (e.style ? e.style.pointerEvents : ""));
    all.forEach((e) => { if (e.style) e.style.pointerEvents = "auto"; });
    const paints = (e) => {
      if (e instanceof SVGElement) return !(e instanceof SVGSVGElement) && !(e instanceof SVGGElement) && !e.closest("defs, clipPath, mask");
      const cs = getComputedStyle(e);
      if (+cs.opacity < 0.05) return false;
      const bg = cs.backgroundColor;
      const hasBg = bg && bg !== "transparent" && !/rgba\(.*,\s*0\)$/.test(bg);
      return hasBg || cs.backgroundImage !== "none" || ["IMG", "CANVAS", "VIDEO"].includes(e.tagName) || [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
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
            for (const e of document.elementsFromPoint(q.left + q.width * fx, q.top + q.height / 2)) {
              if (e === t.parentElement || e.contains(t.parentElement)) break;
              if (n.contains(e) || !paints(e)) continue;
              const who = (e.getAttribute("aria-label") || e.textContent || e.className.baseVal || e.className || e.tagName).toString().replace(/\s+/g, " ").trim().slice(0, 30);
              issues.push(`covered: "${t.textContent.trim().slice(0, 30)}" is under "${who}"`);
              break;
            }
          }
        }
      }
    }
    all.forEach((e, i) => { if (e.style) e.style.pointerEvents = saved[i]; });
    const doc = document.documentElement;
    if (doc.scrollWidth > innerWidth || doc.scrollHeight > innerHeight) issues.push(`page scrolls: ${doc.scrollWidth}x${doc.scrollHeight} in ${innerWidth}x${innerHeight}`);
    return { issues, small: [...new Set(small)], boxes, text: f.innerText };
  }, { band: CONFIG.speakerBand, minFont });
  res.issues.forEach((i) => problem(tag, i));
  return res;
}

// Copy that must be on screen, filled from demo.json (compared case-blind, whitespace collapsed).
function expectedCopy() {
  const d = demo, s = d.summary, c1 = d.claims[0], cnt = d.meta.counts;
  const low = d.weeks[s.lowest.week - 1], back = d.weeks[s.first_week_above_zero_after_gap - 1];
  return {
    0: ["GapCast", "v0.1", "13-WEEK CASH FORECAST // MONEY SUPPLIERS OWE", "ALL NAMES & NUMBERS FICTIONAL"],
    1: ["> booting GAPCAST.EXE", "> files: 3 · engines: 2 · screens: 1", `> forecast window: ${d.weeks.length} weeks`, "> status: READY",
      "SEE THE GAP. CLAIM THE CASH.", "DEMO · FICTIONAL DATA"],
    2: ["PROFITABLE ON PAPER.", "SHORT ON CASH.", "YOU PAY SUPPLIERS NOW", "SHOPS PAY YOU LATER", "THE GAP IN BETWEEN",
      "Plus money suppliers owe you, stuck in PDFs, paper and WhatsApp.", "SCHEME_CIRCULAR.PDF", "CREDIT NOTE · PENDING", "PAPER LEDGER"],
    3: ["3 FILES IN", `READ: ${cnt.purchase_bills} bills · ${cnt.credit_notes} credit notes · ${cnt.scheme_circulars} scheme circulars · ${cnt.sales_invoices} invoices · ${cnt.bank_lines} bank lines`,
      "CASH ENGINE", "13-WEEK FORECAST", "CLAIMS ENGINE", "MONEY OWED", "1 SCREEN", "Demo files are fictional."],
    4: [`NEXT ${d.weeks.length}`, "WEEKS", `Cash goes ${fmt.inrLakh(-s.lowest.amount)} short in the week of ${fmt.dayMonthLong(low.start)}.`,
      `${d.meta.distributor} · as of ${fmt.longDate(d.meta.as_of)}`, fmt.inr(s.lowest.amount), `week of ${low.label}`,
      "Weeks below zero", "Back above zero", `WK ${fmt.pad2(back.n)} · ${back.label}`],
    5: ["SUPPLIERS OWE YOU", fmt.inr(d.totals.owed), "Ranked by amount, then oldest first. Every claim shows its bills.", "Claim first",
      "Suppliers and bills are fictional.", ...d.claims.flatMap((c) => [c.supplier, c.reason, c.bills.join(", "), `${c.days_pending} days`, fmt.inr(c.amount)])],
    6: ["WHAT IF THE TOP 3 PAY?", `It doesn't fix everything. It shows which ${fmt.inr(d.totals.top3)} to chase first.`,
      fmt.inr(s.lowest.amount), fmt.inr(s.lowest_if_top3.amount), "Weeks below zero", `+${fmt.inr(d.totals.top3)}`, "Back from 3 claims"],
    7: ["DRAFTED. NOT SENT.", `DRAFT_01.TXT · ${c1.supplier}`, c1.message, "Copied", "The owner hits send.", "Not us."],
    8: ["CODE DOES THE MATHS.", "AI READS THE PDFs.", "THE OWNER DECIDES.", "Read-only", "No money moves", "Nothing sent without the owner", "AI text checked against the numbers"],
    9: ["SEE THE GAP. CLAIM THE CASH.", "Built for India's FMCG distributors.", "Prototype on fictional data. Not legal, tax or financial advice."],
  };
}
const norm = (t) => t.replace(/\s+/g, " ").trim().toUpperCase();

async function shotStyletile(browser, opts = {}) {
  const dir = join(SHOTS, "styletile");
  mkdirSync(dir, { recursive: true });
  const { context, page, tag, base } = await newPage(browser, 1920, 1080, "styletile", opts);
  await gotoReady(page, `${base}styletile.html`);
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => ({ rupee: document.documentElement.dataset.rupee, contrast: document.documentElement.dataset.contrast,
    notes: document.documentElement.dataset.contrastNotes || "", sw: document.documentElement.scrollWidth, text: document.body.innerText }));
  if (r.rupee !== "pass") problem(tag(), `₹ glyph check: ${r.rupee}`);
  if (r.contrast !== "pass") problem(tag(), `contrast table: ${r.contrast}`);
  if (r.sw > 1920) problem(tag(), `horizontal overflow: ${r.sw}px`);
  checkRupees(r.text, tag());
  if (!opts.file) await page.screenshot({ path: join(dir, "styletile-1920x1080-full.png"), fullPage: true });
  await checkCsp(page, tag());
  notes.push(`styletile${opts.file ? " (file://)" : ""}: ₹ glyph ${r.rupee}, contrast ${r.contrast}${r.notes ? ` (notes: ${r.notes})` : ""}`);
  await context.close();
}

async function shotStage(browser, opts = {}) {
  const dir = join(SHOTS, reduced ? "stage-reduced" : "stage");
  mkdirSync(dir, { recursive: true });
  const report = [];
  const sizes = opts.file ? [[1920, 1080]] : STAGE_SIZES;
  for (const [w, h] of sizes) {
    const { context, page, tag, base } = await newPage(browser, w, h, "stage", opts);
    await page.mouse.move(5, 5);
    for (let n = 1; n <= 9; n++) {
      await gotoReady(page, `${base}index.html?scene=${n}&still=1`);
      await page.waitForTimeout(150);
      const where = `${tag()} scene ${n}`;
      if (opts.file) { await checkCsp(page, where); continue; }
      if (w === 1920 || w === 1280) await page.screenshot({ path: join(dir, `scene${n}-${w}x${h}.png`) });
      const res = await checkLayout(page, where, { minFont: 28 });
      const rupees = checkRupees(res.text, where);
      if (!/fictional/i.test(res.text)) problem(where, `"fictional" not visible`);
      if (w === 1920) {
        const seen = norm(res.text);
        const want = [...expectedCopy()[0], ...expectedCopy()[n]];
        const missing = want.filter((x) => !seen.includes(norm(x)));
        missing.forEach((x) => problem(where, `copy missing: "${x.slice(0, 60)}"`));
        report.push(`scene ${n}: ${res.boxes.length} critical boxes, copy ${missing.length ? "MISSING " + missing.length : `all ${want.length} strings`}, ₹: ${[...new Set(rupees)].join(" ") || "none"}`);
        if (res.small.length) report.push(`  text under 28px in critical content: ${res.small.join("; ")}`);
      }
      await checkCsp(page, where);
    }
    await context.close();
  }
  if (report.length) console.log(report.join("\n"));
}

/** Dashboard checks: no sideways scroll, smallest visible text, an open panel fits the window, ₹ from demo.json. */
async function dashCheck(page, where) {
  const r = await page.evaluate(() => {
    const vis = (n) => { for (let p = n; p && p.nodeType === 1; p = p.parentElement) { const cs = getComputedStyle(p); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity < 0.05) return false; } return true; };
    let minFs = 99, minTxt = "";
    const tw = document.createTreeWalker(document.getElementById("dashboard"), NodeFilter.SHOW_TEXT);
    for (let t = tw.nextNode(); t; t = tw.nextNode()) {
      if (!t.textContent.trim() || !vis(t.parentElement) || t.parentElement.closest("[inert]")) continue;
      const fs = parseFloat(getComputedStyle(t.parentElement).fontSize);
      if (fs < minFs) { minFs = fs; minTxt = t.textContent.trim().slice(0, 40); }
    }
    const pnl = document.getElementById("pnl");
    let box = null;
    if (pnl && document.documentElement.classList.contains("bench-open")) { const b = pnl.getBoundingClientRect(); box = [b.left, b.top, b.right, b.bottom].map(Math.round); }
    return { sw: document.documentElement.scrollWidth, iw: innerWidth, ih: innerHeight, minFs, minTxt, box, text: document.getElementById("dashboard").innerText };
  });
  if (r.sw > r.iw) problem(where, `horizontal overflow: ${r.sw}px in ${r.iw}px`);
  if (r.minFs < 12) problem(where, `text under 12px: ${r.minFs}px "${r.minTxt}"`);
  if (r.box && (r.box[0] < 0 || r.box[1] < 0 || r.box[2] > r.iw || r.box[3] > r.ih)) problem(where, `panel outside the window: ${r.box.join(",")}`);
  if (!/fictional/i.test(r.text)) problem(where, `"fictional" not visible`);
  checkRupees(r.text, where);
  return r;
}

async function shotDashboard(browser, opts = {}) {
  const dir = join(SHOTS, reduced ? "dashboard-reduced" : "dashboard");
  mkdirSync(dir, { recursive: true });
  const sizes = opts.file ? [[1920, 1080]] : DASH_SIZES;
  const log = [];
  for (const [w, h] of sizes) {
    const { context, page, tag, base } = await newPage(browser, w, h, "dashboard", { ...opts, context: { permissions: ["clipboard-read", "clipboard-write"] } });
    const shot = async (name) => { if (!opts.file && (w === 1920 || name === "loaded")) await page.screenshot({ path: join(dir, `${name}-${w}x${h}.png`) }); };
    await gotoReady(page, `${base}index.html?mode=dashboard`);
    await page.waitForTimeout(1600);
    await shot("empty");
    await dashCheck(page, `${tag()} empty`);
    await page.click("#load-demo");
    await page.waitForFunction(() => document.documentElement.dataset.dash === "loaded", null, { timeout: 15000 });
    await page.waitForTimeout(2600);
    await shot("loaded");
    const loaded = await dashCheck(page, `${tag()} loaded`);
    const cartons = await page.$$eval(".ct-btn", (bs) => bs.map((b) => b.getBoundingClientRect().bottom));
    if (cartons.length !== 4) problem(tag(), `expected 4 cartons, found ${cartons.length}`);
    if (w === 1920 && Math.max(...cartons) > h) problem(tag(), `cartons below the fold at ${w}x${h}`);
    const expanded = () => page.$$eval(".ct-btn", (bs) => bs.map((b) => b.getAttribute("aria-expanded")).join(","));
    for (const k of [1, 2, 3, 4]) {
      await page.keyboard.press(String(k));
      await page.waitForTimeout(1500);
      const want = [1, 2, 3, 4].map((i) => String(i === k)).join(",");
      if ((await expanded()) !== want) problem(tag(), `key ${k}: aria-expanded ${await expanded()}, want ${want}`);
      await shot(`panel${k}`);
      await dashCheck(page, `${tag()} panel ${k}`);
      if (k === 2) {
        await page.click('.cl-row[data-claim="1"]');
        await page.waitForTimeout(400);
        const t = await page.evaluate(() => document.getElementById("msg2-text").textContent);
        if (t !== demo1()) problem(tag(), "claim 1 drawer text is not the drafted message from demo.json");
        await page.click("#copy2-msg");
        await page.waitForTimeout(300);
        const clip = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n");
        if (clip !== demo1()) problem(tag(), "Copy did not put the exact message on the clipboard");
        await shot("panel2-message");
        await dashCheck(page, `${tag()} panel 2 message`);
        await page.keyboard.press("Escape");
        await page.waitForTimeout(400);
      }
      if (k === 3) {
        await page.click("#tog-top3");
        await page.waitForTimeout(900);
        const v = await page.evaluate(() => ["st-lowest", "st-below", "st-back"].map((id) => document.getElementById(id).textContent.trim()));
        const s = demo.summary, back = demo.weeks[s.first_week_above_zero_after_gap_if_top3 - 1];
        const wantV = [fmt.inr(s.lowest_if_top3.amount), String(s.weeks_below_zero_if_top3), `WK ${fmt.pad2(back.n)} · ${back.label}`];
        if (v.join("|") !== wantV.join("|")) problem(tag(), `what-if values ${v.join(" | ")}, want ${wantV.join(" | ")}`);
        if (w === 1920) log.push(`what-if (top 3 paid): ${v.join(" | ")}`);
        await shot("panel3-top3");
        await dashCheck(page, `${tag()} panel 3 top3`);
      }
      await page.keyboard.press("Escape");
      await page.waitForTimeout(1100);
      if ((await expanded()) !== "false,false,false,false") problem(tag(), `Esc did not close carton ${k}`);
    }
    // Story: each beat at the top of the window; then the end of the page (every count-up finished).
    if (w === 1920 && !opts.file) {
      const n = await page.$$eval(".beat", (b) => b.length);
      for (let i = 0; i < n; i++) {
        await page.evaluate((i) => { const b = document.querySelectorAll(".beat")[i]; window.scrollBy(0, b.getBoundingClientRect().top - 120); }, i);
        await page.waitForTimeout(900);
        await shot(`story${i + 1}`);
      }
    }
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(900);
    await shot("footer");
    await dashCheck(page, `${tag()} story end`);
    if (w === 1920) log.push(`dashboard ${w}x${h}: smallest text ${loaded.minFs}px ("${loaded.minTxt}"), page ${loaded.sw}px wide`);
    await checkCsp(page, tag());
    await context.close();
  }
  if (log.length) console.log(log.join("\n"));
}
function demo1() { return demo.claims[0].message; }

async function fileMode(browser) {
  await shotStyletile(browser, { file: true });
  await shotStage(browser, { file: true });
  await shotDashboard(browser, { file: true });
  notes.push("file://: style tile, Stage scenes 1-9 and the Dashboard (load, 4 cartons, what-if, copy) ran from disk");
}

async function fontCheck(browser) {
  const { context, page, tag } = await newPage(browser, 1920, 1080, "fonts");
  await gotoReady(page, `${HTTP}styletile.html`);
  const cdp = await context.newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const text = fmt.inr(demo.summary.lowest.amount); // −₹2,00,000
  for (const [fam, style, weight] of [["var(--font-display)", "normal", "400"], ["var(--font-display)", "italic", "400"], ["var(--font-ui)", "normal", "600"], ["var(--font-num)", "normal", "500"]]) {
    await page.evaluate(({ fam, style, weight, text }) => {
      const n = document.createElement("div");
      n.id = "fontprobe"; n.textContent = text;
      n.style.fontFamily = fam; n.style.fontStyle = style; n.style.fontWeight = weight; n.style.fontSize = "64px";
      document.body.append(n);
    }, { fam, style, weight, text });
    await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));
    const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#fontprobe" });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    if (!fonts.length) problem(tag(), `no font information for ${fam}: check not valid`);
    for (const f of fonts) if (!f.isCustomFont || !/Instrument Serif|Inter Tight|IBM Plex Mono/i.test(f.familyName)) problem(tag(), `fallback font for ${text} in ${fam} ${style}: ${f.familyName}`);
    console.log(`${text} [${fam} ${style} ${weight}] -> ${fonts.map((f) => `${f.familyName} (${f.isCustomFont ? "self-hosted" : "SYSTEM"}, ${f.glyphCount} glyphs)`).join(" + ")}`);
    await page.evaluate(() => document.getElementById("fontprobe").remove());
  }
  await context.close();
}

async function keys(browser) {
  const { context, page, tag } = await newPage(browser, 1920, 1080, "keys", { context: { permissions: ["clipboard-read", "clipboard-write"] } });
  const log = [];
  const expect = (cond, what) => { log.push(`${cond ? "PASS" : "FAIL"}  ${what}`); if (!cond) problem(tag(), `keys: ${what}`); };
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const scene = () => ev(() => +document.documentElement.dataset.scene);
  await gotoReady(page, `${HTTP}index.html?scene=1`);
  await page.keyboard.press("PageDown"); await page.waitForTimeout(150);
  await page.keyboard.press("PageDown"); await page.waitForTimeout(1000);
  expect(await scene() === 2, "PageDown finishes the entrance, the next PageDown moves to scene 2");
  await page.keyboard.press("ArrowRight"); await page.waitForTimeout(150); await page.keyboard.press("ArrowRight"); await page.waitForTimeout(1000);
  expect(await scene() === 3, "ArrowRight moves to scene 3");
  await page.keyboard.press("PageUp"); await page.waitForTimeout(1000);
  expect(await scene() === 2, "PageUp goes back to scene 2");
  await page.keyboard.press("7"); await page.waitForTimeout(1000);
  expect(await scene() === 7, "key 7 jumps to scene 7");
  await page.mouse.move(1700, 1000); await page.waitForTimeout(100);
  await page.click("#presenter .pc-prev"); await page.waitForTimeout(1000);
  expect(await scene() === 6, "on-screen ← button goes back to scene 6");
  await page.click("#presenter .pc-next"); await page.waitForTimeout(150); await page.click("#presenter .pc-next"); await page.waitForTimeout(1000);
  expect(await scene() === 7, "on-screen → button moves to scene 7");
  expect(await ev(() => !document.activeElement || document.activeElement === document.body), "clicking a presenter button leaves focus on the page (clicker keys still work)");
  await page.keyboard.press("m"); await page.waitForTimeout(300);
  expect(await ev(() => document.documentElement.dataset.motion === "off" && /MOTION OFF/i.test(document.getElementById("hud").innerText)), "M turns motion off and the HUD shows MOTION OFF");
  expect(await ev(() => document.querySelector("#presenter .pc-motion").getAttribute("aria-pressed") === "false"), "the Motion button shows the off state");
  await page.keyboard.press("m"); await page.waitForTimeout(300);
  expect(await ev(() => document.documentElement.dataset.motion === "on"), "M turns motion back on");
  await page.keyboard.press("b"); await page.waitForTimeout(200);
  expect(await ev(() => document.body.classList.contains("is-blank")), "B blanks the screen");
  await page.keyboard.press("."); await page.waitForTimeout(200);
  expect(!(await ev(() => document.body.classList.contains("is-blank"))), ". unblanks");
  await page.keyboard.press("g"); await page.waitForTimeout(200);
  expect(await ev(() => document.body.classList.contains("show-guides")), "G shows the speaker band overlay");
  await page.keyboard.press("g");
  await page.keyboard.press("h"); await page.waitForTimeout(200);
  expect(await ev(() => document.body.classList.contains("hud-hidden")), "H hides the HUD");
  await page.keyboard.press("h");
  await page.mouse.click(960, 300); await page.waitForTimeout(600);
  expect(await scene() === 7, "a click on the slide itself does nothing");
  await page.keyboard.press("r"); await page.waitForTimeout(1000);
  expect(await scene() === 1, "R restarts at scene 1");
  await page.keyboard.press("a"); await page.waitForTimeout(200);
  expect(await ev(() => document.documentElement.dataset.auto === "1" && document.querySelector("#presenter .pc-auto").getAttribute("aria-pressed") === "true"), "A turns auto-play on (button shows it)");
  await page.keyboard.press("a");
  await page.keyboard.press("d"); await page.waitForTimeout(700);
  expect(await ev(() => document.documentElement.dataset.mode === "dashboard"), "D opens the Dashboard");

  // Dashboard, keyboard only.
  await page.keyboard.press("Tab");
  expect(await ev(() => document.activeElement && document.activeElement.id === "load-demo"), "Tab reaches Load demo files first");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.documentElement.dataset.dash === "loaded", null, { timeout: 15000 });
  await page.waitForTimeout(2600);
  const order = [];
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    order.push(await ev(() => {
      const a = document.activeElement;
      if (!a || a === document.body) return { name: "body", ring: "", carton: false };
      const cs = getComputedStyle(a);
      return { name: a.id || (a.getAttribute("aria-label") || a.className).slice(0, 24), ring: `${cs.outlineStyle} ${cs.outlineWidth}`, carton: a.classList.contains("ct-btn") };
    }));
  }
  log.push(`      tab order after load: ${order.map((o) => o.name).join(" > ")}`);
  const firstCarton = order.findIndex((o) => o.carton);
  expect(firstCarton >= 0 && order.slice(firstCarton, firstCarton + 4).every((o) => o.carton), "Tab walks the 4 cartons in a row");
  expect(order.filter((o) => o.name !== "body").every((o) => /solid 3px/.test(o.ring)), "every Tab stop shows a solid 3px focus ring");
  await page.focus(".ct-btn");
  await page.keyboard.press("Enter"); await page.waitForTimeout(1500);
  expect(await ev(() => document.querySelector(".ct-btn").getAttribute("aria-expanded") === "true" && document.activeElement.id === "pnl-h"), "Enter on carton 01 opens it; focus moves to the panel heading");
  let trapped = true;
  for (let i = 0; i < 25; i++) { await page.keyboard.press("Tab"); if (!(await ev(() => document.getElementById("pnl").contains(document.activeElement)))) trapped = false; }
  expect(trapped, "Tab stays inside the open panel (25 presses)");
  await page.keyboard.press("Escape"); await page.waitForTimeout(1100);
  expect(await ev(() => document.activeElement === document.querySelector(".ct-btn") && document.activeElement.getAttribute("aria-expanded") === "false"), "Esc closes it and focus returns to carton 01");
  await page.keyboard.press("2"); await page.waitForTimeout(1500);
  await page.focus('.cl-row[data-claim="1"]');
  await page.keyboard.press("Enter"); await page.waitForTimeout(500);
  expect(await ev(() => document.getElementById("msg2-text").textContent.length > 0 && document.activeElement && document.activeElement.id === "copy2-msg"), "Enter on claim 01 opens its message; focus moves to Copy");
  await page.keyboard.press("Enter"); await page.waitForTimeout(400);
  const clip = (await ev(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n");
  expect(clip === demo1(), "Copy puts the exact drafted message on the clipboard");
  expect(await ev(() => /Copied/.test(document.getElementById("copy2-msg").textContent)), "button shows Copied");
  await page.keyboard.press("Escape"); await page.waitForTimeout(500);
  expect(await ev(() => document.documentElement.classList.contains("bench-open") && document.activeElement.dataset.claim === "1"), "first Esc closes the message, focus back on claim 01");
  await page.keyboard.press("Escape"); await page.waitForTimeout(1100);
  expect(await ev(() => !document.documentElement.classList.contains("bench-open") && document.activeElement.getAttribute("aria-expanded") === "false"), "second Esc closes the panel, focus back on carton 02");
  await page.keyboard.press("Escape"); await page.waitForTimeout(700);
  expect(await ev(() => document.documentElement.dataset.mode === "stage"), "Esc with nothing open returns to the Stage");
  await checkCsp(page, tag());
  await context.close();
  console.log(log.join("\n"));
}

// Palette: every pixel should be one of the 9 tokens or lie on the straight line between two of them
// (anti-aliasing and alpha blends of one colour over another). Reported as a share of pixels.
async function palette(browser) {
  const hex = ["#003B2F", "#C8F2E4", "#F3F0E8", "#F1EEE3", "#4B5A50", "#303B33", "#F4510B", "#F21D24", "#F20B0B"];
  const PAL = hex.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const TOL = 8;
  const files = [];
  const walk = (d) => { if (!existsSync(d)) return; for (const f of readdirSync(d, { withFileTypes: true })) { const p = join(d, f.name); if (f.isDirectory()) walk(p); else if (f.name.endsWith(".png") && !f.name.includes("full")) files.push(p); } };
  walk(SHOTS);
  if (!files.length) { problem("palette", "no screenshots: run stage/dashboard first"); return; }
  const context = await browser.newContext();
  const page = await context.newPage();
  let total = 0, off = 0;
  const lines = [];
  for (const f of files) {
    const r = await page.evaluate(async ({ b64, PAL, TOL }) => {
      const bin = atob(b64);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const bmp = await createImageBitmap(new Blob([u8], { type: "image/png" }));
      const cv = new OffscreenCanvas(bmp.width, bmp.height);
      const g = cv.getContext("2d");
      g.drawImage(bmp, 0, 0);
      const px = g.getImageData(0, 0, bmp.width, bmp.height).data;
      const segDist = (P, A, B) => {
        const ab = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], ap = [P[0] - A[0], P[1] - A[1], P[2] - A[2]];
        const L = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
        const t = L ? Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L)) : 0;
        return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t);
      };
      const cache = new Map();
      let off = 0, n = 0, worst = 0, worstRgb = null;
      for (let i = 0; i < px.length; i += 4) {
        const key = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
        let d = cache.get(key);
        if (d === undefined) {
          const P = [px[i], px[i + 1], px[i + 2]];
          d = Infinity;
          for (let a = 0; a < PAL.length && d > TOL; a++) for (let b = a; b < PAL.length; b++) d = Math.min(d, segDist(P, PAL[a], PAL[b]));
          cache.set(key, d);
        }
        n++;
        if (d > TOL) { off++; if (d > worst) { worst = d; worstRgb = [px[i], px[i + 1], px[i + 2]]; } }
      }
      return { n, off, worst, worstRgb };
    }, { b64: readFileSync(f).toString("base64"), PAL, TOL });
    total += r.n; off += r.off;
    lines.push({ name: f.slice(SHOTS.length + 1), pct: (100 * r.off) / r.n, worst: r.worstRgb ? ` (worst rgb(${r.worstRgb}) ${r.worst.toFixed(0)} away)` : "" });
  }
  await context.close();
  lines.sort((a, b) => b.pct - a.pct);
  console.log(`palette: ${files.length} screenshots, ${((100 * off) / total).toFixed(3)}% of pixels are not a token or a two-token blend (tolerance ${TOL}). Worst files:\n  ${lines.slice(0, 6).map((l) => `${l.name}: ${l.pct.toFixed(3)}%${l.worst}`).join("\n  ")}`);
  notes.push(`palette: ${((100 * off) / total).toFixed(3)}% of pixels off the 9 tokens and their two-colour blends`);
}

async function loop(browser) {
  const { context, page, tag } = await newPage(browser, 1920, 1080, "loop");
  await page.addInitScript(() => {
    const log = [];
    Object.defineProperty(window, "__scenes", { value: log });
    new MutationObserver((recs) => recs.forEach((r) => { if (r.target === document.documentElement) log.push([performance.now(), r.target.dataset.scene]); }))
      .observe(document, { subtree: true, attributes: true, attributeFilter: ["data-scene"] });
  });
  await gotoReady(page, `${HTTP}index.html?auto=1`);
  const total = CONFIG.durations.reduce((a, b) => a + b, 0);
  await page.waitForTimeout((total + 4) * 1000);
  const seq = await page.evaluate(() => window.__scenes.map(([t, s]) => [t / 1000, +s]));
  const got = seq.map(([, s]) => s);
  const wantSeq = [...CONFIG.durations.map((_, k) => k + 1), 1];
  if (!wantSeq.every((s, k) => got[k] === s)) problem(tag(), `loop: scene order ${got.join(",")} (want ${wantSeq.join(",")})`);
  const held = [];
  for (let k = 1; k < Math.min(seq.length, wantSeq.length); k++) {
    const dt = seq[k][0] - seq[k - 1][0];
    held.push(`${seq[k - 1][1]}:${dt.toFixed(2)}s`);
    if (Math.abs(dt - CONFIG.durations[k - 1]) > 0.6) problem(tag(), `loop: scene ${seq[k - 1][1]} held ${dt.toFixed(2)}s, want ${CONFIG.durations[k - 1]}s`);
  }
  console.log(`loop: scene order ${got.join(",")}; held ${held.join(" ")}`);
  await checkCsp(page, tag());
  await context.close();
}

// ---------------------------------------------------------------- measured fps
const instrument = () => {
  const st = { frames: new Float64Array(60000), n: 0, long: [], marks: [] };
  Object.defineProperty(window, "__perf", { value: st });
  const tick = (t) => { if (st.n < st.frames.length) st.frames[st.n++] = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  new PerformanceObserver((l) => l.getEntries().forEach((e) => st.long.push([e.startTime, e.duration]))).observe({ type: "longtask", buffered: true });
  new MutationObserver((recs) => recs.forEach((r) => { if (r.target === document.documentElement) st.marks.push(["scene", performance.now()]); }))
    .observe(document, { subtree: true, attributes: true, attributeFilter: ["data-scene"] });
};
const fpsIn = (frames, a, b) => { const f = frames.filter((t) => t >= a && t < b); return f.length > 1 ? ((f.length - 1) * 1000) / (f.at(-1) - f[0]) : 0; };
const worstFrame = (frames, a, b) => { const f = frames.filter((t) => t >= a && t < b); let m = 0; for (let i = 1; i < f.length; i++) m = Math.max(m, f[i] - f[i - 1]); return +m.toFixed(1); };
const getPerf = (page) => page.evaluate(() => { const p = window.__perf; return { frames: Array.from(p.frames.subarray(0, p.n)), long: p.long, marks: p.marks }; });
const mark = (page, name) => page.evaluate((n) => { window.__perf.marks.push([n, performance.now()]); }, name);

async function perfStage(browser, rate) {
  const total = CONFIG.durations.reduce((a, b) => a + b, 0);
  const { context, page, tag } = await newPage(browser, 1920, 1080, `perf-stage-${rate}x`);
  await page.addInitScript(instrument);
  const cdp = await context.newCDPSession(page);
  if (rate > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate });
  await gotoReady(page, `${HTTP}index.html?auto=1`);
  await page.waitForTimeout((total + 1) * 1000);
  const st = await getPerf(page);
  await checkCsp(page, tag());
  await context.close();
  const scenes = st.marks.filter((m) => m[0] === "scene").map((m) => m[1]);
  const TR = (CONFIG.transitionSec + 0.8) * 1000; // the wipe plus the busiest part of the entrance
  const wins = scenes.slice(1).map((t) => [t, t + TR]);
  const tf = wins.map(([a, b]) => fpsIn(st.frames, a, b));
  const secs = [];
  for (let t = st.frames[0]; t + 1000 < st.frames.at(-1); t += 1000) secs.push(fpsIn(st.frames, t, t + 1000));
  secs.sort((a, b) => a - b);
  return {
    cpu: `${rate}x`, seconds: +((st.frames.at(-1) - st.frames[0]) / 1000).toFixed(1),
    avgFps: +fpsIn(st.frames, st.frames[0], st.frames.at(-1) + 1).toFixed(1),
    worst1sFps: +(secs[0] || 0).toFixed(1), p5_1sFps: +(secs[Math.floor(secs.length * 0.05)] || 0).toFixed(1),
    transitions: wins.length, minTransitionFps: +Math.min(...tf).toFixed(1), avgTransitionFps: +(tf.reduce((a, b) => a + b, 0) / tf.length).toFixed(1),
    worstFrameMs: worstFrame(st.frames, st.frames[0] + 1000, st.frames.at(-1) + 1),
    longTasks: st.long.length, longestTaskMs: +Math.max(0, ...st.long.map(([, d]) => d)).toFixed(1),
  };
}

async function perfDashboard(browser, rate) {
  const { context, page, tag } = await newPage(browser, 1920, 1080, `perf-dash-${rate}x`);
  await page.addInitScript(instrument);
  const cdp = await context.newCDPSession(page);
  if (rate > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate });
  await gotoReady(page, `${HTTP}index.html?mode=dashboard`);
  await page.mouse.move(1500, 300);
  await page.waitForTimeout(1500);
  await mark(page, "idle"); await page.waitForTimeout(5000); await mark(page, "idle-end");
  const particles = await page.evaluate(() => (GC.lowPower ? GC.CONFIG.money.lowPower : GC.CONFIG.money.desktop));
  await mark(page, "load"); await page.click("#load-demo");
  await page.waitForFunction(() => document.documentElement.dataset.dash === "loaded", null, { timeout: 30000 });
  await page.waitForTimeout(2500); await mark(page, "load-end");
  for (const k of [1, 2, 3, 4]) {
    await mark(page, `open${k}`); await page.keyboard.press(String(k)); await page.waitForTimeout(1300); await mark(page, `open${k}-end`);
    await mark(page, `close${k}`); await page.keyboard.press("Escape"); await page.waitForTimeout(1100); await mark(page, `close${k}-end`);
  }
  await mark(page, "scroll");
  for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 90); await page.waitForTimeout(100); }
  await mark(page, "scroll-end");
  const st = await getPerf(page);
  await checkCsp(page, tag());
  await context.close();
  const at = (n) => st.marks.find((m) => m[0] === n)[1];
  const win = (n) => [at(n), at(`${n}-end`)];
  const row = (label, [a, b]) => ({ window: label, fps: +fpsIn(st.frames, a, b).toFixed(1), worstFrameMs: worstFrame(st.frames, a, b),
    longTasks: st.long.filter(([t, d]) => t < b && t + d > a).length });
  const opens = [1, 2, 3, 4].map((k) => row(`open carton ${k}`, win(`open${k}`)));
  const closes = [1, 2, 3, 4].map((k) => row(`close carton ${k}`, win(`close${k}`)));
  return { cpu: `${rate}x`, particlesCap: particles, rows: [row("hero idle 5 s (money layer)", win("idle")), row("load demo + conveyor", win("load")), ...opens, ...closes, row("story scroll 4 s", win("scroll"))] };
}

async function perf(browser) {
  const out = {
    method: "requestAnimationFrame timestamps recorded in the page (buffer allocated up front); fps = (frames - 1) / span of each window; long tasks from PerformanceObserver('longtask'). Headless Microsoft Edge, 1920x1080, on this laptop. 4x = DevTools CPU throttling.",
    stage: [], dashboard: [],
  };
  for (const rate of [1, 4]) {
    out.stage.push(await perfStage(browser, rate));
    console.log("stage", JSON.stringify(out.stage.at(-1)));
    out.dashboard.push(await perfDashboard(browser, rate));
    console.log("dashboard", JSON.stringify(out.dashboard.at(-1)));
  }
  writeFileSync(join(ROOT, "design", "perf-redesign.json"), JSON.stringify(out, null, 2));
  console.log("written design/perf-redesign.json");
}

const server = mode === "palette" ? null : await startServer();
let browser;
try {
  // Grayscale text smoothing, as start-gapcast.bat uses on show day (ClearType fringes are off-palette).
  browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--disable-lcd-text"] });
  console.log(`Edge ${browser.version()} (headless), mode=${mode}${reduced ? " reduced-motion" : ""}`);
  const run = { styletile: shotStyletile, stage: shotStage, dashboard: shotDashboard, file: fileMode, fonts: fontCheck, keys, palette, loop, perf };
  if (mode === "all") {
    for (const m of ["styletile", "stage", "dashboard", "file", "fonts", "keys", "palette"]) { console.log(`\n== ${m}`); await run[m](browser); }
  } else if (run[mode]) await run[mode](browser);
  else throw new Error(`unknown mode ${mode}`);
} catch (e) {
  problem("harness", e.stack || String(e));
} finally {
  if (browser) await browser.close();
  if (server) server.kill();
}
if (notes.length) console.log("\n" + notes.join("\n"));
if (problems.length) {
  console.log(`\nFAIL: ${problems.length} problem(s)`);
  for (const p of [...new Set(problems)]) console.log("  " + p);
  process.exit(1);
}
console.log("\nPASS: no console errors or warnings, no CSP violations, nothing outside the site, layout rules met");
