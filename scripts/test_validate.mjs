// Proves the browser-side validator (GC.validate in site/js/gc-core.js) accepts the real demo.json and
// rejects broken or tampered copies, and that data/demo.js loads through GC.loadDemo().
// gc-core.js is a classic script, so it runs here in a Node vm with a tiny window stub.
// Run: node scripts/test_validate.mjs  (also run by pytest).
import { readFileSync } from "node:fs";
import vm from "node:vm";

const site = (f) => readFileSync(new URL(`../site/${f}`, import.meta.url), "utf8");
const mq = { matches: false, addEventListener() {} };
const sandbox = {
  navigator: { hardwareConcurrency: 4, deviceMemory: 8 },
  document: { documentElement: { dataset: {} } },
  matchMedia: () => mq,
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(site("js/gc-core.js"), sandbox, { filename: "gc-core.js" });
const GC = sandbox.GC;
const DataError = GC.DataError, validate = GC.validate;

const good = readFileSync(new URL("../site/data/demo.json", import.meta.url), "utf8");
const fresh = () => JSON.parse(good);
let failures = 0;
const ok = (cond, what) => { console.log(`${cond ? "PASS" : "FAIL"}  ${what}`); if (!cond) failures++; };

try { validate(fresh()); ok(true, "real demo.json is accepted"); } catch (e) { ok(false, `real demo.json is accepted (${e.message})`); }

// Each mutation must make validate() throw a DataError (never pass, never crash some other way).
const bad = {
  "extra top-level key": (d) => { d.extra = 1; },
  "__proto__ key smuggled in JSON": () => JSON.parse(good.replace("{", '{"__proto__":{"x":1},')),
  "missing top-level key": (d) => { delete d.totals; },
  "schema_version changed": (d) => { d.schema_version = 2; },
  "rupee amount as a float": (d) => { d.claims[0].amount = 21500.5; },
  "rupee amount as a string": (d) => { d.claims[0].amount = "21500"; },
  "absurdly large amount": (d) => { d.opening_balance = 1e12; },
  "totals.owed off by one rupee": (d) => { d.totals.owed += 1; },
  "totals.top3 off by one rupee": (d) => { d.totals.top3 -= 1; },
  "claims out of rank order": (d) => { [d.claims[0], d.claims[1]] = [d.claims[1], d.claims[0]]; },
  "top3 flag on rank 4": (d) => { d.claims[3].top3 = true; },
  "message missing its amount": (d) => { d.claims[0].message = d.claims[0].message.replace("₹21,500", "₹2,150"); },
  "message missing a bill number": (d) => { d.claims[0].message = d.claims[0].message.replace(d.claims[0].bills[0], "XX"); },
  "unknown reason_type": (d) => { d.claims[0].reason_type = "<script>"; },
  "negative days pending": (d) => { d.claims[0].days_pending = -1; },
  "lowest week does not match weeks": (d) => { d.summary.lowest.amount += 100; },
  "weeks_below_zero wrong": (d) => { d.summary.weeks_below_zero += 1; },
  "week closing changed": (d) => { d.weeks[1].closing += 1; },
  "supplier name too long": (d) => { d.claims[0].supplier = "x".repeat(500); },
  "bad date": (d) => { d.meta.as_of = "2026-13-40"; },
  "claims not a list": (d) => { d.claims = {}; },
  "fictional flag removed": (d) => { d.meta.fictional = false; },
};
for (const [name, mutate] of Object.entries(bad)) {
  const d = fresh();
  const out = mutate(d) || d;
  try {
    validate(out);
    ok(false, `rejects: ${name} (it was accepted)`);
  } catch (e) {
    ok(e instanceof DataError, `rejects: ${name}${e instanceof DataError ? "" : ` (wrong error: ${e.message})`}`);
  }
}

// The file:// loading path: data/demo.js sets one string global; loadDemo parses, freezes and removes it.
vm.runInContext(site("data/demo.js"), sandbox, { filename: "demo.js" });
try {
  const d = GC.loadDemo();
  ok(Object.isFrozen(d) && Object.isFrozen(d.claims[0]), "loadDemo returns deep-frozen data");
  ok(JSON.stringify(d) === JSON.stringify(JSON.parse(good)), "data/demo.js holds exactly demo.json");
  ok(!("GAPCAST_DEMO_JSON" in sandbox), "loadDemo removes the global");
} catch (e) { ok(false, `loadDemo works (${e.message})`); }
try { GC.loadDemo(); ok(false, "a second loadDemo is refused"); } catch (e) { ok(e instanceof DataError, "a second loadDemo is refused"); }
for (const [name, text] of [["not JSON", "{"], ["too large", " ".repeat(300 * 1024)], ["not a string", 42]]) {
  try { GC.parseDemo(text); ok(false, `parseDemo rejects ${name}`); } catch (e) { ok(e instanceof DataError, `parseDemo rejects ${name}`); }
}

console.log(failures ? `\nFAIL: ${failures}` : "\nPASS: validator accepts the real file and rejects every tampered copy");
process.exit(failures ? 1 : 0);
