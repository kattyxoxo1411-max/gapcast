// Dashboard mode (operational): a calm paper page for Q&A and the live demo.
// The hero / carton picker is the only place with spectacle: kinetic headline, conveyor, money layer.
// Each of the four features is a carton; opening one expands it into its LIVE panel (no money layer,
// no kinetic type inside). JS does no money maths: it switches between values the engine precomputed.
(function () {
  "use strict";
  const GC = window.GC;
  const { el, art } = GC;
  const F = GC.fmt;
  const P = art.P;
  const gsap = window.gsap;
  const CFG = GC.CONFIG;
  const motionOn = () => GC.motion.on;

  function stats(d, top3) {
    const s = d.summary;
    const lowest = top3 ? s.lowest_if_top3 : s.lowest;
    const back = d.weeks[(top3 ? s.first_week_above_zero_after_gap_if_top3 : s.first_week_above_zero_after_gap) - 1];
    return { lowest: F.inr(lowest.amount), below: String(top3 ? s.weeks_below_zero_if_top3 : s.weeks_below_zero), back: "WK " + F.pad2(back.n) + " · " + back.label };
  }
  const fewerWeeks = (d) => {
    const n = d.summary.weeks_below_zero - d.summary.weeks_below_zero_if_top3; // a count of weeks, not money
    return n === 1 ? "one fewer week" : n + " fewer weeks";
  };

  function dchip(label, value, o) {
    o = o || {};
    const v = el("div", { cls: "v num", text: value, attrs: o.id ? { id: o.id } : {} });
    return el("div", { cls: "dchip" + (o.short ? " is-short" : "") },
      el("div", { cls: "k" }, o.short ? art.alertMark(16) : null, el("span", { text: o.short ? label + " · Shortfall" : label })), v);
  }

  /** The drafted message, with Copy (clipboard, or select the text and say "Press Ctrl+C"). */
  function makeLetter(o) {
    const title = el("span");
    const text = el("pre", { attrs: { id: o.idText, tabindex: "-1" } });
    const copyLabel = el("span", { text: "Copy" });
    const tick = art.check(20, P.paper);
    tick.style.display = "none";
    const copyBtn = el("button", { cls: "btn", attrs: { type: "button", id: o.idCopy } }, tick, copyLabel);
    const hint = el("span", { cls: "copy-hint", attrs: { role: "status" } });
    const closeBtn = o.withClose ? el("button", { cls: "btn is-ghost", text: "Close", attrs: { type: "button", id: o.idClose } }) : null;
    const root = el("div", { cls: "letter-d", attrs: { role: "region", "aria-label": "Drafted claim message" } },
      el("div", { cls: "letter-d-bar" }, title, el("span", { text: "Drafted · not sent" })), text,
      el("div", { cls: "letter-d-act" }, hint, closeBtn, copyBtn));
    function reset() { copyLabel.textContent = "Copy"; tick.style.display = "none"; hint.textContent = ""; }
    async function copy() {
      try {
        if (!navigator.clipboard || !window.isSecureContext) throw new Error("no clipboard");
        await navigator.clipboard.writeText(text.textContent);
        copyLabel.textContent = "Copied";
        tick.style.display = "block";
        hint.textContent = "Copied. Paste it into WhatsApp or email yourself.";
      } catch (e) {
        const range = document.createRange();
        range.selectNodeContents(text);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        hint.textContent = "Press Ctrl+C";
      }
    }
    copyBtn.addEventListener("click", copy);
    return {
      root, copyBtn, closeBtn, text,
      set(c) { title.textContent = "DRAFT_" + F.pad2(c.rank) + ".TXT · " + c.supplier; text.textContent = c.message; reset(); },
    };
  }

  function lightChart(d) {
    const narrow = window.innerWidth < 1600;
    const ch = art.chart(d, { w: 1100, h: 400, theme: "light", labelSize: narrow ? 26 : 18, axisW: narrow ? 112 : 84, labelH: narrow ? 46 : 36, weekStep: narrow ? 2 : 1, shortfallLabel: true });
    ch.root.classList.add("chart-light");
    ch.root.setAttribute("aria-hidden", "true");
    ch.points[d.summary.lowest.week - 1].classList.add("is-low");
    return ch;
  }

  // ---------------------------------------------------------------- the four live panels
  function panelForecast(d) {
    const low = d.summary.lowest, lowWeek = d.weeks[low.week - 1];
    const ch = lightChart(d);
    const s = stats(d, false);
    const bp = d.big_payments.map((b) => el("div", { cls: "ch-annot", text: "Big payment, week " + F.pad2(b.week) + " (" + d.weeks[b.week - 1].label + "): " + b.payee + " " + F.inr(-b.amount) + ", " + b.note + "." }));
    const strip = el("div", { cls: "wk-strip", attrs: { "aria-hidden": "true" } }, d.weeks.map((w) =>
      el("div", { cls: "wk" + (w.closing < 0 ? " is-neg" : "") }, el("span", { cls: "l", text: w.label }), el("span", { cls: "c", text: F.inr(w.closing) }))));
    const root = el("div", { cls: "grid2" },
      el("div", {}, el("p", { cls: "lead2", text: "Cash goes " + F.inrLakh(-low.amount) + " short in the week of " + F.dayMonthLong(lowWeek.start) + "." }),
        ch.root, bp, strip, art.weeksTable(d)),
      el("div", { cls: "chips" },
        dchip("Lowest", s.lowest, { short: true }), dchip("Weeks below zero", s.below), dchip("Back above zero", s.back),
        el("div", { cls: "callout", text: "Opening balance " + F.inr(d.opening_balance) + ", from the bank statement. Weeks run Monday to Sunday." }),
        el("p", { cls: "note", text: "Weeks below zero are marked with a red diamond and a minus sign." })));
    return { root };
  }

  function panelOwed(d) {
    const drawer = makeLetter({ idText: "msg2-text", idCopy: "copy2-msg", idClose: "close-msg", withClose: true });
    drawer.root.hidden = true;
    const head = el("div", { cls: "cl-row cl-head", attrs: { "aria-hidden": "true" } },
      ["#", "Supplier", "Reason", "Bills", "Days pending", "Amount"].map((t, i) => el("span", { cls: i >= 4 ? "cl-days" : "", text: t })));
    const rows = d.claims.map((c) => el("button", {
      cls: "cl-row" + (c.top3 ? " is-top" : ""),
      attrs: { type: "button", "aria-controls": "msg2-text", "aria-label": c.supplier + ", " + c.reason + ", bills " + c.bills.join(", ") + ", " + c.days_pending + " days pending, " + F.inr(c.amount) + (c.top3 ? ", claim first" : "") + ". Open the drafted message." },
      data: { claim: c.rank },
    },
    el("span", { cls: "num", text: F.pad2(c.rank) }),
    el("span", { cls: "cl-sup" }, el("span", { text: c.supplier }), c.top3 ? el("span", { cls: "first", text: "Claim first" }) : null),
    el("span", { cls: "cl-why", text: c.reason }),
    el("span", { cls: "cl-bills", text: c.bills.join(", ") }),
    el("span", { cls: "cl-days", text: c.days_pending + " days" }),
    el("span", { cls: "cl-amt", text: F.inr(c.amount) })));
    function openMsg(rank) {
      rows.forEach((r) => r.classList.toggle("is-open", Number(r.dataset.claim) === rank));
      drawer.set(d.claims[rank - 1]);
      drawer.root.hidden = false;
      drawer.copyBtn.focus();
    }
    function closeMsg() {
      const open = rows.find((r) => r.classList.contains("is-open"));
      drawer.root.hidden = true;
      rows.forEach((r) => r.classList.remove("is-open"));
      if (open) open.focus();
    }
    rows.forEach((r) => r.addEventListener("click", () => openMsg(Number(r.dataset.claim))));
    drawer.closeBtn.addEventListener("click", closeMsg);
    const root = el("div", {},
      el("div", { cls: "owed-head" }, el("span", { cls: "lead2", text: "Suppliers owe you" }), el("span", { cls: "v num", text: F.inr(d.totals.owed) })),
      el("p", { cls: "note owed-note", text: "Ranked by amount, then oldest first. Every claim shows its bills. Top 3 claims: " + F.inr(d.totals.top3) + ". Press a row to see its drafted message." }),
      el("div", { cls: "grid2 owed-grid" }, el("div", { cls: "claims", attrs: { role: "list", "aria-label": "Open claims, ranked" } }, head, rows.map((r) => el("div", { attrs: { role: "listitem" } }, r))), drawer.root),
      el("p", { cls: "note", text: "Suppliers and bills are fictional." }));
    return { root, dismiss() { if (drawer.root.hidden) return false; closeMsg(); return true; } };
  }

  function panelWhatIf(d) {
    const ch = lightChart(d);
    const togNow = el("button", { text: "Now", attrs: { type: "button", id: "tog-now", "aria-pressed": "true" } });
    const togTop = el("button", { text: "If top 3 paid", attrs: { type: "button", id: "tog-top3", "aria-pressed": "false" } });
    const thumb = el("span", { cls: "seg-thumb", attrs: { "aria-hidden": "true" } });
    const seg = el("div", { cls: "seg", attrs: { role: "group", "aria-label": "Chart line" } }, thumb, togNow, togTop);
    const s0 = stats(d, false);
    const root = el("div", { cls: "grid2" },
      el("div", {}, seg, ch.root, art.weeksTable(d)),
      el("div", { cls: "chips" },
        dchip("Lowest", s0.lowest, { short: true, id: "st-lowest" }), dchip("Weeks below zero", s0.below, { id: "st-below" }),
        dchip("Back above zero", s0.back, { id: "st-back" }), dchip("Top 3 claims", F.inr(d.totals.top3)),
        el("div", { cls: "callout", text: "If the top 3 pay, the gap shrinks by " + F.inr(d.totals.top3) + " and there is " + fewerWeeks(d) + " below zero." }),
        el("p", { cls: "note", text: "It doesn't fix everything. It shows which " + F.inr(d.totals.top3) + " to chase first." }),
        el("p", { cls: "note", text: "Assumption: " + d.assumptions[0] + ". " + d.assumptions[1] + "." })));
    let top3 = false, morph = null;
    function setTop3(on) {
      if (on === top3) return;
      top3 = on;
      togNow.setAttribute("aria-pressed", String(!on));
      togTop.setAttribute("aria-pressed", String(on));
      thumb.classList.toggle("is-right", on);
      const s = stats(d, on);
      root.querySelector("#st-lowest").textContent = s.lowest;
      root.querySelector("#st-below").textContent = s.below;
      root.querySelector("#st-back").textContent = s.back;
      ch.setGhost(on ? ch.now : null);
      if (morph) morph.kill();
      const from = ch.now.map((v, i) => (on ? v : ch.top3[i]));
      const to = on ? ch.top3 : ch.now;
      if (!motionOn()) { ch.setValues(to); return; }
      const vals = from.slice(), o = { t: 0 };
      morph = gsap.to(o, { t: 1, duration: 0.5, ease: "power2.inOut", onUpdate() {
        for (let i = 0; i < vals.length; i++) vals[i] = o.t >= 1 ? to[i] : from[i] + (to[i] - from[i]) * o.t;
        ch.setValues(vals);
      } });
    }
    togNow.addEventListener("click", () => setTop3(false));
    togTop.addEventListener("click", () => setTop3(true));
    return { root };
  }

  function panelMessages(d) {
    const letter = makeLetter({ idText: "msg-text", idCopy: "copy-msg" });
    const picks = d.claims.map((c) => el("button", { cls: "pick-btn", attrs: { type: "button", "aria-pressed": "false", "aria-controls": "msg-text" }, data: { claim: c.rank } },
      el("span", { cls: "num", text: F.pad2(c.rank) }), el("span", { text: c.supplier })));
    function pick(rank) {
      picks.forEach((p) => p.setAttribute("aria-pressed", String(Number(p.dataset.claim) === rank)));
      letter.set(d.claims[rank - 1]);
    }
    picks.forEach((p) => p.addEventListener("click", () => pick(Number(p.dataset.claim))));
    pick(1);
    const root = el("div", { cls: "grid2 msg-grid" },
      el("div", {}, el("p", { cls: "lead2", text: "Drafted. Not sent." }), el("div", { cls: "pick", attrs: { role: "group", "aria-label": "Choose a claim" } }, picks), letter.root),
      el("div", { cls: "chips" },
        el("div", { cls: "callout", text: "The owner hits send. Not us. GapCast only drafts the message; copy it into WhatsApp or email." }),
        el("p", { cls: "note", text: "Every message is built from the claim's own numbers and bill numbers in demo.json." })));
    return { root };
  }

  // ---------------------------------------------------------------- the page
  GC.createDashboard = function createDashboard({ d, params }) {
    const html = document.documentElement;
    const host = document.getElementById("dashboard");
    const feats = art.features(d);
    let built = false, loaded = false, loading = false, openIdx = -1, busy = false, money = null, heroPlayed = false;
    let ui = {};
    const panels = {};
    let storyMotion = [];

    function build() {
      built = true;
      // Top bar
      const load = el("button", { cls: "btn", text: "Load demo files", attrs: { type: "button", id: "load-demo" } });
      const toStage = el("button", { cls: "btn is-ghost", attrs: { type: "button", id: "to-stage" } }, el("span", { text: "Stage" }), el("kbd", { text: "D" }));
      const top = el("header", { cls: "d-top" },
        el("div", { cls: "d-brand" }, el("span", { cls: "d-word", text: "GapCast" }), el("span", { cls: "d-meta", text: d.meta.distributor + " · as of " + F.longDate(d.meta.as_of) })),
        el("div", { cls: "d-sticker", text: "DEMO · FICTIONAL DISTRIBUTOR · NOT REAL DATA" }),
        el("div", { cls: "d-actions" }, load, toStage));

      // Hero: kinetic headline + carton floor (the only spectacle area)
      const canvas = el("canvas", { cls: "money-canvas", attrs: { "aria-hidden": "true" } });
      const t1 = el("span", { cls: "t", text: "See the" });
      const t2 = el("span", { cls: "hl-t", text: "gap." });
      const hlBg = el("span", { cls: "hl-bg", attrs: { "aria-hidden": "true" } });
      const t3 = el("span", { cls: "t", text: "Claim the cash." });
      const h1 = el("h1", { cls: "d-h1", attrs: { id: "d-h1" } },
        el("span", { cls: "l" }, t1, " ", el("span", { cls: "hlw" }, hlBg, t2)), el("span", { cls: "l l2" }, t3));
      const kicker = el("p", { cls: "d-kicker", text: d.meta.distributor + " · " + d.meta.city });
      const intro = el("p", { cls: "d-intro", text: "A " + d.weeks.length + "-week cash forecast, the money suppliers owe you, and which claims to chase first. Read-only: no money moves, and nothing is sent without the owner." });
      const kin = el("div", { cls: "d-kin" }, kicker, h1, intro);

      const emptyLoad = el("button", { cls: "btn", text: "Load demo files", attrs: { type: "button" } });
      const empty = el("div", { cls: "d-empty" }, el("div", { cls: "d-empty-t", text: "No files loaded yet." }),
        el("div", { cls: "d-empty-s", text: "Press LOAD DEMO FILES to read the three fictional demo files. Nothing is uploaded." }), emptyLoad);
      const loader = el("div", { cls: "d-loader", attrs: { "aria-hidden": "true" } });
      loader.hidden = true;
      const cartons = feats.map((f, i) => {
        const c = art.carton({ variant: CFG.cartonVariant, id: f.id, name: f.name, sub: f.sub });
        const btn = el("button", { cls: "ct-btn", attrs: { type: "button", "aria-expanded": "false", "aria-controls": "pnl",
          "aria-label": f.id + " " + f.name + ", " + f.sub + ". Opens the " + f.name + " panel. Shortcut key " + (i + 1) + "." }, data: { key: f.key } },
        c.root, el("kbd", { cls: "ct-key", text: String(i + 1), attrs: { "aria-hidden": "true" } }));
        btn.addEventListener("click", () => toggle(i));
        return { f, c, btn, li: el("li", {}, btn), p: 0 };
      });
      const list = el("ul", { cls: "d-cartons", attrs: { "aria-label": "Features" } }, cartons.map((c) => c.li));
      list.hidden = true;
      const rollers = el("div", { cls: "d-belt-r" });
      const floor = el("div", { cls: "d-floor" },
        el("div", { cls: "d-floor-head" }, el("span", { cls: "d-floor-k", text: "Four cartons · one per feature" }),
          el("span", { cls: "d-hint" }, "Press ", el("kbd", { text: "1" }), "–", el("kbd", { text: "4" }), " to open a carton, ", el("kbd", { text: "Esc" }), " to close, ", el("kbd", { text: "M" }), " for motion")),
        empty, loader, list, el("div", { cls: "d-belt", attrs: { "aria-hidden": "true" } }, rollers));
      const hero = el("section", { cls: "d-hero", attrs: { "aria-labelledby": "d-h1" } }, canvas, kin, floor);

      // Story: vertical scroll drives the typography (hidden until the demo files are loaded)
      const story = buildStory();
      story.root.hidden = true;
      const foot = el("footer", { cls: "d-foot" },
        el("div", {}, el("h3", { text: "How it stays honest" }), el("ul", {},
          ["Code does the maths.", "AI reads the PDFs.", "The owner decides.", "Read-only: no money moves.", "Nothing sent without the owner.", "AI text checked against the numbers."].map((t) => el("li", { text: t })))),
        el("div", {}, el("h3", { text: "Assumptions" }), el("ul", {}, d.assumptions.map((t) => el("li", { text: t }))),
          el("p", { text: "Prototype on fictional data. Not legal, tax or financial advice." })));

      // Bench: the opened carton becomes this live panel
      const pnlH = el("h2", { cls: "pnl-h", attrs: { id: "pnl-h", tabindex: "-1" } });
      const pnlS = el("span", { cls: "pnl-s" });
      const tape = el("div", { cls: "pnl-tape" });
      const closeBtn = el("button", { cls: "btn is-ghost is-small pnl-close", attrs: { type: "button", "aria-label": "Close the panel (Esc)" } }, art.close(16), el("span", { text: "Close" }));
      const body = el("div", { cls: "pnl-body" });
      const pnl = el("div", { cls: "pnl", attrs: { id: "pnl", role: "dialog", "aria-modal": "true", "aria-labelledby": "pnl-h" } },
        el("div", { cls: "pnl-top" }, tape, el("div", { cls: "pnl-titles" }, pnlH, pnlS), closeBtn), body);
      const veil = el("div", { cls: "bench-veil" });
      const bench = el("div", { cls: "bench" }, veil, pnl);
      bench.hidden = true;

      host.append(top, hero, story.root, foot, bench);
      ui = { load, toStage, emptyLoad, top, hero, canvas, h1, t1, t2, t3, hlBg, kicker, intro, kin, empty, loader, cartons, list, rollers, floor, story, foot, bench, veil, pnl, pnlH, pnlS, tape, closeBtn, body };

      load.addEventListener("click", loadDemo);
      emptyLoad.addEventListener("click", loadDemo);
      closeBtn.addEventListener("click", () => close());
      veil.addEventListener("click", () => close());
      bench.addEventListener("keydown", trapTab);
      window.addEventListener("resize", () => { if (money && !host.hidden) sizeMoney(); }, { passive: true });
      GC.motion.onChange((on) => {
        if (!built) return;
        if (on) { buildStoryMotion(); }
        else { killStoryMotion(); gsap.set([ui.h1, ui.t1, ui.t2, ui.t3, ui.hlBg], { clearProps: "transform,opacity" }); }
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();
      });

      // Money layer (hero only)
      if (GC.money) {
        // Sized and seated on first open: while the dashboard is hidden it has no size.
        money = new GC.money.MoneyLayer({ canvas, d, seed: CFG.money.seed, tone: "light", width: 1920, height: 900, avoid: avoidRects });
      }
    }

    // ------------------------------------------------------------ money layer helpers
    function avoidRects() {
      const hr = ui.hero.getBoundingClientRect();
      const nodes = [ui.kicker, ui.t1, ui.t2, ui.t3, ui.intro, ui.floor.querySelector(".d-floor-head"), ui.empty, ui.loader, ...ui.cartons.map((c) => c.btn)];
      return nodes.filter((n) => n && !n.hidden && n.offsetParent !== null).map((n) => {
        const r = n.getBoundingClientRect();
        return { x: r.left - hr.left, y: r.top - hr.top, w: r.width, h: r.height };
      });
    }
    function sizeMoney() {
      if (!money) return;
      const r = ui.hero.getBoundingClientRect();
      money.resize(r.width, r.height, window.devicePixelRatio || 1);
    }

    // ------------------------------------------------------------ story (scroll-driven type)
    function words(text) {
      return text.split(" ").map((w, i, a) => [el("span", { cls: "w", text: w }), i < a.length - 1 ? " " : null]);
    }
    function beat(n, kicker, lineParts, side, idx) {
      const line = el("h2", { cls: "beat-line" }, lineParts.map((p) => (typeof p === "string" ? words(p) : p)));
      const open = el("button", { cls: "btn is-ghost is-small", attrs: { type: "button" } }, el("span", { text: "Open carton " + feats[idx].id }), el("kbd", { text: String(idx + 1) }));
      open.addEventListener("click", () => openAt(idx));
      const root = el("section", { cls: "beat", attrs: { "aria-label": kicker } },
        el("div", {}, el("div", { cls: "beat-k" }, el("span", { cls: "num", text: F.pad2(n) }), el("span", { text: kicker })), line),
        el("div", { cls: "beat-side" }, side, open));
      return { root, line };
    }
    function buildStory() {
      const low = d.summary.lowest, lowWeek = d.weeks[low.week - 1];
      const back = d.weeks[d.summary.first_week_above_zero_after_gap - 1];
      // Count-up figures: the moving digits are hidden from screen readers, which always get the real amount.
      const fig = (v) => {
        const vis = el("span", { attrs: { "aria-hidden": "true" }, text: F.inr(v) });
        return { root: el("span", { cls: "figure w" }, vis, el("span", { cls: "sr-only", text: F.inr(v) })), vis };
      };
      const owedFig = fig(d.totals.owed), top3Fig = fig(d.totals.top3);
      const b1 = beat(1, "Cash forecast", ["Cash goes", " ", el("span", { cls: "w em", text: F.inrLakh(-low.amount) }), " ", "short in the week of " + F.dayMonthLong(lowWeek.start) + "."],
        el("div", { cls: "beat-side-in" },
          el("div", { cls: "short-card" }, el("div", { cls: "shortfall-tag" }, art.alertMark(18), el("span", { text: "Shortfall · week of " + lowWeek.label })), el("div", { cls: "v", text: F.inr(low.amount) })),
          el("p", { cls: "beat-note", text: "Weeks below zero: " + d.summary.weeks_below_zero + ". Back above zero: WK " + F.pad2(back.n) + " · " + back.label + "." })), 0);
      const b2 = beat(2, "Money owed", ["Suppliers owe you", " ", owedFig.root, el("span", { cls: "w", text: "." })],
        el("div", { cls: "mini-list" }, d.claims.map((c) => el("div", { cls: "mini-row" + (c.top3 ? " is-top" : "") },
          el("span", { cls: "num r", text: F.pad2(c.rank) }), el("span", { text: c.supplier + (c.top3 ? " · claim first" : "") }), el("span", { cls: "num", text: F.inr(c.amount) })))), 1);
      const b3 = beat(3, "What-if", ["If the top 3 pay, the gap shrinks by", " ", top3Fig.root, " ", "and there is " + fewerWeeks(d) + " below zero."],
        el("div", { cls: "beat-side-in" },
          el("div", { cls: "short-card" }, el("div", { cls: "shortfall-tag" }, art.alertMark(18), el("span", { text: "Gap · Shortfall" })),
            el("div", { cls: "v arrow-inline" }, el("span", { text: F.inr(d.summary.lowest.amount) }), art.arrow(34, 20, P.forest, 3), el("span", { text: F.inr(d.summary.lowest_if_top3.amount) }))),
          el("p", { cls: "beat-note", text: "It doesn't fix everything. It shows which " + F.inr(d.totals.top3) + " to chase first." })), 2);
      const b4 = beat(4, "Claim messages", ["Drafted. Not sent. The owner hits send."],
        el("div", { cls: "slips" }, d.claims.filter((c) => c.top3).map((c) => el("div", { cls: "slip-d" },
          el("span", { cls: "s", text: c.supplier }), el("span", { cls: "a", text: F.inr(c.amount) }), el("span", { cls: "b", text: c.bills.join(", ") })))), 3);
      const root = el("div", { cls: "d-story" }, b1.root, b2.root, b3.root, b4.root);
      return { root, beats: [b1, b2, b3, b4], figs: [[owedFig.vis, d.totals.owed], [top3Fig.vis, d.totals.top3]] };
    }
    function killStoryMotion() {
      storyMotion.forEach((t) => { if (t.scrollTrigger) t.scrollTrigger.kill(); t.kill(); });
      storyMotion = [];
      if (!built) return;
      ui.story.beats.forEach((b) => gsap.set(b.line.querySelectorAll(".w"), { clearProps: "opacity" }));
      ui.story.figs.forEach(([node, v]) => { node.textContent = F.inr(v); });
    }
    function buildStoryMotion() {
      killStoryMotion();
      const STR = window.ScrollTrigger;
      if (!STR || !motionOn() || params.still) return;
      // Hero headline drifts up and fades as the page scrolls past it (one hero motion).
      storyMotion.push(gsap.to(ui.h1, { yPercent: -14, opacity: 0.3, ease: "none", scrollTrigger: { trigger: ui.hero, start: "top top", end: "bottom top", scrub: true } }));
      if (!loaded) return;
      ui.story.beats.forEach((b) => {
        storyMotion.push(gsap.fromTo(b.line.querySelectorAll(".w"), { opacity: 0.14 }, { opacity: 1, ease: "none", stagger: 0.1,
          scrollTrigger: { trigger: b.line, start: "top 88%", end: "top 42%", scrub: 0.4 } }));
      });
      ui.story.figs.forEach(([node, v]) => {
        // Display-only interpolation from 0 to the demo.json value; it always ends on the exact amount.
        const o = { v: 0 };
        const show = () => { node.textContent = F.inr(o.v >= v ? v : Math.round(o.v)); };
        storyMotion.push(gsap.to(o, { v, ease: "none", scrollTrigger: { trigger: node.parentElement, start: "top 90%", end: "top 55%", scrub: 0.4 }, onUpdate: show }));
        show(); // start from the tween's current state (0 before the figure scrolls in), not the final amount
      });
    }

    // ------------------------------------------------------------ hero intro (kinetic type, once)
    function playHero() {
      if (heroPlayed || !motionOn() || params.still) return;
      heroPlayed = true;
      const split = new window.SplitText([ui.t1, ui.t2, ui.t3], { type: "chars" });
      const tl = gsap.timeline();
      tl.from(split.chars, { yPercent: 105, opacity: 0, duration: 0.8, ease: "expo.out", stagger: 0.028 })
        .fromTo(ui.hlBg, { scaleX: 0 }, { scaleX: 1, transformOrigin: "0 50%", duration: 0.7, ease: "expo.out" }, 0.45)
        .from(ui.t3, { letterSpacing: "0.06em", duration: 1.1, ease: "expo.out" }, 0.3)
        .from([ui.kicker, ui.intro], { opacity: 0, y: 14, duration: 0.6, ease: "expo.out", stagger: 0.1 }, 0.2);
    }

    // ------------------------------------------------------------ load demo files (compressed scene 3, about 3 s)
    function loadDemo() {
      if (loading) return;
      if (openIdx >= 0) close(true);
      loading = true;
      ui.empty.hidden = true;
      ui.list.hidden = true;
      ui.story.root.hidden = true;
      delete html.dataset.dash;
      if (!motionOn() || params.still) { reveal(); return; }
      ui.loader.hidden = false;
      ui.loader.replaceChildren();
      const specs = [["purchase_bills.pdf", "bills · credit notes · scheme terms"], ["sales_invoices.xlsx", "Tally / Excel export"], ["bank_statement.csv", "+ opening balance " + F.inr(d.opening_balance)]];
      const bars = [];
      const docs = specs.map(([name, sub]) => {
        const pb = el("div", { cls: "pbar" }, Array.from({ length: 10 }, () => el("i")));
        bars.push(Array.from(pb.children));
        return el("div", { cls: "ld-doc" }, el("div", { cls: "ld-name", text: name }), el("div", { cls: "ld-sub", text: sub }), pb);
      });
      const scan = el("div", { cls: "ld-scan" });
      const read = el("div", { cls: "ld-read" });
      ui.loader.append(el("div", { cls: "ld-docs" }, docs), scan, read);
      sizeMoney();
      const width = ui.loader.clientWidth;
      const tl = gsap.timeline({ onComplete: () => { ui.loader.hidden = true; ui.loader.replaceChildren(); reveal(); } });
      tl.fromTo(docs, { x: -80, y: -30, autoAlpha: 0, rotation: -2 }, { x: 0, y: 0, autoAlpha: 1, rotation: 0, duration: 0.4, ease: "expo.out", stagger: 0.13 }, 0);
      bars.forEach((b, i) => tl.fromTo(b, { scaleX: 0 }, { scaleX: 1, duration: 0.06, stagger: 0.04, ease: "none" }, 0.4 + i * 0.1));
      tl.fromTo(scan, { x: 0, autoAlpha: 0 }, { x: Math.min(width, 3 * 300), autoAlpha: 1, duration: 0.6, ease: "power1.inOut" }, 1.0);
      tl.to(scan, { autoAlpha: 0, duration: 0.1 }, ">");
      GC.fx.scrambleTo(tl, read, GC.countsLine(d), 1.2, 0.5);
      tl.to(docs, { y: 70, scale: 0.6, autoAlpha: 0, duration: 0.35, ease: "power3.in", stagger: 0.06 }, 2.1);
      tl.to(read, { autoAlpha: 0, duration: 0.2 }, 2.4);
    }

    function reveal() {
      loaded = true;
      loading = false;
      ui.list.hidden = false;
      ui.story.root.hidden = false;
      html.dataset.dash = "loaded";
      if (money) { money.refreshAvoid(); }
      const lis = ui.cartons.map((c) => c.li);
      if (motionOn() && !params.still) {
        // The conveyor: cartons ride in left to right with a small bob, then settle into a row.
        ui.cartons.forEach((c) => c.btn.classList.add("is-busy"));
        ui.rollers.classList.add("is-moving");
        const tl = gsap.timeline({ onComplete: () => {
          ui.rollers.classList.remove("is-moving");
          ui.cartons.forEach((c) => c.btn.classList.remove("is-busy"));
          if (money) money.refreshAvoid();
          prebuildPanels();
        } });
        tl.fromTo(lis, { x: (i, n) => -(n.offsetLeft + n.offsetWidth + 60) }, { x: 0, duration: 1.3, ease: "power2.out", stagger: 0.12 }, 0);
        tl.fromTo(lis, { y: 0 }, { y: -5, duration: 0.18, ease: "sine.inOut", repeat: 5, yoyo: true, stagger: 0.12 }, 0);
      } else {
        gsap.set(lis, { clearProps: "transform" });
        prebuildPanels();
      }
      requestAnimationFrame(() => {
        buildStoryMotion();
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();
        if (money) money.refreshAvoid();
      });
    }

    // ------------------------------------------------------------ open / close a carton
    const panelSpec = [
      () => ({ title: "Cash forecast", sub: d.weeks.length + " weeks from " + F.longDate(d.meta.as_of), make: () => panelForecast(d) }),
      () => ({ title: "Money owed", sub: d.claims.length + " open claims, ranked", make: () => panelOwed(d) }),
      () => ({ title: "What-if", sub: "Now, or if the top 3 claims are paid", make: () => panelWhatIf(d) }),
      () => ({ title: "Claim messages", sub: "Drafted. Not sent.", make: () => panelMessages(d) }),
    ];
    // Build the four panels in idle moments after the conveyor settles, one at a time, so the first open
    // of a carton does not stall a frame. Opening before this finishes still builds on demand.
    function prebuildPanels() {
      const idle = window.requestIdleCallback ? (fn) => window.requestIdleCallback(fn, { timeout: 2000 }) : (fn) => setTimeout(fn, 250);
      let k = 0;
      const step = () => {
        if (k >= panelSpec.length) return;
        const key = feats[k].key;
        if (!panels[key]) panels[key] = panelSpec[k]().make();
        k++;
        idle(step);
      };
      idle(step);
    }
    function setCarton(c, to, duration) {
      if (!motionOn() || !duration) { c.p = to; c.c.setOpen(to); return null; }
      const o = { p: c.p };
      return gsap.to(o, { p: to, duration, ease: to ? "power3.out" : "power2.inOut", onUpdate: () => { c.p = o.p; c.c.setOpen(o.p); } });
    }
    function others(i) { return ui.cartons.filter((_, k) => k !== i); }
    function bgInert(on) { [ui.top, ui.hero, ui.story.root, ui.foot].forEach((n) => { n.inert = on; }); }

    function openAt(i) {
      if (!loaded || loading || busy) return;
      if (openIdx === i) return;
      if (openIdx >= 0) close(true);
      const spec = panelSpec[i]();
      const key = feats[i].key;
      if (!panels[key]) panels[key] = spec.make();
      const cur = ui.cartons[i];
      openIdx = i;
      ui.cartons.forEach((c, k) => c.btn.setAttribute("aria-expanded", String(k === i)));
      ui.tape.textContent = feats[i].id + " · " + feats[i].name;
      ui.pnlH.textContent = spec.title;
      ui.pnlS.textContent = spec.sub;
      ui.body.replaceChildren(el("div", { cls: "pnl-content" }, panels[key].root));
      ui.body.scrollTop = 0;
      ui.bench.hidden = false;
      bgInert(true);
      html.classList.add("bench-open");
      const rest = others(i);
      if (!motionOn() || params.still) {
        setCarton(cur, 1, 0);
        gsap.set(rest.map((c) => c.li), { opacity: 0.35 });
        if (money) money.pause();
        ui.pnlH.focus();
        return;
      }
      busy = true;
      const cr = cur.btn.getBoundingClientRect(), pr = ui.pnl.getBoundingClientRect();
      const from = { x: cr.left - pr.left, y: cr.top - pr.top, scaleX: cr.width / pr.width, scaleY: cr.height / pr.height };
      const content = ui.body.firstChild;
      const tl = gsap.timeline({ onComplete: () => { busy = false; if (money) money.pause(); ui.pnlH.focus(); } });
      gsap.set(ui.pnl, { autoAlpha: 0 });
      tl.add(setCarton(cur, 1, 0.6), 0);
      tl.to(rest.map((c) => c.li), { x: (k) => (ui.cartons.indexOf(rest[k]) < i ? -48 : 48), opacity: 0.35, duration: 0.5, ease: "power3.out" }, 0);
      tl.call(() => { if (money) { const hr = ui.hero.getBoundingClientRect(); money.burst(cr.left - hr.left + cr.width / 2, cr.top - hr.top + cr.height * 0.3, 8); } }, null, 0.15);
      tl.fromTo(ui.veil, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power1.out" }, 0.4);
      tl.fromTo(ui.pnl, Object.assign({ autoAlpha: 1, transformOrigin: "0 0" }, from), { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.55, ease: "expo.out" }, 0.4);
      tl.fromTo(content, { y: 36, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, ease: "expo.out" }, 0.75);
    }

    function close(instant) {
      if (openIdx < 0) return;
      const i = openIdx, cur = ui.cartons[i];
      const done = () => {
        ui.bench.hidden = true;
        gsap.set(ui.pnl, { clearProps: "transform,opacity,visibility" });
        bgInert(false);
        html.classList.remove("bench-open");
        cur.btn.setAttribute("aria-expanded", "false");
        busy = false;
        if (money && !host.hidden) money.start();
      };
      openIdx = -1;
      const lis = ui.cartons.map((c) => c.li);
      if (instant || !motionOn() || params.still) {
        gsap.killTweensOf(lis);
        setCarton(cur, 0, 0);
        gsap.set(lis, { x: 0, opacity: 1 });
        done();
        if (!instant) cur.btn.focus();
        return;
      }
      busy = true;
      const cr = cur.btn.getBoundingClientRect(), pr = ui.pnl.getBoundingClientRect();
      const tl = gsap.timeline({ onComplete: () => { done(); cur.btn.focus(); } });
      tl.to(ui.body.firstChild, { autoAlpha: 0, y: 16, duration: 0.15, ease: "power1.in" }, 0);
      tl.to(ui.pnl, { x: cr.left - pr.left, y: cr.top - pr.top, scaleX: cr.width / pr.width, scaleY: cr.height / pr.height, transformOrigin: "0 0", duration: 0.4, ease: "power3.inOut" }, 0.1);
      tl.to(ui.pnl, { autoAlpha: 0, duration: 0.12 }, 0.4);
      tl.to(ui.veil, { opacity: 0, duration: 0.3 }, 0.2);
      tl.add(setCarton(cur, 0, 0.45), 0.45);
      tl.to(lis, { x: 0, opacity: 1, duration: 0.45, ease: "power3.out" }, 0.45);
    }

    function toggle(i) { if (openIdx === i) close(); else openAt(i); }

    function trapTab(e) {
      if (e.key !== "Tab") return;
      const f = Array.from(ui.pnl.querySelectorAll("button, [href], [tabindex]:not([tabindex='-1'])")).filter((n) => !n.disabled && n.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === ui.pnlH)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    return {
      open() {
        if (!built) build();
        host.hidden = false;
        html.dataset.mode = "dashboard";
        document.body.classList.remove("cursor-hidden");
        if (money) {
          sizeMoney();
          if (!money.seated) { money.seated = true; money.settle(4); }
          if (!params.still && openIdx < 0) money.start();
        }
        playHero();
        requestAnimationFrame(() => { buildStoryMotion(); if (window.ScrollTrigger) window.ScrollTrigger.refresh(); if (money) money.refreshAvoid(); });
      },
      close() {
        if (!built) return;
        close(true);
        killStoryMotion();
        if (money) money.pause();
        host.hidden = true;
        html.dataset.mode = "stage";
        window.scrollTo(0, 0);
      },
      /** Escape: close the open message first, then the open carton. Returns true if it closed something. */
      dismiss() {
        if (!built || openIdx < 0) return false;
        const p = panels[feats[openIdx].key];
        if (p && p.dismiss && p.dismiss()) return true;
        close();
        return true;
      },
      openKey(n) { if (built && n >= 1 && n <= feats.length) openAt(n - 1); },
      get loaded() { return loaded; },
      get openIndex() { return openIdx; },
      get money() { return money; },
    };
  };
})();
