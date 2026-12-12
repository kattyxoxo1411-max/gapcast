// GapCast STAGE (classic script): nine editorial scenes on one naturally scrolling page.
// The visitor owns the scroll: no hijacking, no pinning, no auto-advance. Scenes animate in once when they enter view
// (replayable), and every scene's finished state is the default when motion is off. All numbers come from demo.json.
(function () {
  "use strict";
  const GC = window.GC;
  const { el, art } = GC;
  const pad2 = (n) => String(n).padStart(2, "0");

  const SCENES = ["Boot + logo", "The problem", "3 files in", "The forecast", "Money owed", "What-if", "The claim message", "How it stays honest", "Outro"];

  GC.createStage = function createStage(ctx) {
    const d = ctx.d, F = GC.fmt, gsap = window.gsap;
    const still = !!ctx.params.still;
    const root = document.getElementById("stage");
    const low = d.summary.lowest, lowWeek = d.weeks[low.week - 1];
    const lowIf = d.summary.lowest_if_top3;
    const backWk = d.summary.first_week_above_zero_after_gap;
    const top3 = d.claims.filter((c) => c.top3);
    const listeners = new Set();
    const scenes = [];
    let current = 1;
    const animOK = () => GC.motion.on && !still;

    // ------------------------------------------------------------ helpers
    function section(n, cls) {
      const h = "sc-h-" + n;
      const s = el("section", { cls: "sc sc-" + n + " " + (cls || ""), attrs: { id: "scene-" + n, "aria-labelledby": h }, data: { scene: n } });
      s.append(el("div", { cls: "sc-meta", attrs: { "aria-hidden": "true" } },
        el("span", { cls: "mono-label", text: pad2(n) + " / 09" }), el("span", { cls: "mono-label sc-meta-name", text: SCENES[n - 1] })));
      return { s, h };
    }
    function stat(k, v, extra) {
      return el("li", { cls: "stat " + (extra || "") }, el("span", { cls: "stat-k mono-label", text: k }), el("span", { cls: "stat-v num", text: v }));
    }
    function hiddenTable(caption, cols, rows) {
      return el("table", { cls: "vh" }, el("caption", { text: caption }),
        el("thead", {}, el("tr", {}, cols.map((c) => el("th", { text: c, attrs: { scope: "col" } })))),
        el("tbody", {}, rows.map((r) => el("tr", {}, r.map((c) => el("td", { text: c }))))));
    }
    const weekRows = d.weeks.map((w) => ["Week " + w.n + " · " + w.label, F.inr(w.cash_in), F.inr(w.cash_out), F.inr(w.closing)]);

    // ------------------------------------------------------------ persistent chrome (top bar, progress, readout)
    const progBtns = [];
    const progress = el("nav", { cls: "st-prog", attrs: { "aria-label": "Scenes" } },
      el("ol", {}, SCENES.map((name, i) => {
        const b = el("button", { cls: "st-prog-b", attrs: { type: "button", "aria-label": "Scene " + (i + 1) + ": " + name }, data: { n: i + 1 } },
          el("span", { cls: "st-prog-n num", text: pad2(i + 1) }), el("i", { attrs: { "aria-hidden": "true" } }));
        b.addEventListener("click", () => api.jump(i + 1));
        progBtns.push(b);
        return el("li", {}, b);
      })));
    const fill = el("i", { cls: "st-fill", attrs: { "aria-hidden": "true" } });
    const pauseBtn = el("button", { cls: "icon-btn st-ctl", attrs: { type: "button", "aria-label": "Pause animation (P)", "aria-pressed": "false", title: "Pause animation (P)" } }, art.icon("pause", 18));
    const replayBtn = el("button", { cls: "icon-btn st-ctl", attrs: { type: "button", "aria-label": "Replay this scene (R)", title: "Replay this scene (R)" } }, art.icon("replay", 18));
    const motionBtn = el("button", { cls: "icon-btn st-ctl", attrs: { type: "button", "aria-label": "Reduce motion (M)", "aria-pressed": "false", title: "Reduce motion (M)" } }, art.icon("motion", 18));
    const dashBtn = el("button", { cls: "btn btn-lime st-dash", attrs: { type: "button", id: "to-dashboard" } }, el("span", { text: "Dashboard" }), art.icon("arrow", 16));
    const bar = el("header", { cls: "st-bar" },
      el("a", { cls: "st-brand", attrs: { "aria-label": "GapCast, back to the top" }, data: { jump: "1" } },
        el("span", { cls: "st-word", text: "GAPCAST" }), art.spark(10, "st-spark"), el("span", { cls: "mono-label st-ver", text: "v0.1" })),
      progress, el("div", { cls: "st-ctls" }, pauseBtn, replayBtn, motionBtn, dashBtn), fill);
    bar.querySelector(".st-brand").addEventListener("click", () => api.jump(1));
    bar.querySelector(".st-brand").setAttribute("tabindex", "0");
    bar.querySelector(".st-brand").addEventListener("keydown", (e) => { if (e.key === "Enter") api.jump(1); });
    const readout = el("p", { cls: "st-readout mono-label", attrs: { "aria-hidden": "true" } });
    const persist = el("div", { cls: "st-persist", attrs: { "aria-hidden": "true" } },
      art.cross(16, "st-x tl"), art.cross(16, "st-x tr"), art.cross(16, "st-x bl"), art.cross(16, "st-x br"),
      el("p", { cls: "st-edge mono-label", text: "13-WEEK CASH FORECAST // MONEY SUPPLIERS OWE" }),
      readout, el("p", { cls: "st-fict mono-label" }, art.barcode(46, 12, 3, "st-fict-bar"), el("span", { text: "ALL NAMES & NUMBERS FICTIONAL" })));
    const main = el("main", { cls: "st-main", attrs: { id: "stage-main", "aria-label": "GapCast story (demo, fictional data)" } });
    const skip = el("button", { cls: "skip", text: "Skip to the dashboard", attrs: { type: "button" } });
    skip.addEventListener("click", () => dashBtn.click());
    root.append(skip, bar, persist, main);

    // ============================================================ SCENE 1 · Boot + logo + carton constellation
    const s1 = (() => {
      const { s, h } = section(1, "on-dark");
      const term = el("pre", { cls: "s1-term num", attrs: { "aria-label": "Boot log" } });
      const lines = [["> booting ", "GAPCAST.EXE"], ["> files: ", "3 · engines: 2 · screens: 1"], ["> forecast window: ", "13 weeks"], ["> status: ", "READY"]];
      const lineEls = lines.map(([a, b]) => { const l = el("span", { cls: "s1-tl" }, a, el("b", { text: b })); term.append(l, "\n"); return l; });
      term.append(el("span", { cls: "s1-caret", attrs: { "aria-hidden": "true" } }));
      const word = el("h1", { cls: "s1-word chrome-type", attrs: { id: h } }, "GAPCAST");
      const tag = el("p", { cls: "s1-tag" }, el("span", { text: "SEE THE GAP." }), " ", el("span", { cls: "is-lime", text: "CLAIM THE CASH." }));
      const sticker = el("span", { cls: "chip chip-lime s1-sticker", text: "DEMO · FICTIONAL DATA" });
      const intro = el("p", { cls: "s1-intro" }, "A 13-week cash forecast and the money suppliers owe you, on one screen. ",
        el("span", { cls: "serif it", text: "Four features, four cartons." }), " Pick one to open it.");
      const scroll = el("p", { cls: "s1-scroll mono-label" }, art.icon("down", 14), el("span", { text: "Scroll for the story · or use ← →" }));
      // constellation
      const cst = el("div", { cls: "cst", attrs: { role: "group", "aria-label": "GapCast features: four cartons" } });
      const sceneEl = el("div", { cls: "cst-scene" });
      const orbitHost = el("div", { cls: "orbit", attrs: { "aria-hidden": "true" } });
      sceneEl.append(orbitHost);
      const POSES = [ // design space 980 x 620, centre origin; four depths, heights and angles (a constellation, not a row)
        { x: -300, y: -112, z: 40, rx: -14, ry: 26, rz: -3 },
        { x: 132, y: -150, z: -120, rx: -18, ry: -24, rz: 4 },
        { x: -116, y: 128, z: -30, rx: -10, ry: 30, rz: 2 },
        { x: 306, y: 92, z: 80, rx: -16, ry: -30, rz: -5 },
      ];
      const cartons = art.FEATURES.map((f, i) => {
        const c = art.carton(f);
        const slot = el("div", { cls: "cst-slot", data: { n: f.n } }, c.btn);
        sceneEl.append(slot);
        return Object.assign(c, { f, slot, pose: POSES[i] });
      });
      cst.append(sceneEl);
      const left = el("div", { cls: "s1-left" }, term, tag, intro, scroll);
      s.append(el("div", { cls: "s1-head" }, word, sticker), el("div", { cls: "s1-body" }, left, cst));
      return { s, word, lineEls, tag, intro, sticker, cst, sceneEl, orbitHost, cartons, term };
    })();

    // ============================================================ SCENE 2 · The problem
    const s2 = (() => {
      const { s, h } = section(2, "on-dark");
      const l1 = el("span", { cls: "s2-l1", text: "PROFITABLE ON PAPER." });
      const l2 = el("span", { cls: "s2-l2 serif it", text: "Short on cash." });
      const head = el("h2", { cls: "s2-h", attrs: { id: h } }, l1, l2);
      const now = el("div", { cls: "s2-mark m-now" }, el("i", { cls: "s2-dot" }), el("span", { cls: "s2-ml", text: "YOU PAY SUPPLIERS NOW" }));
      const later = el("div", { cls: "s2-mark m-later" }, el("i", { cls: "s2-dot" }), el("span", { cls: "s2-ml", text: "SHOPS PAY YOU LATER" }));
      const gap = el("div", { cls: "s2-gap" }, el("span", { cls: "s2-gl", text: "THE GAP IN BETWEEN" }));
      const flow = el("figure", { cls: "s2-flow", attrs: { "aria-label": "You pay suppliers now, shops pay you later: the gap in between." } }, el("i", { cls: "s2-axis" }), gap, now, later);
      const beat = el("p", { cls: "s2-beat serif", text: "Plus money suppliers owe you, stuck in PDFs, paper and WhatsApp." });
      const files = el("ul", { cls: "s2-files" }, ["SCHEME_CIRCULAR.PDF", "CREDIT NOTE · PENDING", "PAPER LEDGER"].map((t, i) =>
        el("li", { cls: "s2-file f" + i }, art.icon("doc", 16), el("span", { text: t }))));
      s.append(head, flow, el("div", { cls: "s2-tail" }, beat, files));
      return { s, l1, l2, flow, gap, now, later, beat, files };
    })();

    // ============================================================ SCENE 3 · 3 files in
    const s3 = (() => {
      const { s, h } = section(3, "on-dark");
      const head = el("h2", { cls: "s3-h", attrs: { id: h }, text: "3 FILES IN." });
      const specs = [["purchase_bills.pdf", "PDF", "bills · credit notes · scheme terms"], ["sales_invoices.xlsx", "XLSX", "Tally / Excel export"],
        ["bank_statement.csv", "CSV", "+ opening balance " + F.inr(d.opening_balance)]];
      const files = specs.map(([name, ext, sub]) => el("li", { cls: "s3-file" },
        el("span", { cls: "s3-ext num", text: ext }), el("span", { cls: "s3-name num", text: name }), el("span", { cls: "s3-sub", text: sub }),
        el("span", { cls: "s3-bar", attrs: { "aria-hidden": "true" } }, el("i"))));
      const c = d.meta.counts;
      const read = el("p", { cls: "s3-read num" }, el("b", { text: "READ " }),
        c.purchase_bills + " bills · " + c.credit_notes + " credit notes · " + c.scheme_circulars + " scheme circulars · " + c.sales_invoices + " invoices · " + c.bank_lines + " bank lines");
      const eng = (a, b) => el("div", { cls: "s3-eng" }, el("span", { cls: "s3-eng-a", text: a }), el("span", { cls: "s3-eng-b mono-label", text: b }));
      const engines = el("div", { cls: "s3-engines" }, eng("CASH ENGINE", "13-WEEK FORECAST"), eng("CLAIMS ENGINE", "MONEY OWED"));
      const screen = el("div", { cls: "s3-screen" }, el("span", { cls: "s3-screen-n", text: "1" }), el("span", { cls: "s3-screen-l", text: "SCREEN" }));
      const link = () => el("div", { cls: "s3-link", attrs: { "aria-hidden": "true" } }, el("i"), art.icon("arrow", 18));
      const flow = el("div", { cls: "s3-flow" }, el("ol", { cls: "s3-files" }, files), link(), engines, link(), screen);
      s.append(head, flow, read, el("p", { cls: "s3-foot mono-label", text: "Demo files are fictional." }));
      return { s, head, files, read, engines, screen, flow };
    })();

    // ============================================================ SCENE 4 · The forecast (signature)
    const s4 = (() => {
      const { s, h } = section(4, "on-dark");
      const head = el("header", { cls: "s4-head" },
        el("h2", { cls: "s4-h", attrs: { id: h }, text: "NEXT 13 WEEKS" }),
        el("p", { cls: "s4-sub mono-label", text: d.meta.distributor + " · as of " + F.longDate(d.meta.as_of) }));
      const lead = el("p", { cls: "s4-lead serif" }, "Cash goes ", el("span", { cls: "is-alert", text: F.inrLakh(-low.amount) + " short" }), " in the week of " + F.dayMonthLong(lowWeek.start) + ".");
      const stats = el("ul", { cls: "stats s4-stats" },
        stat("Lowest", F.inr(low.amount), "is-neg"), stat("Weeks below zero", String(d.summary.weeks_below_zero)),
        stat("Back above zero", "WK " + pad2(backWk) + " · " + d.weeks[backWk - 1].label));
      const ch = art.chart({ weeks: d.weeks, theme: "dark", ariaLabel: "13-week cash forecast. Lowest " + F.inr(low.amount) + " in the week of " + lowWeek.label + "." });
      const p = ch.pointXY(low.week - 1);
      const sticker = el("div", { cls: "s4-sticker" }, el("span", { cls: "s4-st-v num", text: F.inr(low.amount) }),
        el("span", { cls: "s4-st-k mono-label", text: "WEEK OF " + lowWeek.label + " · SHORTFALL" }));
      sticker.style.left = (p.x / ch.W * 100) + "%";
      sticker.style.top = (p.y / ch.H * 100) + "%";
      const fig = el("figure", { cls: "s4-chart" }, ch.node, sticker,
        hiddenTable("Weekly cash, next 13 weeks", ["Week", "Cash in", "Cash out", "Closing"], weekRows));
      s.append(head, el("div", { cls: "s4-top" }, lead, stats), fig);
      return { s, head, lead, stats, ch, sticker, fig };
    })();

    // ============================================================ SCENE 5 · Money owed
    const s5 = (() => {
      const { s, h } = section(5, "on-dark");
      const count = el("span", { cls: "s5-count num", text: F.inr(d.totals.owed) });
      const head = el("h2", { cls: "s5-h", attrs: { id: h } }, el("span", { cls: "s5-hl", text: "SUPPLIERS OWE YOU" }), count);
      const rows = d.claims.map((c) => el("tr", { cls: c.top3 ? "is-top" : "" },
        el("td", { cls: "num s5-rank", text: pad2(c.rank) }),
        el("th", { attrs: { scope: "row" }, cls: "s5-sup" }, el("span", { text: c.supplier }), c.top3 ? el("span", { cls: "stamp", text: "CLAIM FIRST" }) : null),
        el("td", { cls: "s5-reason", text: c.reason }),
        el("td", { cls: "num s5-bills", text: c.bills.join(" · ") }),
        el("td", { cls: "num s5-days", text: c.days_pending + " days" }),
        el("td", { cls: "num s5-amt", text: F.inr(c.amount) })));
      const table = el("table", { cls: "s5-table" }, el("caption", { cls: "vh", text: "Open claims, ranked by amount, then oldest first" }),
        el("thead", {}, el("tr", {}, ["#", "Supplier", "Reason", "Bills", "Pending", "Amount"].map((t, i) => el("th", { text: t, attrs: { scope: "col" }, cls: i === 5 ? "is-r" : "" })))),
        el("tbody", {}, rows));
      s.append(head, el("div", { cls: "s5-wrap" }, table),
        el("div", { cls: "s5-notes" }, el("p", { cls: "s5-cap", text: "Ranked by amount, then oldest first. Every claim shows its bills." }),
          el("p", { cls: "mono-label s5-foot", text: "Suppliers and bills are fictional." })));
      return { s, count, rows, head };
    })();

    // ============================================================ SCENE 6 · What-if
    const s6 = (() => {
      const { s, h } = section(6, "on-dark");
      const head = el("h2", { cls: "s6-h", attrs: { id: h } }, "WHAT IF THE ", el("span", { cls: "is-lime", text: "TOP 3" }), " PAY?");
      const base = d.weeks.map((w) => w.closing), ifv = d.weeks.map((w) => w.closing_if_top3);
      const ch = art.chart({ weeks: d.weeks, values: ifv, theme: "dark is-whatif", ariaLabel: "What-if: the top 3 claims paid in week 2. Lowest " + F.inr(lowIf.amount) + "." });
      ch.showGhost(base);
      const call = (k, a, b) => el("li", { cls: "s6-call" }, el("span", { cls: "mono-label", text: k }),
        el("span", { cls: "s6-cv num" }, el("span", { cls: "s6-from", text: a }), art.icon("arrow", 18), el("span", { cls: "s6-to", text: b })));
      const calls = el("ul", { cls: "s6-calls" },
        call("Gap", F.inr(low.amount), F.inr(lowIf.amount)),
        call("Weeks below zero", String(d.summary.weeks_below_zero), String(d.summary.weeks_below_zero_if_top3)),
        el("li", { cls: "s6-call is-plus" }, el("span", { cls: "mono-label", text: "Back from 3 claims" }), el("span", { cls: "s6-cv num s6-to", text: "+" + F.inr(d.totals.top3) })));
      const honest = el("p", { cls: "s6-honest serif" }, "It doesn’t fix everything. ", el("span", { cls: "it", text: "It shows which " + F.inr(d.totals.top3) + " to chase first." }));
      const legend = el("p", { cls: "s6-legend mono-label" }, el("i", { cls: "lg-ghost" }), "Now", el("i", { cls: "lg-line" }), "If the top 3 pay in week 2");
      s.append(head, el("figure", { cls: "s6-chart" }, ch.node, legend,
        hiddenTable("Closing cash now and if the top 3 claims are paid", ["Week", "Now", "If top 3 paid"], d.weeks.map((w) => ["Week " + w.n + " · " + w.label, F.inr(w.closing), F.inr(w.closing_if_top3)]))),
      el("div", { cls: "s6-foot" }, calls, honest));
      return { s, head, ch, base, ifv, calls, honest };
    })();

    // ============================================================ SCENE 7 · The claim message
    const s7 = (() => {
      const { s, h } = section(7, "on-dark");
      const c = d.claims[0];
      const head = el("h2", { cls: "s7-h", attrs: { id: h } }, el("span", { text: "DRAFTED." }), " ", el("span", { cls: "serif it", text: "Not sent." }));
      const msg = el("pre", { cls: "s7-msg", text: c.message });
      const copyLabel = el("span", { text: "Copy" });
      const copyIcon = el("span", { cls: "s7-ci" }, art.icon("copy", 16));
      const copy = el("button", { cls: "btn btn-lime s7-copy", attrs: { type: "button" } }, copyIcon, copyLabel);
      const hint = el("p", { cls: "s7-hint mono-label", attrs: { role: "status" } });
      const win = el("div", { cls: "s7-win" },
        el("div", { cls: "s7-bar" }, el("span", { cls: "s7-dots", attrs: { "aria-hidden": "true" } }, el("i"), el("i"), el("i")),
          el("span", { cls: "num s7-title", text: "DRAFT_01.TXT · " + c.supplier }), el("span", { cls: "mono-label s7-amt", text: F.inr(c.amount) })),
        msg, el("div", { cls: "s7-act" }, copy, hint));
      const sticker = el("p", { cls: "s7-sticker" }, art.spark(14), el("span", { text: "THE OWNER HITS SEND. NOT US." }));
      copy.addEventListener("click", () => GC.copyText(c.message, msg, (ok) => {
        copyLabel.textContent = ok ? "Copied" : "Copy";
        copyIcon.replaceChildren(art.icon(ok ? "check" : "copy", 16));
        hint.textContent = ok ? "Copied. The owner pastes it and decides." : "Press Ctrl+C to copy the selected text.";
      }));
      s.append(head, el("div", { cls: "s7-body" }, win, sticker));
      return { s, msg, copy, copyLabel, copyIcon, sticker, win, text: c.message };
    })();

    // ============================================================ SCENE 8 · How it stays honest
    const s8 = (() => {
      const { s, h } = section(8, "on-dark");
      const heading = el("h2", { cls: "vh", attrs: { id: h }, text: "How it stays honest" });
      const lines = ["CODE DOES THE MATHS.", "AI READS THE PDFs.", "THE OWNER DECIDES."].map((t, i) =>
        el("li", { cls: "s8-line" }, el("span", { cls: "s8-idx num", text: pad2(i + 1) }), el("span", { cls: "s8-t", text: t })));
      const chips = el("ul", { cls: "s8-chips" }, ["READ-ONLY", "NO MONEY MOVES", "NOTHING SENT WITHOUT THE OWNER", "AI TEXT CHECKED AGAINST THE NUMBERS"].map((t) =>
        el("li", { cls: "chip" }, art.spark(9), el("span", { text: t }))));
      s.append(heading, el("ol", { cls: "s8-lines" }, lines), chips);
      return { s, lines, chips };
    })();

    // ============================================================ SCENE 9 · Outro
    const s9 = (() => {
      const { s, h } = section(9, "on-dark");
      const word = el("h2", { cls: "s9-word chrome-type", attrs: { id: h }, text: "GAPCAST" });
      const tag = el("p", { cls: "s9-tag" }, el("span", { text: "SEE THE GAP." }), " ", el("span", { cls: "is-lime", text: "CLAIM THE CASH." }));
      const built = el("p", { cls: "s9-built serif it", text: "Built for India's FMCG distributors." });
      const team = GC.CONFIG.teamLine ? el("p", { cls: "s9-team mono-label", text: GC.CONFIG.teamLine }) : null;
      const open = el("button", { cls: "btn btn-lime", attrs: { type: "button", id: "to-dashboard-2" } }, el("span", { text: "Open the dashboard" }), art.icon("arrow", 16));
      const topB = el("button", { cls: "btn btn-ghost-dark", attrs: { type: "button" } }, art.icon("up", 16), el("span", { text: "Back to the top" }));
      topB.addEventListener("click", () => api.jump(1));
      const tickerText = ["SEE THE GAP", "CLAIM THE CASH", "13-WEEK CASH FORECAST", "MONEY SUPPLIERS OWE YOU", "CODE DOES THE MATHS", "THE OWNER DECIDES", "DEMO · FICTIONAL DATA"];
      const run = () => el("div", { cls: "tk-run" }, tickerText.map((t) => [el("span", { text: t }), art.spark(12, "tk-sp")]));
      const ticker = el("div", { cls: "tk", attrs: { "aria-hidden": "true" } }, el("div", { cls: "tk-track" }, run(), run()));
      s.append(word, el("div", { cls: "s9-row" }, el("div", {}, tag, built, team), el("div", { cls: "s9-cta" }, open, topB)),
        el("p", { cls: "s9-legal mono-label", text: "Prototype on fictional data. Not legal, tax or financial advice." }), ticker);
      return { s, word, tag, built, open };
    })();

    [s1, s2, s3, s4, s5, s6, s7, s8, s9].forEach((x, i) => { main.append(x.s); scenes.push(Object.assign(x, { n: i + 1, tl: null, played: false })); });

    // ------------------------------------------------------------ entrances (one principal motion per scene)
    const E = "expo.out";
    const ENTER = {
      1: (x) => gsap.timeline()
        .from(x.lineEls, { opacity: 0, x: -12, duration: 0.4, stagger: 0.14, ease: E })
        .fromTo(x.word, { "--wdth": 52, opacity: 0, y: 40 }, { "--wdth": 118, opacity: 1, y: 0, duration: 1.5, ease: "expo.out" }, 0.25)
        .from(x.tag.children, { opacity: 0, y: 18, duration: 0.6, stagger: 0.12, ease: E }, 0.9)
        .from(x.sticker, { opacity: 0, scale: 1.4, rotation: -18, duration: 0.5, ease: "back.out(2)" }, 1.1)
        .from(x.intro, { opacity: 0, y: 14, duration: 0.6, ease: E }, 1.2)
        .from(x.cartons.map((c) => c.slot), { opacity: 0, z: -400, duration: 1.2, stagger: 0.12, ease: E }, 0.6),
      2: (x) => gsap.timeline()
        .from([x.l1, x.l2], { opacity: 0, y: 40, duration: 0.8, stagger: 0.15, ease: E })
        .from(x.now, { opacity: 0, x: -20, duration: 0.6, ease: E }, 0.5)
        .from(x.gap, { scaleX: 0, transformOrigin: "0% 50%", duration: 1.1, ease: "expo.inOut" }, 0.7)
        .from(x.later, { opacity: 0, x: 20, duration: 0.6, ease: E }, 1.3)
        .from(x.beat, { opacity: 0, y: 16, duration: 0.7, ease: E }, 1.6)
        .from(x.files.children, { opacity: 0, y: 14, rotation: (i) => [-6, 4, -3][i], duration: 0.5, stagger: 0.1, ease: "back.out(1.6)" }, 1.8),
      3: (x) => gsap.timeline()
        .from(x.head, { opacity: 0, y: 30, duration: 0.7, ease: E })
        .from(x.files, { opacity: 0, x: -30, duration: 0.6, stagger: 0.14, ease: E }, 0.2)
        .from(x.files.map((f) => f.querySelector(".s3-bar i")), { scaleX: 0, transformOrigin: "0 50%", duration: 0.9, stagger: 0.14, ease: "steps(8)" }, 0.5)
        .from(x.engines.children, { opacity: 0, scale: 0.94, duration: 0.6, stagger: 0.12, ease: E }, 1.2)
        .from(x.screen, { opacity: 0, scale: 0.9, duration: 0.6, ease: E }, 1.6)
        .from(x.read, { opacity: 0, duration: 0.6 }, 1.8),
      4: (x) => {
        const tl = gsap.timeline()
          .from(x.head.children, { opacity: 0, y: 24, duration: 0.7, stagger: 0.1, ease: E })
          .from(x.lead, { opacity: 0, y: 20, duration: 0.8, ease: E }, 0.2)
          .from(x.stats.children, { opacity: 0, y: 12, duration: 0.5, stagger: 0.08, ease: E }, 0.4)
          .from(x.ch.node.querySelectorAll(".ch-grid"), { opacity: 0, duration: 0.6 }, 0.4)
          .fromTo(x.ch.line, { drawSVG: "0%" }, { drawSVG: "100%", duration: 1.8, ease: "power2.inOut" }, 0.6)
          .from(x.ch.dots, { scale: 0, transformOrigin: "50% 50%", duration: 0.35, stagger: 0.12, ease: "back.out(3)" }, 0.6)
          .from(x.ch.area, { opacity: 0, duration: 0.6 }, 1.3)
          .from(x.sticker, { opacity: 0, scale: 1.5, rotation: 8, duration: 0.45, ease: "back.out(2.4)" }, 1.6);
        return tl;
      },
      5: (x) => {
        const st = { v: 0 };
        return gsap.timeline()
          .from(x.head.firstChild, { opacity: 0, y: 30, duration: 0.7, ease: E })
          .to(st, { v: d.totals.owed, duration: 1.4, ease: "power2.out", onUpdate: () => { x.count.textContent = F.inr(Math.round(st.v)); },
            onComplete: () => { x.count.textContent = F.inr(d.totals.owed); } }, 0.2)
          .from(x.rows, { opacity: 0, y: 14, duration: 0.5, stagger: 0.08, ease: E }, 0.5)
          .from(x.s.querySelectorAll(".stamp"), { opacity: 0, scale: 1.6, rotation: -10, duration: 0.4, stagger: 0.1, ease: "back.out(2.4)" }, 1.2);
      },
      6: (x) => {
        const tl = gsap.timeline()
          .from(x.head, { opacity: 0, y: 30, duration: 0.7, ease: E })
          .add(() => { x.ch.setValues(x.base, 0); }, 0)
          .add(() => { x.ch.setValues(x.ifv, 1.6); }, 0.9)
          .from(x.calls.children, { opacity: 0, y: 14, duration: 0.5, stagger: 0.12, ease: E }, 1.6)
          .from(x.honest, { opacity: 0, y: 14, duration: 0.7, ease: E }, 2.1);
        return tl;
      },
      7: (x) => {
        const st = { n: 0 };
        const len = x.text.length;
        return gsap.timeline()
          .from(x.s.querySelector(".s7-h").children, { opacity: 0, y: 30, duration: 0.7, stagger: 0.15, ease: E })
          .from(x.win, { opacity: 0, y: 30, duration: 0.7, ease: E }, 0.2)
          .to(st, { n: len, duration: len / GC.CONFIG.typeCharsPerSec, ease: "none", onUpdate: () => { x.msg.textContent = x.text.slice(0, Math.round(st.n)); },
            onComplete: () => { x.msg.textContent = x.text; } }, 0.6)
          .from(x.copy, { scale: 0.92, duration: 0.25, ease: "back.out(3)" })
          .from(x.sticker, { opacity: 0, scale: 1.3, rotation: -12, duration: 0.45, ease: "back.out(2)" }, "<0.1");
      },
      8: (x) => gsap.timeline()
        .fromTo(x.lines.map((l) => l.querySelector(".s8-t")), { "--wdth": 50, opacity: 0, x: -30 }, { "--wdth": 112, opacity: 1, x: 0, duration: 1.1, stagger: 0.32, ease: E })
        .from(x.lines.map((l) => l.querySelector(".s8-idx")), { opacity: 0, duration: 0.4, stagger: 0.32 }, 0.1)
        .from(x.chips.children, { opacity: 0, y: 10, duration: 0.45, stagger: 0.08, ease: E }, 1.1),
      9: (x) => gsap.timeline()
        .fromTo(x.word, { "--wdth": 52, opacity: 0 }, { "--wdth": 118, opacity: 1, duration: 1.4, ease: E })
        .from([x.tag, x.built], { opacity: 0, y: 16, duration: 0.6, stagger: 0.12, ease: E }, 0.5),
    };
    function prime(sc) {
      if (!animOK()) return;
      sc.tl = ENTER[sc.n](sc);
      sc.tl.pause(0);
    }
    function finish(sc) { if (sc.tl) { sc.tl.progress(1).kill(); sc.tl = null; } if (sc.n === 6) sc.ch.setValues(sc.ifv, 0); }
    function play(sc) {
      if (sc.played) return;
      sc.played = true;
      if (sc.tl) sc.tl.play();
    }
    function replay(sc) {
      if (!animOK()) return;
      if (sc.tl) sc.tl.kill();
      if (sc.n === 6) sc.ch.setValues(sc.base, 0);
      gsap.set(sc.s.querySelectorAll("*"), { clearProps: "opacity,transform,visibility,scale,x,y,rotation" });
      if (sc.n === 1) layoutCartons();
      sc.tl = ENTER[sc.n](sc);
      sc.played = true;
      sc.tl.restart();
    }

    // ------------------------------------------------------------ constellation: layout, float, hover, open
    let cstScale = 1, orbit = null, openC = null;
    const floats = [];
    function layoutCartons() {
      const w = s1.cst.clientWidth;
      cstScale = GC.clamp(w / 1000, 0.42, 1.05);
      s1.sceneEl.style.transform = "scale(" + cstScale.toFixed(3) + ")";
      s1.cartons.forEach((c) => {
        if (openC) return;
        gsap.set(c.slot, { x: c.pose.x, y: c.pose.y, z: c.pose.z, rotationX: c.pose.rx, rotationY: c.pose.ry, rotationZ: c.pose.rz });
      });
      if (orbit) orbit.size(1100); // ring half-width 550 design px: wider than the constellation, so it encircles all four
    }
    function startFloats() {
      floats.forEach((t) => t.kill());
      floats.length = 0;
      if (!animOK()) return;
      s1.cartons.forEach((c, i) => {
        floats.push(gsap.to(c.float, { y: i % 2 ? 12 : -12, rotationY: i % 2 ? -5 : 5, rotationX: i % 2 ? 3 : -3, duration: 4.2 + i * 0.55, ease: "sine.inOut", yoyo: true, repeat: -1 }));
      });
    }
    orbit = GC.createOrbit(s1.orbitHost, { faceZone: 0.8 });
    layoutCartons();
    startFloats();
    window.addEventListener("resize", () => layoutCartons(), { passive: true });
    s1.cartons.forEach((c, i) => {
      c.btn.addEventListener("pointerenter", () => { if (openC) return; if (floats[i]) floats[i].timeScale(0.3); orbit.slow(true); });
      c.btn.addEventListener("pointerleave", () => { if (floats[i]) floats[i].timeScale(1); orbit.slow(false); });
      c.btn.addEventListener("focus", () => { if (!openC) orbit.slow(true); });
      c.btn.addEventListener("blur", () => orbit.slow(false));
      c.btn.addEventListener("click", () => { if (openC === c) closePanel(); else openPanel(c); });
    });

    // ------------------------------------------------------------ the large feature panel
    const panel = GC.featurePanel({ d });
    root.append(panel.veil, panel.node);
    panel.onClose(() => closePanel());
    function openPanel(c) {
      if (openC) return;
      openC = c;
      document.documentElement.classList.add("panel-open");
      s1.cst.classList.add("is-focus");
      const r = c.slot.getBoundingClientRect();
      const tx = window.innerWidth / 2, ty = Math.max(90, window.innerHeight * 0.2);
      const dx = (tx - (r.left + r.width / 2)) / cstScale, dy = (ty - (r.top + r.height / 2)) / cstScale;
      const dur = animOK() ? 0.9 : 0;
      gsap.to(c.slot, { x: c.pose.x + dx, y: c.pose.y + dy, z: 60, rotationX: -12, rotationY: -20, rotationZ: 0, scale: 0.92 / cstScale > 1.3 ? 1.3 : Math.max(0.9, 0.92 / cstScale), duration: dur, ease: "expo.inOut" });
      s1.cartons.forEach((o) => { if (o !== c) gsap.to(o.slot, { opacity: 0, scale: 0.86, duration: dur * 0.7, ease: "power2.out" }); });
      orbit.dimTo(0.22);
      c.btn.setAttribute("aria-expanded", "true");
      panel.open(c.f, animOK(), c.btn);
    }
    function closePanel() {
      if (!openC) return;
      const c = openC;
      openC = null;
      const dur = animOK() ? 0.8 : 0;
      panel.close(animOK());
      gsap.to(c.slot, { x: c.pose.x, y: c.pose.y, z: c.pose.z, rotationX: c.pose.rx, rotationY: c.pose.ry, rotationZ: c.pose.rz, scale: 1, duration: dur, ease: "expo.inOut" });
      s1.cartons.forEach((o) => { if (o !== c) gsap.to(o.slot, { opacity: 1, scale: 1, duration: dur, delay: dur * 0.3, ease: "power2.out" }); });
      orbit.dimTo(1);
      c.btn.setAttribute("aria-expanded", "false");
      document.documentElement.classList.remove("panel-open");
      s1.cst.classList.remove("is-focus");
      c.btn.focus({ preventScroll: true });
    }

    // ------------------------------------------------------------ scroll: current scene, progress, entrances
    const enterIO = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const sc = scenes[Number(e.target.dataset.scene) - 1];
      play(sc);
    }), { threshold: 0.18 });
    const currentIO = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) setCurrent(Number(e.target.dataset.scene));
    }), { rootMargin: "-45% 0px -54% 0px" });
    scenes.forEach((sc) => { prime(sc); enterIO.observe(sc.s); currentIO.observe(sc.s); });
    function setCurrent(n) {
      current = n;
      progBtns.forEach((b, i) => { if (i + 1 === n) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
      const wk = n === 4 || n === 6 ? " · WK " + pad2(low.week) : "";
      readout.textContent = "AS OF " + F.dotDate(d.meta.as_of) + wk + " · " + d.meta.distributor.toUpperCase() + " · " + pad2(n) + "/09";
      listeners.forEach((fn) => fn());
    }
    let ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        fill.style.transform = "scaleX(" + (max > 0 ? GC.clamp(window.scrollY / max, 0, 1) : 0).toFixed(4) + ")";
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });

    // ------------------------------------------------------------ controls
    let paused = false;
    function setPaused(p) {
      paused = p;
      document.documentElement.dataset.paused = p ? "1" : "0";
      if (p) gsap.globalTimeline.pause(); else gsap.globalTimeline.resume();
      pauseBtn.setAttribute("aria-pressed", String(p));
      pauseBtn.setAttribute("aria-label", p ? "Resume animation (P)" : "Pause animation (P)");
      pauseBtn.title = p ? "Resume animation (P)" : "Pause animation (P)";
      pauseBtn.replaceChildren(art.icon(p ? "play" : "pause", 18));
      orbit.sync();
    }
    pauseBtn.addEventListener("click", () => setPaused(!paused));
    replayBtn.addEventListener("click", () => api.replay());
    motionBtn.addEventListener("click", () => GC.motion.toggle());
    function syncMotion(on) {
      motionBtn.setAttribute("aria-pressed", String(!on));
      if (!on) { scenes.forEach(finish); floats.forEach((t) => t.kill()); floats.length = 0; layoutCartons(); }
      else startFloats();
      orbit.sync();
    }
    GC.motion.onChange(syncMotion);
    syncMotion(GC.motion.on && !still);
    if (still) scenes.forEach(finish);

    const api = {
      root,
      get current() { return current; },
      get panelOpen() { return !!openC; },
      onChange(fn) { listeners.add(fn); },
      jump(n) {
        const sc = scenes[GC.clamp(n, 1, 9) - 1];
        sc.s.scrollIntoView({ behavior: animOK() ? "smooth" : "auto", block: "start" });
      },
      next() { api.jump(current + 1); },
      prev() { api.jump(current - 1); },
      replay() { replay(scenes[current - 1]); },
      togglePause() { setPaused(!paused); },
      closePanel() { if (openC) { closePanel(); return true; } return false; },
      show() { root.hidden = false; layoutCartons(); },
      hide() { root.hidden = true; },
      start(n) {
        setCurrent(n || 1);
        if (n && n > 1) requestAnimationFrame(() => scenes[n - 1].s.scrollIntoView({ behavior: "auto", block: "start" }));
        onScroll();
      },
    };
    return api;
  };

  // ================================================================ copy helper (Stage + Dashboard)
  GC.copyText = function copyText(text, selectNode, done) {
    const fallback = () => {
      const r = document.createRange();
      r.selectNodeContents(selectNode);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      done(false);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(() => done(true), fallback);
    else fallback();
  };

  // ================================================================ feature panel (rises from the bottom)
  GC.featurePanel = function featurePanel(ctx) {
    const d = ctx.d, F = GC.fmt, gsap = window.gsap;
    const low = d.summary.lowest, lowIf = d.summary.lowest_if_top3, lowWeek = d.weeks[low.week - 1];
    const closeFns = new Set();
    const veil = el("div", { cls: "fp-veil", attrs: { "aria-hidden": "true" } });
    const title = el("h2", { cls: "fp-title", attrs: { id: "fp-title" } });
    const no = el("span", { cls: "fp-no num" });
    const closeBtn = el("button", { cls: "icon-btn fp-close", attrs: { type: "button", "aria-label": "Close (Esc)", title: "Close (Esc)" } }, GC.art.icon("close", 20));
    const body = el("div", { cls: "fp-body" });
    const node = el("div", { cls: "fp on-dark", attrs: { role: "dialog", "aria-modal": "true", "aria-labelledby": "fp-title", hidden: true } },
      el("div", { cls: "fp-grip", attrs: { "aria-hidden": "true" } }),
      el("header", { cls: "fp-head" }, el("div", { cls: "fp-tt" }, no, title), closeBtn), body);
    let returnTo = null, isOpen = false;
    closeBtn.addEventListener("click", () => closeFns.forEach((f) => f()));
    veil.addEventListener("click", () => closeFns.forEach((f) => f()));
    node.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.stopPropagation(); closeFns.forEach((f) => f()); return; }
      if (e.key !== "Tab") return;
      const f = Array.from(node.querySelectorAll("button, [href], [tabindex]:not([tabindex='-1'])")).filter((n) => !n.closest("[hidden]"));
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });

    const kv = (k, v, cls) => el("div", { cls: "fp-kv " + (cls || "") }, el("dt", { cls: "mono-label", text: k }), el("dd", { cls: "num", text: v }));
    function acc(label, content) {
      const id = "acc-" + Math.random().toString(36).slice(2, 8);
      const b = el("button", { cls: "acc-h", attrs: { type: "button", "aria-expanded": "false", "aria-controls": id } }, el("span", { text: label }), GC.art.icon("chevron", 18, "acc-ico"));
      const panel = el("div", { cls: "acc-b", attrs: { id, hidden: true } }, el("div", { cls: "acc-in" }, content));
      b.addEventListener("click", () => {
        const open = b.getAttribute("aria-expanded") !== "true";
        b.setAttribute("aria-expanded", String(open));
        if (open) {
          panel.hidden = false;
          if (GC.motion.on) gsap.fromTo(panel, { height: 0, opacity: 0 }, { height: "auto", opacity: 1, duration: 0.45, ease: "expo.out" });
        } else if (GC.motion.on) {
          gsap.to(panel, { height: 0, opacity: 0, duration: 0.3, ease: "power2.in", onComplete: () => { panel.hidden = true; panel.style.height = ""; } });
        } else panel.hidden = true;
      });
      return el("div", { cls: "acc" }, b, panel);
    }
    const table = (cols, rows, cls) => el("table", { cls: "fp-table " + (cls || "") },
      el("thead", {}, el("tr", {}, cols.map((c, i) => el("th", { text: c, attrs: { scope: "col" }, cls: i ? "is-r" : "" })))),
      el("tbody", {}, rows.map((r) => el("tr", {}, r.map((c, i) => el(i ? "td" : "th", { text: c, cls: i ? "num is-r" : "", attrs: i ? {} : { scope: "row" } }))))));
    function bars(vals) {
      const max = Math.max(...vals.map(Math.abs));
      return el("div", { cls: "fp-bars", attrs: { role: "img", "aria-label": "Closing cash for each of the 13 weeks" } }, vals.map((v, i) =>
        el("div", { cls: "fp-bar" + (v < 0 ? " is-neg" : "") },
          el("i", { cls: "fp-bar-f", attrs: { "aria-hidden": "true" } }),
          el("span", { cls: "fp-bar-l num", text: d.weeks[i].label.slice(0, 2) }))));
    }
    function sizeBars(host, vals) {
      const max = Math.max(...vals.map(Math.abs));
      host.querySelectorAll(".fp-bar-f").forEach((f, i) => { f.style.height = (Math.abs(vals[i]) / max * 50).toFixed(1) + "%"; });
    }

    const CONTENT = {
      forecast: () => {
        const vals = d.weeks.map((w) => w.closing);
        const b = bars(vals);
        sizeBars(b, vals);
        return [
          el("p", { cls: "fp-intro serif", text: "Thirteen weeks of cash, week by week, from the three files a distributor already has. It finds the week the money runs short before it happens." }),
          el("div", { cls: "fp-grid" },
            el("div", {}, el("h3", { cls: "fp-h3", text: "What it does" }), el("ul", { cls: "fp-list" },
              el("li", { text: "Reads purchase bills, sales invoices and the bank statement." }),
              el("li", { text: "Builds each week: closing = previous closing + cash in − cash out." }),
              el("li", { text: "Flags the lowest week, how many weeks go below zero and when cash comes back." }))),
            el("div", { cls: "fp-vis" }, el("h3", { cls: "fp-h3", text: "This demo" }), b,
              el("dl", { cls: "fp-kvs" }, kv("Lowest", F.inr(low.amount) + " · " + lowWeek.label, "is-neg"), kv("Weeks below zero", String(d.summary.weeks_below_zero)),
                kv("Back above zero", "Week " + d.summary.first_week_above_zero_after_gap)))),
          acc("How each number is built", el("div", {}, el("p", { text: "Opening balance on " + F.longDate(d.meta.as_of) + ": " + F.inr(d.opening_balance) + ". Every closing is the previous closing plus cash in, minus cash out. Code does the maths; no AI touches a number." }),
            el("ul", { cls: "fp-list" }, d.assumptions.map((a) => el("li", { text: a }))))),
          acc("Week by week", table(["Week", "Cash in", "Cash out", "Closing"], d.weeks.map((w) => [w.label, F.inr(w.cash_in), F.inr(w.cash_out), F.inr(w.closing)]))),
          acc("Big payments in the window", el("ul", { cls: "fp-list" }, d.big_payments.map((p) => el("li", { text: "Week " + p.week + " · " + p.payee + " · " + p.note + " · " + F.inr(p.amount) })))),
        ];
      },
      owed: () => [
        el("p", { cls: "fp-intro serif", text: "Credits and rebates suppliers promised but have not paid, found by matching what was expected against what was received." }),
        el("div", { cls: "fp-grid" },
          el("div", {}, el("h3", { cls: "fp-h3", text: "What it does" }), el("ul", { cls: "fp-list" },
            el("li", { text: "Works out expected − received for every item; only open, non-zero amounts become claims." }),
            el("li", { text: "Ranks claims by amount, then oldest first." }),
            el("li", { text: "Shows the bills behind every claim. Credits already received never appear." }))),
          el("div", { cls: "fp-vis" }, el("h3", { cls: "fp-h3", text: "This demo" }),
            el("p", { cls: "fp-big num", text: F.inr(d.totals.owed) }), el("p", { cls: "mono-label fp-sub", text: d.claims.length + " open claims · top 3 " + F.inr(d.totals.top3) }))),
        acc("Open claims", table(["Supplier", "Days", "Amount"], d.claims.map((c) => [c.rank + ". " + c.supplier, String(c.days_pending), F.inr(c.amount)]))),
        acc("Why each one is owed", el("ul", { cls: "fp-list" }, d.claims.map((c) => el("li", { text: c.supplier + " · " + c.reason + " · bills " + c.bills.join(", ") })))),
      ],
      whatif: () => [
        el("p", { cls: "fp-intro serif", text: "One question: what happens to the forecast if the three biggest claims are paid? The engine computes both lines; the screen only switches between them." }),
        el("div", { cls: "fp-grid" },
          el("div", {}, el("h3", { cls: "fp-h3", text: "What it does" }), el("ul", { cls: "fp-list" },
            el("li", { text: "Assumes the top 3 claims (" + F.inr(d.totals.top3) + ") arrive in week 2." }),
            el("li", { text: "Recomputes every closing from week 2 onward. Week 1 is unchanged." }),
            el("li", { text: "Shows the honest result: the gap shrinks, it does not disappear." }))),
          el("div", { cls: "fp-vis" }, el("h3", { cls: "fp-h3", text: "This demo" }), el("dl", { cls: "fp-kvs" },
            kv("Gap", F.inr(low.amount) + " → " + F.inr(lowIf.amount)),
            kv("Weeks below zero", d.summary.weeks_below_zero + " → " + d.summary.weeks_below_zero_if_top3),
            kv("Back above zero", "Week " + d.summary.first_week_above_zero_after_gap + " → week " + d.summary.first_week_above_zero_after_gap_if_top3),
            kv("Gap reduction", d.summary.gap_reduction_pct + "%")))),
        acc("Assumptions", el("ul", { cls: "fp-list" }, d.assumptions.map((a) => el("li", { text: a })))),
        acc("Now vs if the top 3 pay", table(["Week", "Now", "If top 3 paid"], d.weeks.map((w) => [w.label, F.inr(w.closing), F.inr(w.closing_if_top3)]))),
      ],
      messages: () => {
        const c = d.claims[0];
        const pre = el("pre", { cls: "fp-msg", text: c.message });
        return [
          el("p", { cls: "fp-intro serif", text: "A polite claim message for every open claim, built from that claim’s own amount and bill numbers. GapCast drafts; the owner copies it and decides whether to send." }),
          el("div", { cls: "fp-grid" },
            el("div", {}, el("h3", { cls: "fp-h3", text: "Rules it keeps" }), el("ul", { cls: "fp-list" },
              el("li", { text: "Every message contains its claim’s exact amount and every bill number." }),
              el("li", { text: "Nothing is sent. No money moves. The owner hits send." }),
              el("li", { text: "One template per reason type: rebate, damage, price drop, short supply, expiry." }))),
            el("div", { cls: "fp-vis" }, el("h3", { cls: "fp-h3", text: "Draft 01 · " + c.supplier }), pre)),
          acc("All " + d.claims.length + " drafts", el("div", { cls: "fp-drafts" }, d.claims.map((x) => el("div", { cls: "fp-draft" },
            el("p", { cls: "mono-label", text: pad2(x.rank) + " · " + x.supplier + " · " + F.inr(x.amount) }), el("pre", { cls: "fp-msg", text: x.message }))))),
        ];
      },
    };

    return {
      veil, node,
      onClose(fn) { closeFns.add(fn); },
      open(f, anim, from) {
        returnTo = from;
        isOpen = true;
        no.textContent = pad2(f.n);
        title.textContent = f.title;
        body.replaceChildren(...CONTENT[f.id]());
        body.scrollTop = 0;
        node.hidden = false;
        veil.classList.add("is-on");
        if (anim) gsap.fromTo(node, { yPercent: 104 }, { yPercent: 0, duration: 0.75, ease: "expo.out" });
        else gsap.set(node, { yPercent: 0 });
        if (anim) gsap.from(body.children, { opacity: 0, y: 20, duration: 0.6, stagger: 0.06, ease: "expo.out", delay: 0.25 });
        title.setAttribute("tabindex", "-1");
        title.focus({ preventScroll: true });
      },
      close(anim) {
        if (!isOpen) return;
        isOpen = false;
        veil.classList.remove("is-on");
        const done = () => { node.hidden = true; };
        if (anim) gsap.to(node, { yPercent: 104, duration: 0.5, ease: "power3.in", onComplete: done }); else done();
      },
      get isOpen() { return isOpen; },
    };
  };
})();
