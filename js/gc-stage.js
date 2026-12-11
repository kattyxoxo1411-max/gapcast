// Stage mode (projector): exactly the 9 scenes, on a fixed 1920x1080 frame scaled by one transform.
// Presenter-controlled: keys, clicker, on-screen controls and auto-play. No scrolling. No money layer and no
// conveyor here (those live only in the dashboard intro). Every scene timeline lands on its exact final state
// with tl.progress(1), so ?still=1, motion off and "first press completes the entrance" all show the same frame.
(function () {
  "use strict";
  const GC = window.GC;
  const { el, place, critical, art } = GC;
  const F = GC.fmt;
  const P = art.P;
  const gsap = window.gsap;
  const CFG = GC.CONFIG;
  const W = CFG.stage.width, H = CFG.stage.height;

  // ---------------------------------------------------------------- text effects (textContent only)
  const SCRAMBLE = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#/";
  const rnd = GC.rng(91);
  function scrambled(text, p) {
    const keep = Math.floor(text.length * p);
    let out = text.slice(0, keep);
    for (let i = keep; i < text.length; i++) {
      const ch = text[i];
      out += ch === " " || ch === "·" ? ch : SCRAMBLE[(rnd() * SCRAMBLE.length) | 0];
    }
    return out;
  }
  const fx = (GC.fx = {
    /** Scramble node's text into `text`. */
    scrambleTo(tl, node, text, at, duration) {
      node.textContent = "";
      const o = { p: 0 };
      tl.to(o, { p: 1, duration: duration || 0.6, ease: "none", onUpdate() { node.textContent = o.p >= 1 ? text : scrambled(text, o.p); } }, at);
    },
    /** Type `text` at charsPerSec; `rest` holds the untyped part (hidden) so the layout never jumps. */
    typeOn(tl, node, text, at, charsPerSec, rest) {
      node.textContent = "";
      if (rest) rest.textContent = text;
      const o = { n: 0 };
      tl.to(o, {
        n: text.length, duration: text.length / charsPerSec, ease: "none",
        onUpdate() { const n = Math.floor(o.n); node.textContent = text.slice(0, n); if (rest) rest.textContent = text.slice(n); },
      }, at);
    },
    /** Count 0 -> amount in whole rupees, Indian format throughout; always ends on inr(amount) exactly. */
    countUp(tl, node, amount, at, duration) {
      node.textContent = F.inr(0);
      const o = { v: 0 };
      tl.to(o, {
        v: amount, duration: duration || 1.4, ease: "power2.out",
        onUpdate() { node.textContent = F.inr(o.v >= amount ? amount : Math.round(o.v)); },
        onComplete() { node.textContent = F.inr(amount); },
      }, at);
    },
    /** Time (s) at which an eased tween of `duration` reaches progress p (inverse of the ease, by bisection). */
    timeAtProgress(easeName, duration, p) {
      const ease = gsap.parseEase(easeName);
      let lo = 0, hi = 1;
      for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (ease(mid) < p) lo = mid; else hi = mid; }
      return hi * duration;
    },
    /** A state switch on the timeline: on() once the playhead passes `at`, off() before it (survives tl.progress(1)). */
    toggleAt(tl, at, on, off) {
      const o = { p: 0 };
      let state = null;
      tl.fromTo(o, { p: 0 }, {
        p: 1, duration: 0.001, ease: "none", immediateRender: false,
        onUpdate() { const next = o.p >= 1; if (next !== state) { state = next; (next ? on : off)(); } },
      }, at);
    },
  });
  GC.countsLine = function countsLine(d) {
    const c = d.meta.counts;
    return "READ: " + c.purchase_bills + " bills · " + c.credit_notes + " credit notes · " + c.scheme_circulars +
      " scheme circulars · " + c.sales_invoices + " invoices · " + c.bank_lines + " bank lines";
  };

  // ---------------------------------------------------------------- small builders
  const txt = (cls, text, pos, isCritical) => {
    const n = place(el("div", { cls, text }), pos);
    return isCritical === false ? n : critical(n);
  };
  /** Headline made of masked lines; reveal() slides each line up from behind its mask (transform only). */
  function lines(cls, texts, pos) {
    return critical(place(el("div", { cls }, texts.map((t) => {
      const parts = Array.isArray(t) ? t : [t];
      return el("span", { cls: "ln" }, el("span", { cls: "ln-in" }, parts));
    })), pos));
  }
  function reveal(tl, node, at, stagger) {
    tl.fromTo(node.querySelectorAll(".ln-in"), { yPercent: 110 }, { yPercent: 0, duration: 0.8, ease: "expo.out", stagger: stagger === undefined ? 0.12 : stagger }, at);
  }
  function chip(label, value, o) {
    o = o || {};
    const lab = el("span", { cls: "chip-label" }, o.short ? art.alertMark(26) : null, el("span", { text: o.short ? label + " · Shortfall" : label }));
    const val = typeof value === "string" ? el("span", { cls: "chip-value", text: value }) : value;
    const n = el("div", { cls: "chip" + (o.short ? " is-short" : "") + (o.mint ? " is-mint" : "") + (o.cls ? " " + o.cls : "") }, lab, val);
    if (o.pos) place(n, o.pos);
    return critical(n);
  }
  const chipColumn = (chips, pos) => place(el("div", { cls: "chip-col" }, chips), pos);
  const CHIP_COL_R = { x: 1440, y: 700, w: 384 }; // right of the speaker band, inside the 96 px margin
  const fromUp = (tl, nodes, at, o) => tl.fromTo(nodes, { autoAlpha: 0, y: (o && o.y) || 24 }, { autoAlpha: 1, y: 0, duration: (o && o.d) || 0.5, ease: "expo.out", stagger: (o && o.s) || 0 }, at);
  const fadeIn = (tl, nodes, at, d) => tl.fromTo(nodes, { autoAlpha: 0 }, { autoAlpha: 1, duration: d || 0.35, ease: "power1.out" }, at);
  const stampIn = (tl, node, at, rot) => tl.fromTo(node, { scale: 1.25, autoAlpha: 0, rotation: rot }, { scale: 1, autoAlpha: 1, rotation: rot, duration: 0.4, ease: "back.out(1.8)" }, at);

  /** A 2x2 stack of the four feature cartons (decorative; the dashboard has the real ones). */
  function cartonStack(d, pos) {
    const feats = art.features(d);
    const cs = feats.map((f) => art.carton({ variant: CFG.cartonVariant, id: f.id, name: f.name, sub: f.sub }));
    const slots = [[0, 166], [264, 166], [0, 0], [264, 0]]; // bottom row first, then the top row sits on it
    const wrap = place(el("div", { cls: "c-stack", attrs: { "aria-hidden": "true" } }), pos);
    cs.forEach((c, i) => {
      const box = place(el("div", { cls: "c-slot" }, c.root), { x: slots[i][0], y: slots[i][1], w: 250 });
      wrap.append(box);
    });
    return { wrap, cartons: cs, boxes: Array.from(wrap.children) };
  }

  /** The four documents and the scan (scene 3). Positions are stage px. */
  function buildFiles({ d, root, tl }) {
    const head = lines("s-title serif", ["3 FILES IN."], { x: 96, y: 96 });
    const specs = [
      ["purchase_bills.pdf", "PDF", "bills · credit notes · scheme terms"],
      ["sales_invoices.xlsx", "XLSX", "Tally / Excel export"],
      ["bank_statement.csv", "CSV", "+ opening balance " + F.inr(d.opening_balance)],
    ];
    const bars = [];
    const docs = specs.map(([name, ext, sub], i) => {
      const pb = el("div", { cls: "pbar", attrs: { "aria-hidden": "true" } }, Array.from({ length: 10 }, () => el("i")));
      bars.push(Array.from(pb.children));
      return critical(place(el("div", { cls: "doc" },
        el("div", { cls: "doc-bar" }, el("span", { text: name }), el("span", { cls: "doc-ext", text: ext })),
        el("div", { cls: "doc-body" }, el("div", { cls: "doc-sub", text: sub }), pb)), { x: 96 + i * 584, y: 252, w: 560 }));
    });
    const scan = place(el("div", { cls: "scanline", attrs: { "aria-hidden": "true" } }), { x: 90, y: 236 });
    const counts = critical(place(el("div", { cls: "read-line" }), { x: 96, y: 508 }));
    const engines = [["Cash engine", d.weeks.length + "-week forecast"], ["Claims engine", "money owed"]].map(([n, s], i) =>
      critical(place(el("div", { cls: "engine" }, el("div", { cls: "engine-n", text: n }), el("div", { cls: "engine-s", text: s.toUpperCase() })), { x: 96 + i * 584, y: 278, w: 560 })));
    const arr = place(el("div", { attrs: { "aria-hidden": "true" } }, art.arrow(130, 44, P.mint, 5)), { x: 1268, y: 330 });
    const screen = critical(place(el("div", { cls: "screen-box", text: "1 screen" }), { x: 1420, y: 306 }));
    root.append(head, ...docs, scan, counts, ...engines, arr, screen);

    reveal(tl, head, 0);
    docs.forEach((w, i) => {
      tl.fromTo(w, { x: -120, y: -40, autoAlpha: 0, rotation: -2 + i * 2 }, { x: 0, y: 0, autoAlpha: 1, rotation: 0, duration: 0.55, ease: "expo.out" }, 0.3 + i * 0.25);
      tl.fromTo(bars[i], { scaleX: 0 }, { scaleX: 1, duration: 0.1, ease: "power1.out", stagger: 0.08 }, 0.9 + i * 0.2);
    });
    tl.fromTo(scan, { x: 0, autoAlpha: 0 }, { x: 1740, autoAlpha: 1, duration: 0.9, ease: "power1.inOut" }, 2.3);
    tl.to(scan, { autoAlpha: 0, duration: 0.1 }, ">");
    fx.scrambleTo(tl, counts, GC.countsLine(d), 2.6, 0.7);
    tl.addLabel("collapse", 4.0);
    tl.to(docs, { scale: 0.25, autoAlpha: 0, x: (i) => (i === 0 ? 40 : i === 1 ? -240 : -900), y: 30, duration: 0.4, ease: "power3.in", stagger: 0.06 }, "collapse");
    engines.forEach((e, i) => tl.fromTo(e, { scale: 0.85, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.45, ease: "back.out(1.6)" }, "collapse+=" + (0.4 + i * 0.15)));
    tl.fromTo(arr, { scaleX: 0, autoAlpha: 0 }, { scaleX: 1, autoAlpha: 1, transformOrigin: "0 50%", duration: 0.35, ease: "expo.out" }, "collapse+=0.9");
    stampIn(tl, screen, "collapse+=1.15", 0);
  }

  function chartAt(d, box, extra) {
    const ch = art.chart(d, Object.assign({ w: box.w, h: box.h, theme: "dark", labelSize: 28, axisW: 128, labelH: 50, shortfallLabel: false }, extra));
    ch.root.classList.add("abs");
    ch.root.style.left = box.x + "px"; ch.root.style.top = box.y + "px";
    ch.root.style.width = box.w + "px"; ch.root.style.height = box.h + "px";
    ch.root.setAttribute("aria-hidden", "true");
    return ch;
  }
  const CHART_BOX = { x: 96, y: 316, w: 1728, h: 350 };

  // ---------------------------------------------------------------- the 9 scenes
  const SCENES = [
    { // 1 · Boot
      readout: () => "BOOT",
      build({ d, root, tl }) {
        const segs = [
          ["> booting ", ["GAPCAST.EXE"]],
          ["> files: ", ["3"], " · engines: ", ["2"], " · screens: ", ["1"]],
          ["> forecast window: ", [d.weeks.length + " weeks"]],
          ["> status: ", ["READY"]],
        ];
        const term = critical(place(el("div", { cls: "term" }), { x: 96, y: 100 }));
        const rows = segs.map((ss) => {
          const vals = [];
          const row = el("div", {}, ss.map((s) => {
            if (typeof s === "string") return el("span", { text: s });
            const v = el("span", { cls: "val" });
            vals.push([v, s[0]]);
            return v;
          }));
          term.append(row);
          return { row, vals };
        });
        const caret = el("span", { cls: "caret", attrs: { "aria-hidden": "true" } });
        rows[3].row.append(caret);
        const word = lines("s-hero serif", ["GapCast"], { x: 96, y: 296 });
        word.setAttribute("aria-label", "GapCast");
        const rule = place(el("div", { cls: "rule-ember", attrs: { "aria-hidden": "true" } }), { x: 96, y: 566, w: 200 });
        const tag = txt("s-sub", "SEE THE GAP. CLAIM THE CASH.", { x: 96, y: 596 });
        const stamp = critical(place(el("div", { cls: "stamp" }, el("span", { text: "DEMO · FICTIONAL DATA" })), { x: 1318, y: 128 }));
        const stack = cartonStack(d, { x: 1310, y: 254, w: 514, h: 412 });
        root.append(term, word, rule, tag, stamp, stack.wrap);

        rows.forEach((r, i) => {
          const at = i * 0.42;
          tl.fromTo(r.row, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, at);
          r.vals.forEach(([node, text]) => fx.scrambleTo(tl, node, text, at + 0.05, 0.36));
        });
        tl.addLabel("logo", 1.75);
        reveal(tl, word, "logo");
        tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, transformOrigin: "0 50%", duration: 0.6, ease: "expo.out" }, "logo+=0.45");
        fromUp(tl, tag, "logo+=0.6");
        stack.boxes.forEach((b, i) => tl.fromTo(b, { y: "-=40", autoAlpha: 0 }, { y: "+=40", autoAlpha: 1, duration: 0.5, ease: "power3.out" }, "logo+=" + (0.5 + i * 0.12)));
        stampIn(tl, stamp, "logo+=1.2", -5);
        return { idle() { gsap.to(caret, { autoAlpha: 0, duration: 0.55, ease: "steps(1)", repeat: -1, yoyo: true }); } };
      },
    },
    { // 2 · The problem (no statistics on this scene)
      readout: () => "THE PROBLEM",
      build({ root, tl }) {
        const h = lines("s-title serif", ["PROFITABLE ON PAPER.", el("span", { cls: "c-mint is-italic", text: "SHORT ON CASH." })], { x: 96, y: 100 });
        const rule = place(el("div", { cls: "rule-ember", attrs: { "aria-hidden": "true" } }), { x: 96, y: 330, w: 640 });
        const slips = [["STEP 01", "You pay suppliers now", ""], ["STEP 02", "Shops pay you later", ""], ["STEP 03", "The gap in between", " is-gap"]]
          .map(([k, t, cls], i) => critical(place(el("div", { cls: "slip" + cls },
            el("div", { cls: "slip-k", text: k }), el("div", { cls: "slip-t", text: t }), el("div", { cls: "slip-perf", attrs: { "aria-hidden": "true" } })),
          { x: 96 + i * 614, y: 384, w: 500 })));
        const arrows = [0, 1].map((i) => place(el("div", { attrs: { "aria-hidden": "true" } }, art.arrow(84, 32, P.mint, 4)), { x: 611 + i * 614, y: 446 }));
        const beat = txt("s-body", "Plus money suppliers owe you, stuck in PDFs, paper and WhatsApp.", { x: 96, y: 598, w: 1400 });
        const files = [
          place(el("div", { cls: "file-tag", text: "SCHEME_CIRCULAR.PDF" }), { x: 96, y: 716 }),
          place(el("div", { cls: "file-tag", text: "CREDIT NOTE · PENDING" }), { x: 1456, y: 716 }),
          place(el("div", { cls: "file-tag", text: "PAPER LEDGER" }), { x: 1540, y: 800 }),
        ];
        root.append(h, rule, ...slips, ...arrows, beat, ...files);

        reveal(tl, h, 0, 0.2);
        tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, transformOrigin: "0 50%", duration: 0.6, ease: "expo.out" }, 0.6);
        slips.forEach((c, i) => {
          const at = 1.0 + i * 0.55;
          fromUp(tl, c, at, { y: 36 });
          if (arrows[i]) tl.fromTo(arrows[i], { x: -20, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.35, ease: "expo.out" }, at + 0.35);
        });
        tl.addLabel("beat", 3.2);
        fromUp(tl, beat, "beat", { y: 14 });
        const rot = [-3, 2, -4];
        files.forEach((f, i) => stampIn(tl, f, "beat+=" + (0.4 + i * 0.2), rot[i]));
        return {};
      },
    },
    { // 3 · 3 files in
      readout: () => "3 FILES IN",
      build({ d, root, tl }) {
        buildFiles({ d, root, tl });
        const foot = txt("s-foot", "Demo files are fictional.", { x: 96, y: 700, w: 380 });
        root.append(foot);
        fadeIn(tl, foot, 5.4);
        return {};
      },
    },
    { // 4 · The forecast (signature moment)
      readout: (d) => "LOW WK " + F.pad2(d.summary.lowest.week),
      build({ d, root, tl }) {
        const low = d.summary.lowest;
        const lowWeek = d.weeks[low.week - 1];
        const backWeek = d.weeks[d.summary.first_week_above_zero_after_gap - 1];
        const title = lines("s-title serif", ["NEXT " + d.weeks.length, "WEEKS"], { x: 96, y: 100 });
        const sentence = txt("s-lead serif", "Cash goes " + F.inrLakh(-low.amount) + " short in the week of " + F.dayMonthLong(lowWeek.start) + ".", { x: 680, y: 96, w: 1144 });
        const subtitle = txt("s-read", d.meta.distributor + " · as of " + F.longDate(d.meta.as_of), { x: 680, y: 246 });
        const ch = chartAt(d, CHART_BOX);
        const lowPt = ch.points[low.week - 1];
        lowPt.classList.add("is-low");
        // The card sits in the empty area below zero, right of the dip (the line is above zero there).
        const card = critical(place(el("div", { cls: "sf-card" },
          el("div", { cls: "shortfall-tag" }, art.alertMark(28), el("span", { text: "Shortfall · week of " + lowWeek.label })),
          el("div", { cls: "sf-num num", text: F.inr(low.amount) })), { x: 770, y: 466 }));
        const chips = [
          chip("Lowest", F.inr(low.amount), { short: true, pos: { x: 96, y: 700 } }),
          chip("Weeks below zero", String(d.summary.weeks_below_zero), { cls: "chip-sm" }),
          chip("Back above zero", "WK " + F.pad2(backWeek.n) + " · " + backWeek.label, { cls: "chip-sm" }),
        ];
        // Below the chart only the two side columns are free: the speaker band is x 480-1440 from y 670.
        root.append(title, sentence, subtitle, ch.root, card, chips[0], chipColumn(chips.slice(1), CHIP_COL_R));

        const DRAW = 1.8, EASE = "power2.inOut";
        reveal(tl, title, 0);
        fromUp(tl, sentence, 0.3, { y: 0 });
        tl.fromTo(sentence, { x: 30 }, { x: 0, duration: 0.6, ease: "expo.out" }, 0.3);
        fadeIn(tl, subtitle, 0.5, 0.3);
        fadeIn(tl, [ch.grid, ch.axisLabels, ch.zeroLine], 0.5, 0.4);
        tl.fromTo(ch.weekLabels.children, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.25, stagger: 0.03, ease: "expo.out" }, 0.6);
        tl.addLabel("draw", 1.0);
        tl.fromTo(ch.line, { drawSVG: "0%" }, { drawSVG: "100%", duration: DRAW, ease: EASE }, "draw");
        tl.fromTo(ch.revealRect, { scaleX: 0 }, { scaleX: 1, transformOrigin: "0 0", duration: DRAW, ease: EASE }, "draw");
        ch.points.forEach((pt, i) => {
          const t = fx.timeAtProgress(EASE, DRAW, ch.lengthFraction(i));
          tl.fromTo(pt, { scale: 0, transformOrigin: "50% 50%" }, { scale: 1, duration: 0.3, ease: "back.out(2)" }, "draw+=" + t);
        });
        const tLow = fx.timeAtProgress(EASE, DRAW, ch.lengthFraction(low.week - 1));
        tl.fromTo(card, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: "expo.out" }, "draw+=" + (tLow + 0.2));
        chips.forEach((c, i) => fromUp(tl, c, "draw+=" + (DRAW + 0.3 + i * 0.12), { y: 18, d: 0.4 }));
        return { idle() { gsap.to(lowPt, { scale: 1.18, transformOrigin: "50% 50%", duration: 1.2, ease: "sine.inOut", repeat: -1, yoyo: true }); } };
      },
    },
    { // 5 · Money owed
      readout: (d) => d.claims.length + " OPEN CLAIMS",
      build({ d, root, tl }) {
        const head = lines("s-title serif", ["SUPPLIERS OWE YOU"], { x: 96, y: 100 });
        const counter = critical(place(el("div", { cls: "counter num" }), { x: 1360, y: 96, w: 464 }));
        const caption = txt("s-read", "Ranked by amount, then oldest first. Every claim shows its bills.", { x: 96, y: 212 });
        const table = critical(place(el("div", { cls: "ldg", attrs: { role: "table", "aria-label": "Open claims, ranked" } }), { x: 96, y: 258, w: 1728 }));
        const headRow = el("div", { cls: "ldg-row ldg-head", attrs: { role: "row" } },
          ["#", "Supplier", "Reason · Bills", "Days pending", "Amount", ""].map((t) => el("span", { text: t, attrs: { role: "columnheader" } })));
        table.append(headRow);
        const cells = (c, withTag) => [
          el("span", { cls: "ldg-c num", text: F.pad2(c.rank), attrs: { role: "cell" } }),
          el("span", { cls: "ldg-c sup", text: c.supplier, attrs: { role: "cell" } }),
          el("span", { cls: "ldg-c why", attrs: { role: "cell" } }, el("span", { cls: "why-t", text: c.reason }), el("span", { cls: "bills num", text: c.bills.join(", ") })),
          el("span", { cls: "ldg-c num r", text: c.days_pending + " days", attrs: { role: "cell" } }),
          el("span", { cls: "ldg-c num r amt", text: F.inr(c.amount), attrs: { role: "cell" } }),
          el("span", { cls: "ldg-c tagc", attrs: { role: "cell" } }, withTag ? el("span", { cls: "claim-tag", text: "Claim first" }) : null),
        ];
        const overs = [], tags = [];
        const rows = d.claims.map((c) => {
          const base = el("div", { cls: "ldg-row", attrs: { role: "row" } }, cells(c, c.top3));
          const wrap = el("div", { cls: "ldg-wrap" }, base);
          if (c.top3) {
            const over = el("div", { cls: "ldg-row is-over", attrs: { "aria-hidden": "true" } }, cells(c, false));
            wrap.append(over);
            overs.push(over);
            tags.push(base.querySelector(".claim-tag"));
          }
          table.append(wrap);
          return wrap;
        });
        const foot = txt("s-foot", "Suppliers and bills are fictional.", { x: 96, y: 700, w: 380 });
        root.append(head, counter, caption, table, foot);

        reveal(tl, head, 0);
        fx.countUp(tl, counter, d.totals.owed, 0.3, 1.4);
        fadeIn(tl, caption, 0.6, 0.3);
        fadeIn(tl, headRow, 0.8, 0.2);
        tl.fromTo(rows, { autoAlpha: 0, x: -24 }, { autoAlpha: 1, x: 0, duration: 0.4, ease: "expo.out", stagger: 0.08 }, 0.9);
        tl.fromTo(overs, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, ease: "power1.out", stagger: 0.12 }, 1.9);
        tags.forEach((t, i) => stampIn(tl, t, 2.2 + i * 0.15, -2));
        fadeIn(tl, foot, 2.8, 0.3);
        return {};
      },
    },
    { // 6 · What-if. The line morphs between the two precomputed series; JS does no money maths.
      readout: () => "WHAT-IF · TOP 3 PAID",
      build({ d, root, tl }) {
        const s = d.summary;
        const head = lines("s-title serif", ["WHAT IF THE TOP 3 PAY?"], { x: 96, y: 100 });
        const honest = txt("s-body", "It doesn't fix everything. It shows which " + F.inr(d.totals.top3) + " to chase first.", { x: 96, y: 222, w: 1400 });
        const ch = chartAt(d, CHART_BOX);
        ch.points[s.lowest.week - 1].classList.add("is-low");
        const arrowV = (a, b) => el("span", { cls: "chip-value" }, el("span", { text: a }), art.arrow(40, 24, P.forest, 3.5), el("span", { text: b }));
        const gapVal = el("span", { cls: "chip-value is-col", attrs: { "aria-label": F.inr(s.lowest.amount) + " to " + F.inr(s.lowest_if_top3.amount) } },
          el("span", { text: F.inr(s.lowest.amount) }), el("span", { cls: "arrow-inline" }, art.arrow(40, 24, P.forest, 3.5), el("span", { text: F.inr(s.lowest_if_top3.amount) })));
        const chips = [
          chip("Gap", gapVal, { short: true, cls: "chip-sm", pos: { x: 96, y: 692 } }),
          chip("Weeks below zero", arrowV(String(s.weeks_below_zero), String(s.weeks_below_zero_if_top3)), { mint: true }),
          chip("Back from 3 claims", "+" + F.inr(d.totals.top3), { mint: true }),
        ];
        root.append(head, honest, ch.root, chips[0], chipColumn(chips.slice(1), CHIP_COL_R));
        const vals = ch.now.slice();
        const morph = { t: 0 };
        reveal(tl, head, 0);
        fadeIn(tl, ch.root, 0.1, 0.4);
        tl.addLabel("ghost", 0.8);
        ch.setGhost(ch.now);
        fadeIn(tl, ch.ghost, "ghost", 0.3);
        tl.fromTo(morph, { t: 0 }, {
          t: 1, duration: 1.2, ease: "power2.inOut",
          onUpdate() {
            for (let i = 0; i < vals.length; i++) vals[i] = morph.t >= 1 ? ch.top3[i] : ch.now[i] + (ch.top3[i] - ch.now[i]) * morph.t;
            ch.setValues(vals);
          },
        }, "ghost+=0.4");
        chips.forEach((c, i) => fromUp(tl, c, "ghost+=" + (1.7 + i * 0.15), { y: 18, d: 0.4 }));
        tl.fromTo(honest, { autoAlpha: 0, x: 30 }, { autoAlpha: 1, x: 0, duration: 0.5, ease: "expo.out" }, "ghost+=2.4");
        return {};
      },
    },
    { // 7 · The claim message: the rank-1 message from demo.json types on, then Copy is pressed.
      readout: (d) => "DRAFT 01 · " + d.claims[0].supplier.toUpperCase(),
      build({ d, root, tl }) {
        const c = d.claims[0];
        const head = lines("s-title serif", ["DRAFTED. NOT SENT."], { x: 96, y: 100 });
        const typed = el("span");
        const caret = el("span", { cls: "caret", attrs: { "aria-hidden": "true" } });
        const rest = el("span", { cls: "rest", attrs: { "aria-hidden": "true" } });
        const letter = critical(place(el("div", { cls: "letter" },
          el("div", { cls: "letter-bar" }, el("span", { text: "DRAFT_01.TXT · " + c.supplier }), el("span", { text: "DRAFT" })),
          el("div", { cls: "letter-body", attrs: { "aria-label": c.message } }, typed, caret, rest)), { x: 96, y: 222, w: 1220 }));
        const copyLabel = el("span", { text: "Copy" });
        const tick = art.check(30, P.mint);
        tick.style.display = "none";
        const btn = critical(place(el("div", { cls: "btn-stage", attrs: { "aria-hidden": "true" } }, tick, copyLabel), { x: 1360, y: 548 }));
        const stamp = critical(place(el("div", { cls: "stamp" }, el("span", { text: "The owner hits send." }), el("span", { cls: "c-mint", text: "Not us." })), { x: 1360, y: 262 }));
        root.append(head, letter, btn, stamp);

        reveal(tl, head, 0);
        fromUp(tl, letter, 0.25, { y: 30 });
        fx.typeOn(tl, typed, c.message, 0.7, CFG.typeCharsPerSec, rest);
        tl.addLabel("copy", ">+0.3");
        tl.fromTo(btn, { scale: 1 }, { scale: 0.96, duration: 0.08, ease: "power1.in" }, "copy");
        tl.to(btn, { scale: 1, duration: 0.2, ease: "back.out(3)" }, "copy+=0.08");
        fx.toggleAt(tl, "copy+=0.08", () => {
          copyLabel.textContent = "Copied"; tick.style.display = "block"; btn.classList.add("is-done"); caret.style.visibility = "hidden";
        }, () => {
          copyLabel.textContent = "Copy"; tick.style.display = "none"; btn.classList.remove("is-done"); caret.style.visibility = "visible";
        });
        stampIn(tl, stamp, "copy+=0.5", 4);
        return {};
      },
    },
    { // 8 · How it stays honest
      readout: () => "READ-ONLY · NO MONEY MOVES",
      build({ root, tl }) {
        const slams = [["01", "CODE DOES THE MATHS."], ["02", "AI READS THE PDFs."], ["03", "THE OWNER DECIDES."]].map(([i, t], k) =>
          critical(place(el("div", { cls: "slam" }, el("span", { cls: "slam-i", text: i }),
            el("span", { cls: "ln" }, el("span", { cls: "ln-in slam-t serif" + (k === 2 ? " c-mint is-italic" : ""), text: t }))), { x: 96, y: 96 + k * 124 })));
        const tagRow = critical(place(el("div", { cls: "tags" },
          ["Read-only", "No money moves", "Nothing sent without the owner", "AI text checked against the numbers"].map((t) =>
            el("span", { cls: "tag" }, art.check(28, P.mint), el("span", { text: t })))), { x: 96, y: 500, w: 1500 }));
        root.append(...slams, tagRow);
        slams.forEach((ln, k) => {
          const at = k * 0.7;
          fadeIn(tl, ln.firstChild, at, 0.2);
          tl.fromTo(ln.querySelector(".ln-in"), { yPercent: 110 }, { yPercent: 0, duration: 0.8, ease: "expo.out" }, at + 0.05);
        });
        fromUp(tl, tagRow.children, 2.4, { y: 18, s: 0.15, d: 0.4 });
        return {};
      },
    },
    { // 9 · Outro
      readout: () => "SEE THE GAP · CLAIM THE CASH",
      build({ d, root, tl }) {
        const word = lines("s-hero serif", ["GapCast"], { x: 96, y: 120 });
        word.setAttribute("aria-label", "GapCast");
        const rule = place(el("div", { cls: "rule-ember", attrs: { "aria-hidden": "true" } }), { x: 96, y: 392, w: 200 });
        const tag = txt("s-sub", "SEE THE GAP. CLAIM THE CASH.", { x: 96, y: 420 });
        const built = txt("s-body", "Built for India's FMCG distributors.", { x: 96, y: 492 });
        const parts = [tag, built];
        if (CFG.teamLine) parts.push(txt("s-body c-dim", CFG.teamLine, { x: 96, y: 544 }));
        const foot = txt("s-foot", "Prototype on fictional data. Not legal, tax or financial advice.", { x: 96, y: 612 });
        parts.push(foot);
        const stack = cartonStack(d, { x: 1310, y: 254, w: 514, h: 412 });
        root.append(word, rule, ...parts, stack.wrap);
        reveal(tl, word, 0);
        tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, transformOrigin: "0 50%", duration: 0.6, ease: "expo.out" }, 0.5);
        fromUp(tl, parts, 0.7, { y: 18, s: 0.2, d: 0.45 });
        fadeIn(tl, stack.boxes, 0.6, 0.4);
        stack.cartons.forEach((c, i) => {
          const o = { p: 0 };
          tl.fromTo(o, { p: 0 }, { p: 1, duration: 0.6, ease: "power3.out", onUpdate: () => c.setOpen(o.p) }, 1.2 + i * 0.15);
        });
        return {};
      },
    },
  ];
  GC.SCENES = SCENES;

  // ---------------------------------------------------------------- persistent layer, HUD, guides
  const TICKER = ["See the gap", "Claim the cash", "13-week cash forecast", "Money suppliers owe you", "Code does the maths", "The owner decides", "Demo · fictional data"];

  function buildPersist(d, layer) {
    const logo = el("div", { cls: "p-logo p-dim" }, el("span", { cls: "w", text: "GapCast" }), el("span", { cls: "v", text: "v0.1" }));
    const vertical = el("div", { cls: "p-vertical p-dim", text: d.weeks.length + "-WEEK CASH FORECAST // MONEY SUPPLIERS OWE" });
    const readout = el("div", { cls: "p-readout p-dim" });
    const fict = el("div", { cls: "p-fict p-dim" }, art.barcode("ALL NAMES & NUMBERS FICTIONAL", 150, 24, P.paper), el("span", { text: "ALL NAMES & NUMBERS FICTIONAL" }));
    const crosses = ["tl", "tr", "bl", "br"].map((c) => el("div", { cls: "p-cross " + c }, art.crosshair(32, P.paper)));
    const run = () => el("div", { cls: "belt-run" }, TICKER.map((t) => [el("span", { text: t.replace("13-week", d.weeks.length + "-week") }), el("i", { cls: "dot" })]));
    const track = el("div", { cls: "belt-track" }, run(), run());
    const ticker = el("div", { cls: "belt" }, track);
    layer.append(logo, vertical, readout, fict, ...crosses, ticker);
    return {
      track,
      setReadout(text) { readout.textContent = "AS OF " + F.dotDate(d.meta.as_of) + " · " + text + " · " + d.meta.distributor.toUpperCase(); },
    };
  }

  function buildHud(hud) {
    const bar = el("div", { cls: "hud-bar" });
    const count = el("span");
    const motion = el("span", { cls: "hud-motion" });
    const text = el("div", { cls: "hud-text" }, count, motion);
    const note = el("div", { cls: "hud-note", text: "WAKE LOCK OFF: SET SCREEN SLEEP TO NEVER" });
    note.hidden = true;
    hud.append(bar, text, note);
    return { bar, count, motion, note };
  }

  function buildGuides(g) {
    const m = Math.round(CFG.margin * W);
    const b = CFG.speakerBand;
    g.append(
      place(el("div", { cls: "g-margin" }), { x: m, y: m, w: W - 2 * m, h: H - 2 * m }),
      place(el("div", { cls: "g-band" }), { x: b.x0 * W, y: b.y0 * H, w: (b.x1 - b.x0) * W, h: (b.y1 - b.y0) * H }),
      place(el("div", { cls: "g-label", text: "SPEAKER BAND · ONLY TICKER AND TEXTURE HERE" }), { x: b.x0 * W + 16, y: b.y0 * H + 16 }),
      place(el("div", { cls: "g-label", text: "96 PX PROJECTOR MARGIN" }), { x: m + 12, y: m + 12 }));
  }

  // ---------------------------------------------------------------- the player
  GC.createStage = function createStage({ d, params }) {
    const html = document.documentElement;
    const scenesEl = document.getElementById("scenes");
    const wipe = document.getElementById("wipe");
    const persist = buildPersist(d, document.getElementById("persist"));
    const hud = buildHud(document.getElementById("hud"));
    buildGuides(document.getElementById("guides"));
    const panel = el("div", { cls: "wipe-panel" });
    const slices = [0, 1].map(() => el("div", { cls: "glitch-slice" }));
    wipe.append(panel, ...slices);

    const still = params.still;
    html.classList.toggle("is-still", still);
    // The ticker scrolls by CSS (compositor thread), 60 px/s; one run is half the track, so the loop is seamless.
    persist.track.style.setProperty("--belt-dur", (persist.track.firstChild.offsetWidth / 60).toFixed(2) + "s");
    let auto = params.auto, cur = null, busy = false, autoCall = null, pre = null, preCall = null, started = false;
    const listeners = new Set();
    const motionOn = () => GC.motion.on;

    function setHud(i) {
      hud.count.textContent = F.pad2(i) + "/" + F.pad2(SCENES.length) + " · " + (auto ? "AUTO" : "MANUAL");
      hud.motion.textContent = motionOn() ? "MOTION ON" : "MOTION OFF";
      const sx = i / SCENES.length;
      if (!motionOn() || still) gsap.set(hud.bar, { scaleX: sx });
      else gsap.to(hud.bar, { scaleX: sx, duration: 0.4, ease: "power2.out" });
      html.dataset.auto = auto ? "1" : "0";
      listeners.forEach((fn) => fn());
    }

    function mount(i) {
      const scene = SCENES[i - 1];
      const root = el("div", { cls: "scene", data: { scene: i } });
      scenesEl.append(root);
      const tl = gsap.timeline({ paused: true });
      let api = {};
      const t0 = performance.now();
      const ctx = gsap.context(() => { api = scene.build({ d, root, tl }) || {}; });
      performance.measure("gapcast:build:" + i, { start: t0, end: performance.now() });
      return { i, root, tl, ctx, idle: api.idle, idleCtx: null };
    }
    function stopIdle(m) { if (m && m.idleCtx) { m.idleCtx.revert(); m.idleCtx = null; } } // idle tweens only: no SplitText inside
    function unmount(m) { stopIdle(m); m.tl.kill(); m.ctx.kill(); m.root.remove(); }
    function startIdle(m) {
      if (m.idleCtx || still || !motionOn() || !m.idle || m !== cur) return;
      m.idleCtx = gsap.context(() => m.idle());
    }
    function finish(m) { m.tl.progress(1).pause(); startIdle(m); schedulePre(m, 0.05); }
    function play(m) {
      if (still || !motionOn()) { finish(m); return; }
      m.tl.eventCallback("onComplete", () => { startIdle(m); schedulePre(m, 0.4); });
      m.tl.play(0);
    }
    const nextIndex = (i) => (i < SCENES.length ? i + 1 : auto ? 1 : 0);
    // Pre-build: once a scene has entered, build the next one hidden, so a transition never has to build one.
    function schedulePre(m, delay) {
      if (preCall) { preCall.kill(); preCall = null; }
      if (still) return;
      preCall = gsap.delayedCall(delay === undefined ? 0.4 : delay, () => {
        preCall = null;
        if (m !== cur) return;
        const j = nextIndex(m.i);
        if (!j || (pre && pre.i === j)) return;
        if (pre) unmount(pre);
        pre = mount(j);
        pre.root.style.visibility = "hidden";
      });
    }
    function take(i) {
      if (pre && pre.i === i) { const m = pre; pre = null; m.root.style.visibility = ""; return m; }
      if (pre) { unmount(pre); pre = null; }
      return mount(i);
    }
    function scheduleAuto(i) {
      if (i === undefined) i = cur ? cur.i : 0;
      if (autoCall) { autoCall.kill(); autoCall = null; }
      if (!auto || !i) return;
      autoCall = gsap.delayedCall(CFG.durations[i - 1], () => {
        autoCall = null;
        if (i < SCENES.length) show(i + 1, "play"); else show(1, "play", true);
      });
    }
    function announce(i) {
      html.dataset.scene = String(i);
      setHud(i);
      persist.setReadout(SCENES[i - 1].readout(d));
    }

    function show(i, how, glitch) {
      if (busy) return;
      if (preCall) { preCall.kill(); preCall = null; }
      const prev = cur;
      announce(i);
      const swap = () => {
        if (prev) unmount(prev);
        cur = take(i);
        if (how === "play") play(cur); else finish(cur);
        html.dataset.ready = "1";
      };
      if (!prev || still) { swap(); scheduleAuto(i); return; }
      busy = true;
      const done = () => { busy = false; };
      if (!motionOn()) {
        // Motion off: a 0.2 s opacity crossfade to the finished state. Nothing moves.
        const old = prev;
        stopIdle(old);
        cur = take(i);
        finish(cur);
        gsap.fromTo(cur.root, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: "none" });
        gsap.to(old.root, { autoAlpha: 0, duration: 0.2, ease: "none", onComplete: () => { unmount(old); done(); } });
      } else if (glitch) {
        // 9 -> 1 in auto: a hard cut hidden by two slate slices for a few frames. Never a white flash.
        const t = gsap.timeline({ onComplete: done });
        t.set(wipe, { autoAlpha: 1 });
        t.set(slices, { autoAlpha: 1, y: (k) => [260, 620][k], height: (k) => [110, 70][k], x: (k) => [-30, 24][k] });
        t.add(swap);
        t.set(slices, { autoAlpha: 0 }, "+=0.08");
        t.set(wipe, { autoAlpha: 0 });
      } else {
        // A slate panel with an ember edge sweeps left to right; the scenes swap while it covers the frame.
        const t = gsap.timeline({ onComplete: done });
        const half = CFG.transitionSec / 2;
        t.set(wipe, { autoAlpha: 1 });
        t.fromTo(panel, { xPercent: -102 }, { xPercent: 0, duration: half, ease: "power3.in" });
        t.add(swap);
        t.to(panel, { xPercent: 102, duration: half, ease: "power3.out" });
        t.set(wipe, { autoAlpha: 0 });
      }
      scheduleAuto(i);
    }

    // M key: motion off finishes the entrance and stops idle loops at once; on restarts the idle loop.
    GC.motion.onChange((on) => {
      if (cur) {
        if (!on) { if (cur.tl.progress() < 1) cur.tl.progress(1).pause(); stopIdle(cur); }
        else startIdle(cur);
        setHud(cur.i);
      }
    });

    return {
      start() {
        if (started) return;
        started = true;
        gsap.set(slices, { autoAlpha: 0 });
        show(params.scene, still ? "finished" : "play");
      },
      next() {
        if (busy || !cur) return;
        if (cur.tl.progress() < 1) { finish(cur); return; } // the first press completes the entrance
        if (cur.i < SCENES.length) show(cur.i + 1, "play");
        else if (auto) show(1, "play", true);
      },
      prev() { if (busy || !cur || cur.i <= 1) return; show(cur.i - 1, "finished"); },
      jump(i) {
        if (busy || !cur) return;
        if (i === cur.i) { finish(cur); return; }
        show(i, "finished");
      },
      restart() { if (busy || !cur) return; show(1, "play"); },
      toggleAuto() {
        auto = !auto;
        if (cur) { setHud(cur.i); schedulePre(cur); } // at scene 9 the next scene depends on auto
        scheduleAuto();
      },
      pauseAuto(paused) { if (!autoCall) return; if (paused) autoCall.pause(); else autoCall.resume(); },
      wakeNote(on) { hud.note.hidden = !on; },
      onChange(fn) { listeners.add(fn); },
      get auto() { return auto; },
      get scene() { return cur ? cur.i : 0; },
      get count() { return SCENES.length; },
    };
  };
})();
