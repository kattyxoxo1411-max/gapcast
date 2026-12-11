// Dashboard mode: one interactive screen for Q&A. JS does no money maths: it switches between precomputed values.
import { createChart } from "./chart.js";
import { critical, el, place } from "./dom.js";
import { inr, longDate, pad2 } from "./format.js";
import { check, windowControls } from "./icons.js";
import { buildFiles } from "./scenes/03-files.js";

const { gsap } = window;

function stats(d, top3) {
  const s = d.summary;
  const lowest = top3 ? s.lowest_if_top3 : s.lowest;
  const back = d.weeks[(top3 ? s.first_week_above_zero_after_gap_if_top3 : s.first_week_above_zero_after_gap) - 1];
  return {
    lowest: inr(lowest.amount),
    below: String(top3 ? s.weeks_below_zero_if_top3 : s.weeks_below_zero),
    back: `WK ${pad2(back.n)} · ${back.label}`,
  };
}

function stackChip(label, id, neg) {
  const value = el("span", { cls: "chip-value", attrs: { id } });
  return critical(el("div", { cls: `chip is-dash is-stack${neg ? " is-neg" : ""}` }, el("span", { cls: "chip-label", text: label }), value));
}

function weeksTable(d) {
  const th = (t) => el("th", { text: t, attrs: { scope: "col" } });
  return el("table", { cls: "vh" },
    el("caption", { text: `Cash forecast, ${d.weeks.length} weeks from ${longDate(d.meta.as_of)} (fictional)` }),
    el("thead", {}, el("tr", {}, th("Week of"), th("Cash in"), th("Cash out"), th("Closing cash"), th("Closing if top 3 claims paid"))),
    el("tbody", {}, ...d.weeks.map((w) => el("tr", {},
      el("th", { text: w.label, attrs: { scope: "row" } }), el("td", { text: inr(w.cash_in) }), el("td", { text: inr(w.cash_out) }),
      el("td", { text: inr(w.closing) }), el("td", { text: inr(w.closing_if_top3) })))));
}

// The hidden attribute, not the .hidden property: SVG elements (the chart) have no .hidden property.
function showAll(nodes, on) {
  nodes.forEach((n) => n.toggleAttribute("hidden", !on));
}

export function createDashboard({ d, reducedMotion }) {
  const html = document.documentElement;
  const host = document.getElementById("dashboard");
  let built = false;
  let loaded = false;
  let top3 = false;
  let chart = null;
  let morph = null;
  let ui = {};

  function build() {
    built = true;
    const word = critical(place(el("div", { cls: "d-word", text: "GAPCAST" }), { x: 96, y: 104 }));
    const meta = critical(place(el("div", { cls: "d-meta", text: `${d.meta.distributor} · as of ${longDate(d.meta.as_of)}` }), { x: 96, y: 166 }));
    const load = el("button", { cls: "btn d-btn", text: "Load demo files", attrs: { type: "button", id: "load-demo" } });
    const loadWrap = critical(place(el("div", {}, load), { r: 96, y: 96 }));
    const sticker = critical(place(el("div", { cls: "sticker d-sticker", text: "DEMO · FICTIONAL DISTRIBUTOR · NOT REAL DATA" }), { r: 100, y: 168 }));

    const empty = critical(place(el("div", { cls: "d-empty" },
      el("div", { cls: "d-empty-title", text: "No files loaded yet." }),
      el("div", { cls: "d-empty-sub", text: "Press LOAD DEMO FILES to read the three fictional demo files. Nothing is uploaded." })), { x: 96, y: 300, w: 1300 }));

    // Toggle: NOW | IF TOP 3 PAID (two real buttons, aria-pressed).
    const togNow = el("button", { cls: "seg", text: "Now", attrs: { type: "button", id: "tog-now", "aria-pressed": "true" } });
    const togTop = el("button", { cls: "seg", text: "If top 3 paid", attrs: { type: "button", id: "tog-top3", "aria-pressed": "false" } });
    const thumb = el("span", { cls: "seg-thumb", attrs: { "aria-hidden": "true" } });
    const toggle = critical(place(el("div", { cls: "seg-group", attrs: { role: "group", "aria-label": "Chart line" } }, thumb, togNow, togTop), { x: 96, y: 232 }));

    chart = createChart(d, { x: 96, y: 304, w: 1071, h: 364, labelSize: 22, axisW: 108, labelH: 42, weekStep: 2 });
    chart.points[d.summary.lowest.week - 1].classList.add("is-low");
    chart.root.setAttribute("aria-hidden", "true");
    const table = weeksTable(d);

    // Below the chart only the side columns are used (the speaker band stays clear).
    const chips = place(el("div", { cls: "d-chips" },
      stackChip("Lowest", "st-lowest", true), stackChip("Weeks below zero", "st-below", false)), { x: 96, y: 688 });

    // Claims list (right 38%).
    const listHead = critical(place(el("div", { cls: "d-list-head" },
      el("span", { text: "Money suppliers owe" }), el("span", { cls: "d-owed", text: inr(d.totals.owed) })), { x: 1191, y: 236, w: 633 }));
    const rows = d.claims.map((c) => el("button", {
      cls: `d-claim${c.top3 ? " is-top" : ""}`,
      attrs: { type: "button", "aria-label": `${c.supplier}, ${c.reason}, ${inr(c.amount)}${c.top3 ? ", claim first" : ""}. Open drafted message.` },
      data: { claim: c.rank },
    },
    el("span", { cls: "d-rank", text: pad2(c.rank) }),
    el("span", { cls: "d-sup", text: c.supplier }),
    el("span", { cls: "d-amt", text: inr(c.amount) }),
    el("span", { cls: "d-why", text: c.reason })));
    const list = critical(place(el("div", { cls: "d-list" }, ...rows), { x: 1191, y: 282, w: 633 }));
    const top3Note = place(el("div", { cls: "d-chips" },
      stackChip("Back above zero", "st-back", false),
      critical(el("div", { cls: "chip is-dash is-stack" }, el("span", { cls: "chip-label", text: "Top 3 claims" }), el("span", { cls: "chip-value", text: inr(d.totals.top3) })))), { r: 96, y: 688 });

    // Message panel: a Y2K window over the toggle and chart, ending above the speaker band.
    const msgTitle = el("span");
    const msgText = el("pre", { cls: "d-msg", attrs: { id: "msg-text", tabindex: "-1" } });
    const copyLabel = el("span", { text: "Copy" });
    const tick = check(24, "#0A0A0A");
    tick.style.display = "none";
    const copyBtn = el("button", { cls: "btn d-btn", attrs: { type: "button", id: "copy-msg" } }, tick, copyLabel);
    const closeBtn = el("button", { cls: "btn is-ghost d-btn", text: "Close", attrs: { type: "button", id: "close-msg" } });
    const hint = el("span", { cls: "d-hint", attrs: { role: "status" } });
    const panel = critical(place(el("div", { cls: "win d-panel", attrs: { role: "dialog", "aria-label": "Drafted claim message" } },
      el("div", { cls: "win-bar" }, msgTitle, windowControls()),
      el("div", { cls: "win-body" }, msgText, el("div", { cls: "d-actions" }, hint, closeBtn, copyBtn))), { x: 96, y: 232, w: 1071 }));
    // At least as tall as the toggle + chart (to y 660; the 8 px shadow ends on the chart's bottom edge at 668),
    // so no axis label shows under the window.
    panel.style.minHeight = "428px";
    panel.hidden = true;

    const loader = place(el("div", { cls: "d-loader", attrs: { "aria-hidden": "true" } }), { x: 0, y: 220, w: 1920, h: 860 });
    loader.hidden = true;

    const dataEls = [toggle, chart.root, chips, listHead, list, top3Note];
    showAll(dataEls, false);
    host.append(word, meta, loadWrap, sticker, empty, toggle, chart.root, table, chips, listHead, list, top3Note, panel, loader);
    ui = { load, empty, toggle, chartRoot: chart.root, togNow, togTop, thumb, dataEls, rows, panel, msgTitle, msgText, copyBtn, copyLabel, tick, closeBtn, hint, loader };

    setStats(false);
    load.addEventListener("click", loadDemo);
    togNow.addEventListener("click", () => setTop3(false));
    togTop.addEventListener("click", () => setTop3(true));
    rows.forEach((r) => r.addEventListener("click", () => openMessage(Number(r.dataset.claim))));
    copyBtn.addEventListener("click", copyMessage);
    closeBtn.addEventListener("click", closeMessage);
  }

  function setStats(on) {
    const s = stats(d, on);
    document.getElementById("st-lowest").textContent = s.lowest;
    document.getElementById("st-below").textContent = s.below;
    document.getElementById("st-back").textContent = s.back;
  }

  function setTop3(on) {
    if (on === top3) return;
    top3 = on;
    ui.togNow.setAttribute("aria-pressed", String(!on));
    ui.togTop.setAttribute("aria-pressed", String(on));
    ui.thumb.classList.toggle("is-right", on);
    setStats(on);
    chart.setGhost(on ? chart.now : null);
    if (morph) morph.kill();
    const from = chart.now.map((v, i) => (on ? v : chart.top3[i]));
    const to = on ? chart.top3 : chart.now;
    if (reducedMotion()) { chart.setValues(to); return; }
    const vals = from.slice();
    const o = { t: 0 };
    morph = gsap.to(o, {
      t: 1, duration: 0.5, ease: "power2.inOut",
      onUpdate() {
        for (let i = 0; i < vals.length; i++) vals[i] = o.t >= 1 ? to[i] : from[i] + (to[i] - from[i]) * o.t;
        chart.setValues(vals);
      },
    });
  }

  function openMessage(rank) {
    const c = d.claims[rank - 1];
    ui.rows.forEach((r) => r.classList.toggle("is-open", Number(r.dataset.claim) === rank));
    ui.msgTitle.textContent = `DRAFT_${pad2(rank)}.TXT · ${c.supplier}`;
    ui.msgText.textContent = c.message;
    resetCopy();
    const wasHidden = ui.panel.hidden;
    ui.panel.hidden = false;
    // The panel covers the toggle and chart: make them inert so Tab and screen readers skip them.
    ui.toggle.inert = true;
    ui.chartRoot.setAttribute("inert", "");
    ui.copyBtn.focus();
    if (wasHidden && !reducedMotion()) gsap.fromTo(ui.panel, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.2, ease: "expo.out" });
  }

  function closeMessage() {
    const open = ui.rows.find((r) => r.classList.contains("is-open"));
    ui.panel.hidden = true;
    ui.toggle.inert = false;
    ui.chartRoot.removeAttribute("inert");
    ui.rows.forEach((r) => r.classList.remove("is-open"));
    if (open) open.focus();
  }

  function resetCopy() {
    ui.copyLabel.textContent = "Copy";
    ui.tick.style.display = "none";
    ui.hint.textContent = "";
  }

  async function copyMessage() {
    const text = ui.msgText.textContent;
    try {
      if (!navigator.clipboard || !window.isSecureContext) throw new Error("no clipboard");
      await navigator.clipboard.writeText(text);
      ui.copyLabel.textContent = "Copied";
      ui.tick.style.display = "block";
      ui.hint.textContent = "Copied. Paste it into WhatsApp or email yourself.";
    } catch {
      // Fallback: select the text so the owner can copy it by hand.
      const range = document.createRange();
      range.selectNodeContents(ui.msgText);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      ui.hint.textContent = "Press Ctrl+C";
    }
  }

  function reveal() {
    loaded = true;
    ui.loader.hidden = true;
    ui.loader.replaceChildren();
    ui.empty.hidden = true;
    showAll(ui.dataEls, true);
    html.dataset.dash = "loaded";
    if (!reducedMotion()) {
      // Opacity, not autoAlpha: rows stay focusable while they fade in, so Tab never skips them.
      gsap.fromTo(ui.dataEls, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.3, ease: "expo.out", stagger: 0.05 });
    }
  }

  let loadTl = null;
  function loadDemo() {
    if (loadTl) return;
    ui.panel.hidden = true;
    ui.empty.hidden = true;
    showAll(ui.dataEls, false);
    delete html.dataset.dash;
    if (reducedMotion()) { reveal(); return; }
    // A 3-second compressed version of scene 3. Nothing is uploaded: it replays the demo files.
    ui.loader.hidden = false;
    loadTl = gsap.timeline({ paused: true });
    const ctx = gsap.context(() => buildFiles({ d, root: ui.loader, tl: loadTl, speed: 1.9, withHeadline: false, origin: { x: 0, y: -220 } }));
    loadTl.eventCallback("onComplete", () => {
      gsap.delayedCall(0.25, () => {
        loadTl.kill();
        ctx.kill();
        loadTl = null;
        reveal();
      });
    });
    loadTl.play(0);
  }

  return {
    open() {
      if (!built) build();
      host.hidden = false;
      html.dataset.mode = "dashboard";
      document.body.classList.remove("cursor-hidden");
    },
    close() {
      host.hidden = true;
      html.dataset.mode = "stage";
    },
    /** Escape closes the open message first; returns true if it did. */
    dismiss() {
      if (!built || ui.panel.hidden) return false;
      closeMessage();
      return true;
    },
    get loaded() { return loaded; },
  };
}
