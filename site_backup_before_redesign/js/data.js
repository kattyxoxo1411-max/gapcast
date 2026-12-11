// Loads site/data/demo.json and checks its shape BEFORE anything renders (schema_version 1).
// On any failure the app shows one plain screen; no stack traces on screen.
import { inr, parseIso, weekLabel } from "./format.js";

export class DataError extends Error {}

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

function fail(path, msg) {
  throw new DataError(`${path}: ${msg}`);
}

function obj(v, path, keys) {
  if (v === null || typeof v !== "object" || Array.isArray(v)) fail(path, "must be an object");
  const got = Object.keys(v).sort();
  if (got.length !== keys.length || got.some((k, i) => k !== keys[i])) fail(path, "unexpected or missing keys");
}

function int(v, path, lo = -LIMIT, hi = LIMIT) {
  if (typeof v !== "number" || !Number.isSafeInteger(v)) fail(path, "must be a whole number");
  if (v < lo || v > hi) fail(path, "out of range");
}

function str(v, path, max, min = 1) {
  if (typeof v !== "string") fail(path, "must be text");
  if (v.length < min || v.length > max) fail(path, "bad length");
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u0009\u000B-\u001F\u007F]/.test(v)) fail(path, "control characters");
}

function list(v, path, lo, hi) {
  if (!Array.isArray(v)) fail(path, "must be a list");
  if (v.length < lo || v.length > hi) fail(path, "wrong number of items");
}

function date(v, path) {
  str(v, path, 10, 10);
  try {
    return parseIso(v);
  } catch {
    return fail(path, "must be YYYY-MM-DD");
  }
}

export function validate(d) {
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
  for (const k of COUNTS) int(m.counts[k], `meta.counts.${k}`, 0, 100000);

  list(d.assumptions, "assumptions", 1, 10);
  d.assumptions.forEach((a, i) => str(a, `assumptions[${i}]`, 120));

  int(d.opening_balance, "opening_balance");

  obj(d.totals, "totals", ["owed", "top3"]);
  int(d.totals.owed, "totals.owed", 0);
  int(d.totals.top3, "totals.top3", 0);

  list(d.weeks, "weeks", 13, 13);
  const asOfMs = Date.UTC(asOf.y, asOf.m - 1, asOf.d);
  let prev = d.opening_balance;
  d.weeks.forEach((w, i) => {
    const p = `weeks[${i}]`;
    obj(w, p, WEEK);
    int(w.n, `${p}.n`, 1, 13);
    if (w.n !== i + 1) fail(`${p}.n`, "out of order");
    const s = date(w.start, `${p}.start`);
    if (Date.UTC(s.y, s.m - 1, s.d) !== asOfMs + i * 7 * 86400000) fail(`${p}.start`, "not consecutive Mondays");
    str(w.label, `${p}.label`, 6, 6);
    if (w.label !== weekLabel(w.start)) fail(`${p}.label`, "does not match start");
    int(w.cash_in, `${p}.cash_in`, 0);
    int(w.cash_out, `${p}.cash_out`, 0);
    int(w.closing, `${p}.closing`);
    int(w.closing_if_top3, `${p}.closing_if_top3`);
    if (w.closing !== prev + w.cash_in - w.cash_out) fail(`${p}.closing`, "does not add up");
    prev = w.closing;
    const up = w.closing_if_top3 - w.closing;
    if (up !== 0 && up !== d.totals.top3) fail(`${p}.closing_if_top3`, "bad what-if value");
  });

  list(d.big_payments, "big_payments", 0, 10);
  d.big_payments.forEach((b, i) => {
    const p = `big_payments[${i}]`;
    obj(b, p, BIG);
    int(b.week, `${p}.week`, 1, 13);
    str(b.payee, `${p}.payee`, 40);
    str(b.note, `${p}.note`, 60);
    int(b.amount, `${p}.amount`, 1);
  });

  const s = d.summary;
  obj(s, "summary", SUMMARY);
  for (const k of ["lowest", "lowest_if_top3"]) {
    obj(s[k], `summary.${k}`, ["amount", "week"]);
    int(s[k].week, `summary.${k}.week`, 1, 13);
    int(s[k].amount, `summary.${k}.amount`);
    if (d.weeks[s[k].week - 1][k === "lowest" ? "closing" : "closing_if_top3"] !== s[k].amount) fail(`summary.${k}`, "does not match weeks");
  }
  for (const k of ["weeks_below_zero", "weeks_below_zero_if_top3"]) int(s[k], `summary.${k}`, 0, 13);
  for (const k of ["first_week_above_zero_after_gap", "first_week_above_zero_after_gap_if_top3"]) {
    if (s[k] !== null) int(s[k], `summary.${k}`, 1, 13);
  }
  if (typeof s.gap_reduction_pct !== "number" || !Number.isFinite(s.gap_reduction_pct) || s.gap_reduction_pct < 0 || s.gap_reduction_pct > 100) {
    fail("summary.gap_reduction_pct", "must be 0-100");
  }
  if (s.weeks_below_zero !== d.weeks.filter((w) => w.closing < 0).length) fail("summary.weeks_below_zero", "mismatch");
  if (s.weeks_below_zero_if_top3 !== d.weeks.filter((w) => w.closing_if_top3 < 0).length) fail("summary.weeks_below_zero_if_top3", "mismatch");

  list(d.claims, "claims", 1, 20);
  let owed = 0, top3 = 0;
  d.claims.forEach((c, i) => {
    const p = `claims[${i}]`;
    obj(c, p, CLAIM);
    int(c.rank, `${p}.rank`, 1, 20);
    if (c.rank !== i + 1) fail(`${p}.rank`, "out of order");
    str(c.supplier, `${p}.supplier`, 40);
    if (!REASONS.has(c.reason_type)) fail(`${p}.reason_type`, "unknown");
    str(c.reason, `${p}.reason`, 80);
    list(c.bills, `${p}.bills`, 1, 10);
    c.bills.forEach((b, j) => str(b, `${p}.bills[${j}]`, 20));
    date(c.pending_since, `${p}.pending_since`);
    int(c.days_pending, `${p}.days_pending`, 0, 3650);
    int(c.amount, `${p}.amount`, 1);
    if (typeof c.top3 !== "boolean" || c.top3 !== c.rank <= 3) fail(`${p}.top3`, "wrong flag");
    str(c.message, `${p}.message`, 600);
    if (!c.message.includes(inr(c.amount))) fail(`${p}.message`, "missing amount");
    for (const b of c.bills) if (!c.message.includes(b)) fail(`${p}.message`, "missing bill");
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

function deepFreeze(v) {
  if (v && typeof v === "object") {
    Object.values(v).forEach(deepFreeze);
    Object.freeze(v);
  }
  return v;
}

/** Fetch, check and freeze the demo data. Throws DataError on any problem. */
export async function loadDemo(url = "data/demo.json") {
  let res;
  try {
    res = await fetch(url, { cache: "no-store", credentials: "omit", redirect: "error" });
  } catch {
    throw new DataError("could not read data/demo.json");
  }
  if (!res.ok) throw new DataError(`data/demo.json: HTTP ${res.status}`);
  const type = res.headers.get("content-type") || "";
  if (!type.startsWith("application/json")) throw new DataError("data/demo.json: wrong content type");
  const text = await res.text();
  if (text.length > 256 * 1024) throw new DataError("data/demo.json: too large");
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    throw new DataError("data/demo.json: not valid JSON");
  }
  validate(doc);
  return deepFreeze(doc);
}
