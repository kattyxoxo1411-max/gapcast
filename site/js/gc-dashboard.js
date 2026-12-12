// GapCast DASHBOARD (classic script): a calm, editorial financial workspace on pearl.
// Forecast first (one line, real weekly closings), a compact metric strip, then claims and recovery with a ledger and a
// right-side detail drawer. JS does no money maths: both forecast lines come precomputed from demo.json.
(function () {
  "use strict";
  const GC = window.GC;
  const { el, art } = GC;
  const pad2 = (n) => String(n).padStart(2, "0");

  GC.createDashboard = function createDashboard(ctx) {
    const d = ctx.d, F = GC.fmt, gsap = window.gsap;
    const host = document.getElementById("dashboard");
    const low = d.summary.lowest, lowIf = d.summary.lowest_if_top3, lowWeek = d.weeks[low.week - 1];
    const big = new Map(d.big_payments.map((p) => [p.week, p]));
    let loaded = false, mode = "now", sel = low.week - 1, drawerFor = null, built = false;
    const anim = () => GC.motion.on && !ctx.params.still;

    // ------------------------------------------------------------ top bar
    const loadBtn = el("button", { cls: "btn btn-violet d-load", attrs: { type: "button" } }, art.icon("doc", 16), el("span", { text: "Load demo files" }));
    const setBtn = el("button", { cls: "icon-btn d-set", attrs: { type: "button", "aria-label": "Settings", "aria-haspopup": "true", "aria-expanded": "false", title: "Settings" } }, art.icon("gear", 20));
    const motionItem = el("button", { cls: "d-menu-i", attrs: { type: "button", role: "menuitemcheckbox", "aria-checked": "true" } }, art.icon("motion", 16), el("span", { text: "Motion" }), el("span", { cls: "d-menu-v mono-label" }));
    const stageItem = el("button", { cls: "d-menu-i", attrs: { type: "button", role: "menuitem", id: "to-stage" } }, art.icon("back", 16), el("span", { text: "Back to the story" }));
    const menu = el("div", { cls: "d-menu", attrs: { role: "menu", "aria-label": "Settings", hidden: true } },
      el("p", { cls: "d-menu-h mono-label", text: "Demo workspace · no account" }), motionItem, stageItem);
    const toStageBtn = el("button", { cls: "btn btn-ghost-light d-tostage", attrs: { type: "button", id: "to-stage-2" } }, art.icon("back", 16), el("span", { text: "Story" }));
    const top = el("header", { cls: "d-top" },
      el("div", { cls: "d-brand" }, el("span", { cls: "d-word", text: "GAPCAST" }), art.spark(10, "d-spark")),
      el("p", { cls: "d-who" }, el("span", { cls: "d-who-n", text: d.meta.distributor }), el("span", { cls: "mono-label d-who-d", text: "As of " + F.longDate(d.meta.as_of) })),
      el("span", { cls: "chip chip-ink d-demo", text: "DEMO · FICTIONAL DISTRIBUTOR · NOT REAL DATA" }),
      el("div", { cls: "d-top-r" }, loadBtn, toStageBtn, el("div", { cls: "d-set-w" }, setBtn, menu)));
    setBtn.addEventListener("click", () => toggleMenu());
    function toggleMenu(force) {
      const open = force !== undefined ? force : menu.hidden;
      menu.hidden = !open;
      setBtn.setAttribute("aria-expanded", String(open));
      if (open) motionItem.focus();
    }
    menu.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); toggleMenu(false); setBtn.focus(); } });
    document.addEventListener("click", (e) => { if (!menu.hidden && !(e.target instanceof Element && e.target.closest(".d-set-w"))) toggleMenu(false); });
    motionItem.addEventListener("click", () => GC.motion.toggle());
    const syncMotion = (on) => { motionItem.setAttribute("aria-checked", String(on)); motionItem.querySelector(".d-menu-v").textContent = on ? "On" : "Off"; };
    GC.motion.onChange(syncMotion);
    syncMotion(GC.motion.on);

    // ------------------------------------------------------------ rail
    const railItems = [["d-forecast", "Forecast", "chart"], ["d-claims", "Claims", "list"], ["d-honest", "Rules", "check"]].map(([id, label, ic]) => {
      const b = el("button", { cls: "d-rail-b", attrs: { type: "button", "aria-label": label }, data: { target: id } }, art.icon(ic, 20), el("span", { text: label }));
      b.addEventListener("click", () => { const t = document.getElementById(id); if (t) t.scrollIntoView({ behavior: anim() ? "smooth" : "auto", block: "start" }); });
      return b;
    });
    const rail = el("nav", { cls: "d-rail", attrs: { "aria-label": "Workspace sections" } }, railItems);

    // ------------------------------------------------------------ empty state + loader (no upload: there is no file input)
    const emptyLoad = el("button", { cls: "btn btn-violet", attrs: { type: "button" } }, art.icon("doc", 16), el("span", { text: "Load demo files" }));
    const specs = [["purchase_bills.pdf", "bills · credit notes · scheme terms"], ["sales_invoices.xlsx", "Tally / Excel export"], ["bank_statement.csv", "+ opening balance " + F.inr(d.opening_balance)]];
    const fileRow = ([n, s]) => el("li", { cls: "d-file" }, art.icon("doc", 18), el("span", { cls: "num d-file-n", text: n }), el("span", { cls: "d-file-s", text: s }), el("span", { cls: "d-file-bar", attrs: { "aria-hidden": "true" } }, el("i")));
    const empty = el("div", { cls: "d-empty" },
      el("h1", { cls: "d-empty-t serif", text: "No files loaded yet." }),
      el("p", { cls: "d-empty-s", text: "Load the three fictional demo files to build the 13-week forecast and the claims list. Nothing is uploaded." }),
      emptyLoad, el("ul", { cls: "d-files is-ghost", attrs: { "aria-hidden": "true" } }, specs.map(fileRow)));
    const loaderFiles = specs.map(fileRow);
    const loader = el("div", { cls: "d-loader", attrs: { hidden: true, role: "status", "aria-live": "polite" } },
      el("p", { cls: "mono-label d-loader-h", text: "Reading 3 demo files" }), el("ul", { cls: "d-files" }, loaderFiles),
      el("div", { cls: "d-engines" }, el("span", { cls: "chip chip-violet", text: "CASH ENGINE · 13-WEEK FORECAST" }), el("span", { cls: "chip chip-ink", text: "CLAIMS ENGINE · MONEY OWED" })));

    // ------------------------------------------------------------ forecast section
    const metric = (k, v, sub, cls) => el("li", { cls: "d-m " + (cls || "") }, el("span", { cls: "d-m-k mono-label", text: k }), el("span", { cls: "d-m-v num", text: v }), sub ? el("span", { cls: "d-m-s", text: sub }) : null);
    const mLow = metric("Lowest closing", F.inr(low.amount), "Shortfall · week of " + lowWeek.label, "is-short");
    const mWeeks = metric("Weeks below zero", String(d.summary.weeks_below_zero), "Back above zero week " + d.summary.first_week_above_zero_after_gap);
    const metrics = el("ul", { cls: "d-metrics", attrs: { "aria-label": "Key figures" } },
      metric("Cash today", F.inr(d.opening_balance), "Bank balance · " + F.longDate(d.meta.as_of)),
      mLow, mWeeks,
      metric("Owed to you", F.inr(d.totals.owed), d.claims.length + " open claims"),
      metric("Top 3 claims", F.inr(d.totals.top3), "Claim these first"));
    const lead = el("h1", { cls: "d-lead serif" }, "Cash goes ", el("span", { cls: "d-lead-em", text: F.inrLakh(-low.amount) + " short" }), " in the week of " + F.dayMonthLong(lowWeek.start) + ".");
    const segNow = el("button", { cls: "d-seg-b", attrs: { type: "button", role: "radio", "aria-checked": "true" }, text: "Now" });
    const segIf = el("button", { cls: "d-seg-b", attrs: { type: "button", role: "radio", "aria-checked": "false" }, text: "If top 3 paid" });
    const seg = el("div", { cls: "d-seg", attrs: { role: "radiogroup", "aria-label": "Forecast line" } }, segNow, segIf);
    const ch = art.chart({ weeks: d.weeks, theme: "light", height: 440, ariaLabel: "13-week cash forecast. Select a week for details." });
    const tip = el("div", { cls: "d-tip", attrs: { "aria-hidden": "true" } }, el("span", { cls: "mono-label d-tip-k" }), el("span", { cls: "num d-tip-v" }));
    const fig = el("figure", { cls: "d-chart" }, ch.node, tip);
    const status = el("p", { cls: "vh", attrs: { role: "status", "aria-live": "polite" } });
    const fcTable = el("table", { cls: "vh" }, el("caption", { text: "Weekly cash, next 13 weeks" }),
      el("thead", {}, el("tr", {}, ["Week", "Starts", "Cash in", "Cash out", "Closing", "Closing if top 3 paid"].map((t) => el("th", { text: t, attrs: { scope: "col" } })))),
      el("tbody", {}, d.weeks.map((w) => el("tr", {}, el("th", { text: "Week " + w.n, attrs: { scope: "row" } }), el("td", { text: F.longDate(w.start) }),
        el("td", { text: F.inr(w.cash_in) }), el("td", { text: F.inr(w.cash_out) }), el("td", { text: F.inr(w.closing) }), el("td", { text: F.inr(w.closing_if_top3) })))));
    // weekly detail
    const wk = {
      title: el("h3", { cls: "d-wk-t" }), dates: el("p", { cls: "mono-label d-wk-d" }),
      inV: el("dd", { cls: "num" }), outV: el("dd", { cls: "num" }), closeV: el("dd", { cls: "num d-wk-close" }), ifV: el("dd", { cls: "num" }),
      note: el("p", { cls: "d-wk-note" }), flag: el("span", { cls: "d-flag" }),
    };
    const prevW = el("button", { cls: "icon-btn d-wk-nav", attrs: { type: "button", "aria-label": "Previous week" } }, art.icon("back", 18));
    const nextW = el("button", { cls: "icon-btn d-wk-nav", attrs: { type: "button", "aria-label": "Next week" } }, art.icon("arrow", 18));
    const weekBox = el("aside", { cls: "d-wk", attrs: { "aria-label": "Selected week" } },
      el("div", { cls: "d-wk-h" }, el("div", {}, wk.title, wk.dates), el("div", { cls: "d-wk-navs" }, prevW, nextW)),
      el("dl", { cls: "d-wk-dl" },
        el("div", {}, el("dt", { cls: "mono-label", text: "Expected in" }), wk.inV),
        el("div", {}, el("dt", { cls: "mono-label", text: "Expected out" }), wk.outV),
        el("div", { cls: "is-close" }, el("dt", { cls: "mono-label", text: "Closing cash" }), el("div", { cls: "d-wk-cv" }, wk.closeV, wk.flag)),
        el("div", { cls: "is-if" }, el("dt", { cls: "mono-label", text: "If top 3 paid" }), wk.ifV)),
      wk.note);
    prevW.addEventListener("click", () => select(Math.max(0, sel - 1), true));
    nextW.addEventListener("click", () => select(Math.min(12, sel + 1), true));
    const fcHead = el("div", { cls: "d-fc-h" }, el("div", {}, el("h2", { cls: "d-h2", text: "13-week cash forecast" }),
      el("p", { cls: "d-fc-s", text: "Closing cash at the end of each week, Monday to Sunday. Select a week for the detail." })), seg);
    const forecast = el("section", { cls: "d-sec d-forecast", attrs: { id: "d-forecast", "aria-labelledby": "d-fc-title" } },
      el("div", { cls: "d-hero" }, lead, el("p", { cls: "d-sub mono-label", attrs: { id: "d-fc-title" }, text: d.meta.distributor + " · " + d.meta.city + " · 13 weeks from " + F.longDate(d.meta.as_of) })),
      metrics,
      el("div", { cls: "d-fc" }, fcHead, el("div", { cls: "d-fc-body" }, fig, weekBox), fcTable, status));

    // ------------------------------------------------------------ claims & recovery
    const maxDays = Math.max(...d.claims.map((c) => c.days_pending));
    const comp = el("div", { cls: "d-comp", attrs: { role: "img", "aria-label": "Share of the money owed by claim. The top 3 claims are " + F.inr(d.totals.top3) + " of " + F.inr(d.totals.owed) + "." } },
      d.claims.map((c) => { const s = el("i", { cls: "d-comp-s" + (c.top3 ? " is-top" : "") }); s.style.flexGrow = String(c.amount); s.title = c.supplier + " · " + F.inr(c.amount); return s; }));
    const recov = el("div", { cls: "d-recov" },
      el("div", { cls: "d-recov-a" }, el("span", { cls: "mono-label", text: "Recoverable" }), el("span", { cls: "d-recov-v num", text: F.inr(d.totals.owed) }),
        el("span", { cls: "d-recov-s", text: d.claims.length + " open claims, oldest pending " + maxDays + " days" })),
      el("div", { cls: "d-recov-b" }, comp,
        el("div", { cls: "d-comp-l" }, el("span", {}, el("i", { cls: "sw is-top" }), "Top 3 · " + F.inr(d.totals.top3) + " · claim first"),
          el("span", {}, el("i", { cls: "sw" }), "Others · " + d.claims.filter((c) => !c.top3).length + " claims"))),
      el("p", { cls: "d-recov-n" }, art.spark(12), el("span", { text: "If the top 3 pay in week 2, the gap shrinks from " + F.inr(low.amount) + " to " + F.inr(lowIf.amount) + ". It does not close." })));
    const rows = d.claims.map((c) => {
      const age = el("span", { cls: "d-age", attrs: { "aria-hidden": "true" } }, el("i"));
      age.firstChild.style.width = (c.days_pending / maxDays * 100).toFixed(1) + "%";
      const tr = el("tr", { cls: "d-row" + (c.top3 ? " is-top" : ""), attrs: { tabindex: "0", "aria-label": "Claim " + c.rank + ", " + c.supplier + ", " + F.inr(c.amount) + ". Open details" }, data: { rank: c.rank } },
        el("td", { cls: "num d-c-rank", text: pad2(c.rank) }),
        el("td", { cls: "d-c-sup" }, el("span", { cls: "d-c-sn", text: c.supplier }), el("span", { cls: "d-c-reason", text: c.reason })),
        el("td", { cls: "num d-c-bills", text: c.bills.join(" · ") }),
        el("td", { cls: "num d-c-since", text: F.weekLabel(c.pending_since) }),
        el("td", { cls: "d-c-age" }, age, el("span", { cls: "num", text: c.days_pending + " d" })),
        el("td", { cls: "d-c-st" }, el("span", { cls: "chip " + (c.top3 ? "chip-violet" : "chip-line"), text: c.top3 ? "Claim first" : "Open" })),
        el("td", { cls: "num d-c-amt", text: F.inr(c.amount) }),
        el("td", { cls: "d-c-go", attrs: { "aria-hidden": "true" } }, art.icon("arrow", 16)));
      tr.addEventListener("click", () => openDrawer(c, tr));
      tr.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDrawer(c, tr); } });
      return tr;
    });
    const ledger = el("div", { cls: "d-ledger-w" }, el("table", { cls: "d-ledger" },
      el("caption", { cls: "vh", text: "Open claims, ranked by amount, then oldest first. Select a row for details." }),
      el("thead", {}, el("tr", {}, [["#", ""], ["Supplier · reason", ""], ["Bills", ""], ["Pending since", ""], ["Age", ""], ["Status", ""], ["Amount", "is-r"], ["", ""]].map(([t, c]) => el("th", { text: t, cls: c, attrs: { scope: "col" } })))),
      el("tbody", {}, rows)));
    const claims = el("section", { cls: "d-sec d-claims", attrs: { id: "d-claims", "aria-labelledby": "d-cl-t" } },
      el("div", { cls: "d-sec-h" }, el("h2", { cls: "d-h2", attrs: { id: "d-cl-t" }, text: "Money suppliers owe you" }),
        el("p", { cls: "d-fc-s", text: "Ranked by amount, then oldest first. Every claim shows its bills." })),
      recov, ledger);

    // ------------------------------------------------------------ honesty footer
    const honest = el("section", { cls: "d-sec d-honest", attrs: { id: "d-honest", "aria-labelledby": "d-ho-t" } },
      el("h2", { cls: "d-h2", attrs: { id: "d-ho-t" } }, "Code does the maths. ", el("span", { cls: "serif it", text: "The owner decides." })),
      el("ul", { cls: "d-rules" }, ["Read-only", "No money moves", "Nothing sent without the owner", "AI text checked against the numbers"].map((t) => el("li", {}, art.icon("check", 16), el("span", { text: t })))),
      el("div", { cls: "d-assume" }, el("h3", { cls: "mono-label", text: "Assumptions" }), el("ul", {}, d.assumptions.map((a) => el("li", { text: a })))),
      el("p", { cls: "d-legal mono-label", text: "Prototype on fictional data. Not legal, tax or financial advice." }));

    const content = el("div", { cls: "d-content", attrs: { hidden: true } }, forecast, claims, honest);
    const mainEl = el("main", { cls: "d-main", attrs: { id: "dash-main" } }, empty, loader, content);

    // ------------------------------------------------------------ drawer
    const dr = { title: el("h2", { cls: "dr-title", attrs: { id: "dr-title" } }), rank: el("span", { cls: "chip" }), body: el("div", { cls: "dr-body" }) };
    const drClose = el("button", { cls: "icon-btn dr-close", attrs: { type: "button", "aria-label": "Close details (Esc)", title: "Close (Esc)" } }, art.icon("close", 20));
    const drawer = el("aside", { cls: "dr", attrs: { role: "dialog", "aria-modal": "true", "aria-labelledby": "dr-title", hidden: true } },
      el("header", { cls: "dr-h" }, el("div", {}, dr.rank, dr.title), drClose), dr.body);
    const scrim = el("div", { cls: "dr-scrim", attrs: { "aria-hidden": "true" } });
    drClose.addEventListener("click", () => closeDrawer());
    scrim.addEventListener("click", () => closeDrawer());
    drawer.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.stopPropagation(); closeDrawer(); return; }
      if (e.key !== "Tab") return;
      const f = Array.from(drawer.querySelectorAll("button"));
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    function openDrawer(c, from) {
      drawerFor = from;
      dr.title.textContent = c.supplier;
      dr.rank.textContent = "Claim " + pad2(c.rank) + (c.top3 ? " · claim first" : "");
      dr.rank.className = "chip " + (c.top3 ? "chip-violet" : "chip-line");
      const msg = el("pre", { cls: "dr-msg", text: c.message });
      const label = el("span", { text: "Copy message" });
      const icon = el("span", { cls: "dr-ci" }, art.icon("copy", 16));
      const hint = el("p", { cls: "dr-hint mono-label", attrs: { role: "status" } });
      const copy = el("button", { cls: "btn btn-violet", attrs: { type: "button" } }, icon, label);
      copy.addEventListener("click", () => GC.copyText(c.message, msg, (ok) => {
        label.textContent = ok ? "Copied" : "Copy message";
        icon.replaceChildren(art.icon(ok ? "check" : "copy", 16));
        hint.textContent = ok ? "Copied. Paste it and decide whether to send." : "Press Ctrl+C to copy the selected text.";
      }));
      dr.body.replaceChildren(
        el("div", { cls: "dr-amt" }, el("span", { cls: "mono-label", text: "Owed to you" }), el("span", { cls: "dr-amt-v num", text: F.inr(c.amount) })),
        el("dl", { cls: "dr-dl" },
          el("div", {}, el("dt", { cls: "mono-label", text: "Reason" }), el("dd", { text: c.reason })),
          el("div", {}, el("dt", { cls: "mono-label", text: "Bills" }), el("dd", { cls: "num", text: c.bills.join(" · ") })),
          el("div", {}, el("dt", { cls: "mono-label", text: "Pending since" }), el("dd", { text: F.longDate(c.pending_since) })),
          el("div", {}, el("dt", { cls: "mono-label", text: "Days pending" }), el("dd", { cls: "num", text: c.days_pending + " days at " + F.longDate(d.meta.as_of) })),
          el("div", {}, el("dt", { cls: "mono-label", text: "Rank" }), el("dd", { text: c.rank + " of " + d.claims.length + " · ranked by amount, then oldest first" }))),
        el("div", { cls: "dr-tl" }, el("h3", { cls: "mono-label", text: "History" }),
          el("ol", {}, el("li", {}, el("i"), el("span", { cls: "num", text: F.longDate(c.pending_since) }), el("span", { text: "Pending: expected, not yet received" })),
            el("li", { cls: "is-now" }, el("i"), el("span", { cls: "num", text: F.longDate(d.meta.as_of) }), el("span", { text: "Still open · " + c.days_pending + " days" })))),
        el("div", { cls: "dr-draft" }, el("h3", { cls: "mono-label", text: "Drafted message · not sent" }), msg, el("div", { cls: "dr-act" }, copy, hint),
          el("p", { cls: "dr-owner" }, art.spark(12), el("span", { text: "The owner hits send. Not us." }))));
      drawer.hidden = false;
      scrim.classList.add("is-on");
      rows.forEach((r) => r.classList.toggle("is-sel", r === from));
      if (anim()) gsap.fromTo(drawer, { xPercent: 100 }, { xPercent: 0, duration: 0.6, ease: "expo.out" }); else gsap.set(drawer, { xPercent: 0 });
      dr.body.scrollTop = 0;
      drClose.focus({ preventScroll: true });
    }
    function closeDrawer() {
      if (drawer.hidden) return false;
      scrim.classList.remove("is-on");
      rows.forEach((r) => r.classList.remove("is-sel"));
      const done = () => { drawer.hidden = true; };
      if (anim()) gsap.to(drawer, { xPercent: 100, duration: 0.4, ease: "power3.in", onComplete: done }); else done();
      if (drawerFor) drawerFor.focus({ preventScroll: true });
      return true;
    }

    // ------------------------------------------------------------ chart interactions
    const vals = () => d.weeks.map((w) => (mode === "now" ? w.closing : w.closing_if_top3));
    ch.dots.forEach((g, i) => {
      const w = d.weeks[i];
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.addEventListener("pointerenter", () => showTip(i));
      g.addEventListener("pointerleave", () => hideTip());
      g.addEventListener("focus", () => showTip(i));
      g.addEventListener("blur", () => hideTip());
      g.addEventListener("click", () => select(i, false));
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(i, false); }
        else if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const n = GC.clamp(i + (e.key === "ArrowRight" ? 1 : -1), 0, 12); ch.dots[n].focus(); }
      });
      g.dataset.week = String(w.n);
    });
    function labelDots() {
      const v = vals();
      ch.dots.forEach((g, i) => g.setAttribute("aria-label", "Week " + d.weeks[i].n + ", " + d.weeks[i].label + ": closing " + F.inr(v[i]) + (v[i] < 0 ? ", shortfall" : "")));
    }
    function showTip(i) {
      const v = vals()[i], p = ch.pointXY(i);
      tip.querySelector(".d-tip-k").textContent = "WEEK " + pad2(i + 1) + " · " + F.longDate(d.weeks[i].start);
      tip.querySelector(".d-tip-v").textContent = F.inr(v) + (v < 0 ? "  Shortfall" : "");
      tip.style.left = (p.x / ch.W * 100) + "%";
      tip.style.top = (p.y / ch.H * 100) + "%";
      tip.classList.toggle("is-below", p.y / ch.H < 0.3);
      tip.classList.add("is-on");
    }
    function hideTip() { tip.classList.remove("is-on"); }
    function select(i, fromNav) {
      sel = i;
      const w = d.weeks[i];
      const v = mode === "now" ? w.closing : w.closing_if_top3;
      ch.dots.forEach((g, j) => g.classList.toggle("is-sel", j === i));
      wk.title.textContent = "Week " + pad2(w.n) + " · " + w.label;
      const endIso = d.weeks[i + 1] ? null : null;
      wk.dates.textContent = "Starts " + F.longDate(w.start) + (endIso || "");
      wk.inV.textContent = F.inr(w.cash_in);
      wk.outV.textContent = F.inr(w.cash_out);
      wk.closeV.textContent = F.inr(v);
      wk.ifV.textContent = F.inr(w.closing_if_top3);
      wk.flag.textContent = v < 0 ? "Shortfall" : "";
      wk.flag.hidden = v >= 0;
      weekBox.classList.toggle("is-neg", v < 0);
      weekBox.classList.toggle("mode-if", mode === "if");
      const p = big.get(w.n);
      const notes = [];
      if (p) notes.push("Includes one big supplier payment: " + p.payee + " · " + p.note + " · " + F.inr(p.amount) + ".");
      if (mode === "if" && w.n >= 2) notes.push("Assumes the top 3 claims (" + F.inr(d.totals.top3) + ") arrive in week 2.");
      wk.note.textContent = notes.join(" ");
      wk.note.hidden = !notes.length;
      prevW.disabled = i === 0;
      nextW.disabled = i === 12;
      status.textContent = "Week " + w.n + " selected. Closing " + F.inr(v) + ".";
      if (fromNav && ch.dots[i]) showTip(i);
    }
    function setMode(m) {
      if (m === mode) return;
      mode = m;
      segNow.setAttribute("aria-checked", String(m === "now"));
      segIf.setAttribute("aria-checked", String(m === "if"));
      ch.node.classList.toggle("is-if", m === "if");
      ch.setValues(vals(), 0.5);
      const L = m === "now" ? low : lowIf;
      mLow.querySelector(".d-m-v").textContent = F.inr(L.amount);
      mLow.querySelector(".d-m-s").textContent = "Shortfall · week of " + d.weeks[L.week - 1].label;
      mWeeks.querySelector(".d-m-v").textContent = String(m === "now" ? d.summary.weeks_below_zero : d.summary.weeks_below_zero_if_top3);
      mWeeks.querySelector(".d-m-s").textContent = "Back above zero week " + (m === "now" ? d.summary.first_week_above_zero_after_gap : d.summary.first_week_above_zero_after_gap_if_top3);
      labelDots();
      select(sel, false);
      status.textContent = (m === "now" ? "Showing the forecast now." : "Showing the forecast if the top 3 claims are paid in week 2.") + " Lowest " + F.inr(L.amount) + ".";
    }
    segNow.addEventListener("click", () => setMode("now"));
    segIf.addEventListener("click", () => setMode("if"));
    seg.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); const m = mode === "now" ? "if" : "now"; setMode(m); (m === "now" ? segNow : segIf).focus(); }
    });
    labelDots();
    select(sel, false);

    // ------------------------------------------------------------ load flow (3-second compressed scene 3)
    function reveal() {
      loaded = true;
      empty.hidden = true;
      loader.hidden = true;
      content.hidden = false;
      loadBtn.querySelector("span").textContent = "Demo files loaded";
      loadBtn.disabled = true;
      if (anim()) {
        gsap.from([lead, metrics.children, fig, weekBox], { opacity: 0, y: 24, duration: 0.8, stagger: 0.06, ease: "expo.out" });
        gsap.fromTo(ch.line, { drawSVG: "0%" }, { drawSVG: "100%", duration: 1.4, ease: "power2.inOut", delay: 0.3 });
      }
      lead.setAttribute("tabindex", "-1");
      lead.focus({ preventScroll: true });
    }
    function loadDemo() {
      if (loaded) return;
      empty.hidden = true;
      loader.hidden = false;
      if (!anim()) { reveal(); return; }
      const tl = gsap.timeline({ onComplete: () => { if (!loaded) reveal(); } });
      setTimeout(() => { if (!loaded) { tl.kill(); reveal(); } }, 4500); // never strand the owner on the loader
      tl.from(loaderFiles, { opacity: 0, x: -20, duration: 0.35, stagger: 0.12, ease: "expo.out" })
        .fromTo(loaderFiles.map((f) => f.querySelector(".d-file-bar i")), { scaleX: 0 }, { scaleX: 1, transformOrigin: "0 50%", duration: 1.2, stagger: 0.18, ease: "steps(10)" }, 0.2)
        .from(loader.querySelectorAll(".d-engines .chip"), { opacity: 0, y: 10, duration: 0.4, stagger: 0.15, ease: "expo.out" }, 1.7)
        .to({}, { duration: 0.6 });
    }
    loadBtn.addEventListener("click", loadDemo);
    emptyLoad.addEventListener("click", loadDemo);

    // rail active state
    const railIO = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      railItems.forEach((b) => { if (b.dataset.target === e.target.id) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    }), { rootMargin: "-40% 0px -55% 0px" });
    [forecast, claims, honest].forEach((s) => railIO.observe(s));

    function build() {
      if (built) return;
      built = true;
      host.append(top, el("div", { cls: "d-shell" }, rail, mainEl), scrim, drawer);
    }

    return {
      open() { build(); host.hidden = false; window.scrollTo(0, 0); (loaded ? lead : emptyLoad).focus({ preventScroll: true }); },
      close() { closeDrawer(); toggleMenu(false); host.hidden = true; },
      /** Esc on the dashboard: close the drawer or menu first; returns true if something was closed. */
      dismiss() { if (!menu.hidden) { toggleMenu(false); return true; } return closeDrawer(); },
      get loaded() { return loaded; },
      load: loadDemo,
    };
  };
})();
