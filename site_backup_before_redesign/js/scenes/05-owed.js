// Scene 5: Money owed.
import { critical, el, place } from "../dom.js";
import { countUp } from "../fx.js";
import { inr, pad2 } from "../format.js";
import { star } from "../icons.js";
import { txt } from "./kit.js";

export default {
  readout: (d) => `${d.claims.length} OPEN CLAIMS`,
  build({ d, root, tl }) {
    const head = txt("headline is-upper s-h2", "SUPPLIERS OWE YOU", { x: 96, y: 96 });
    const counter = critical(place(el("div", { cls: "counter" }), { x: 1360, y: 96, w: 464 }));
    const caption = txt("read c-dim", "Ranked by amount, then oldest first. Every claim shows its bills.", { x: 96, y: 206 });

    const table = place(el("div", { attrs: { role: "table", "aria-label": "Open claims, ranked" } }), { x: 96, y: 254, w: 1500 });
    const head2 = el("div", { cls: "claims claims-head", attrs: { role: "row" } },
      ...["#", "Supplier", "Reason", "Bills", "Days pending", "Amount"].map((h) => el("span", { text: h, attrs: { role: "columnheader" } })));
    table.append(head2);
    const cells = (c) => [
      el("span", { text: pad2(c.rank), attrs: { role: "cell" } }),
      el("span", { text: c.supplier, attrs: { role: "cell" } }),
      el("span", { text: c.reason, attrs: { role: "cell" } }),
      el("span", { cls: "bills", text: c.bills.join(", "), attrs: { role: "cell" } }),
      el("span", { cls: "days", text: `${c.days_pending} days`, attrs: { role: "cell" } }),
      el("span", { cls: "amt", text: inr(c.amount), attrs: { role: "cell" } }),
    ];
    // Top-3 rows: an acid copy sits over the plain row and fades in (opacity only, no colour tween).
    const acids = [];
    const rows = d.claims.map((c) => {
      const row = critical(el("div", { cls: "claim-wrap" }, el("div", { cls: "claims claim-row", attrs: { role: "row" } }, ...cells(c))));
      if (c.top3) {
        const acid = el("div", { cls: "claims claim-row is-top is-over", attrs: { "aria-hidden": "true" } }, ...cells(c));
        row.append(acid);
        acids.push(acid);
      }
      table.append(row);
      return row;
    });
    const stickers = d.claims.filter((c) => c.top3).map(() => place(
      el("div", { cls: "sticker claim-sticker" }, star(18, "#0A0A0A"), el("span", { text: "Claim first" })), {}));
    const foot = txt("foot", "Suppliers and bills are fictional.", { x: 96, y: 700, w: 380 });
    root.append(head, counter, caption, table, ...stickers, foot);

    // Stickers sit just right of the table, on their row (positions read once, after layout).
    const tableTop = 254;
    let y = tableTop + head2.offsetHeight;
    d.claims.forEach((c, i) => {
      if (c.top3) {
        const s = stickers[c.rank - 1];
        s.style.left = "1610px";
        s.style.top = `${y + rows[i].offsetHeight / 2 - 22}px`;
      }
      y += rows[i].offsetHeight;
    });

    tl.fromTo(head, { autoAlpha: 0, x: -40 }, { autoAlpha: 1, x: 0, duration: 0.4, ease: "steps(6)" }, 0);
    countUp(tl, counter, d.totals.owed, 0.3, 1.4);
    tl.fromTo(caption, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 0.6);
    tl.fromTo(head2, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 }, 0.8);
    tl.fromTo(rows, { autoAlpha: 0, x: -30 }, { autoAlpha: 1, x: 0, duration: 0.3, ease: "expo.out", stagger: 0.08 }, 0.9);
    // Top 3 rows start plain, then turn acid.
    tl.fromTo(acids, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: "steps(2)", stagger: 0.12 }, 1.9);
    stickers.forEach((s, i) => tl.fromTo(s, { scale: 1.4, autoAlpha: 0, rotation: -5 }, { scale: 1, autoAlpha: 1, rotation: -5, duration: 0.35, ease: "back.out(2)" }, 2.2 + i * 0.15));
    tl.fromTo(foot, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 2.8);
    return {};
  },
};
