"""Every number in GAPCAST_BUILD.md §3, and every formatting case in §3.6 (Python and JS).

The hard-coded numbers below are the answer key. They are allowed here and nowhere else.
"""
import datetime as dt
import json
import shutil
import subprocess
from pathlib import Path

import pytest

from engine import build, money

ROOT = Path(__file__).resolve().parent.parent

# §3.2: (wk, start, label, cash in, cash out, closing, closing if top 3 paid)
WEEKS = [
    (1, "2026-12-14", "14 DEC", 185000, 270000, 35000, 35000),
    (2, "2026-12-21", "21 DEC", 140000, 375000, -200000, -151800),
    (3, "2026-12-28", "28 DEC", 210000, 132000, -122000, -73800),
    (4, "2027-01-04", "04 JAN", 225000, 134000, -31000, 17200),
    (5, "2027-01-11", "11 JAN", 205000, 128000, 46000, 94200),
    (6, "2027-01-18", "18 JAN", 190000, 148000, 88000, 136200),
    (7, "2027-01-25", "25 JAN", 170000, 197000, 61000, 109200),
    (8, "2027-02-01", "01 FEB", 215000, 171000, 105000, 153200),
    (9, "2027-02-08", "08 FEB", 195000, 168000, 132000, 180200),
    (10, "2027-02-15", "15 FEB", 160000, 198000, 94000, 142200),
    (11, "2027-02-22", "22 FEB", 185000, 161000, 118000, 166200),
    (12, "2027-03-01", "01 MAR", 200000, 167000, 151000, 199200),
    (13, "2027-03-08", "08 MAR", 190000, 165000, 176000, 224200),
]

# §3.3: (rank, supplier, reason, bills, pending since, days pending, amount)
CLAIMS = [
    (1, "Zorbo Foods", "Scheme rebate · Sep quarter target met",
     ["ZF/26/0412", "ZF/26/0433", "ZF/26/0458"], "2026-10-14", 61, 21500),
    (2, "Quillo Snacks", "Damaged stock · credit note promised", ["QS-7781", "QS-7804"], "2026-10-30", 45, 14800),
    (3, "Brightmint Care", "Price drop · old stock difference", ["BMC/1192"], "2026-11-06", 38, 11900),
    (4, "Fizzlo Drinks", "Short supply · billed 120 cases, got 112", ["FD-20931"], "2026-11-23", 21, 8600),
    (5, "Masala Orbit", "Expired stock · return accepted", ["MO/556"], "2026-10-05", 70, 6200),
]

MESSAGE_RANK_1 = (
    "Namaste Zorbo Foods team,\n\n"
    "Our scheme rebate of ₹21,500 for the September quarter is still pending "
    "(bills ZF/26/0412, ZF/26/0433, ZF/26/0458). Could you please issue the credit note this week?\n\n"
    "Thank you,\n"
    "Demo Distributors"
)

# §3.6
INR_CASES = [(200000, "₹2,00,000"), (-200000, "−₹2,00,000"), (-151800, "−₹1,51,800"), (63000, "₹63,000"),
             (999, "₹999"), (0, "₹0"), (1234567, "₹12,34,567"), (10000000, "₹1,00,00,000")]
LAKH_CASES = [(200000, "₹2 lakh"), (151800, "₹1.52 lakh")]
AXIS_CASES = [(100000, "₹1L"), (-200000, "−₹2L"), (0, "₹0")]
DATE_CASES = [("2026-12-21", "21 DEC", "Mon 21 Dec 2026", "21.12.2026", "21 December"),
              ("2026-12-14", "14 DEC", "Mon 14 Dec 2026", "14.12.2026", "14 December"),
              ("2027-03-08", "08 MAR", "Mon 8 Mar 2027", "08.03.2027", "8 March")]


@pytest.fixture(scope="module")
def doc():
    return build.build_document()


def test_meta(doc):
    m = doc["meta"]
    assert m["distributor"] == "Demo Distributors (fictional)"
    assert m["city"] == "Jaipur"
    assert m["as_of"] == "2026-12-14"
    assert m["currency"] == "INR"
    assert m["fictional"] is True
    assert doc["schema_version"] == 1


def test_opening_balance(doc):
    assert doc["opening_balance"] == 120000
    assert type(doc["opening_balance"]) is int


def test_weekly_table(doc):
    got = [(w["n"], w["start"], w["label"], w["cash_in"], w["cash_out"], w["closing"], w["closing_if_top3"])
           for w in doc["weeks"]]
    assert got == WEEKS


def test_week_13_ends_sunday_14_march(doc):
    last = dt.date.fromisoformat(doc["weeks"][-1]["start"]) + dt.timedelta(days=6)
    assert last == dt.date(2027, 3, 14) and last.weekday() == 6


def test_totals_in_out(doc):
    assert sum(w["cash_in"] for w in doc["weeks"]) == 2470000
    assert sum(w["cash_out"] for w in doc["weeks"]) == 2414000


def test_big_payment(doc):
    assert doc["big_payments"] == [{"week": 2, "payee": "Zorbo Foods", "note": "year-end stock", "amount": 260000}]


def test_claims_table(doc):
    got = [(c["rank"], c["supplier"], c["reason"], c["bills"], c["pending_since"], c["days_pending"], c["amount"])
           for c in doc["claims"]]
    assert got == CLAIMS
    assert [c["top3"] for c in doc["claims"]] == [True, True, True, False, False]


def test_claim_totals(doc):
    assert doc["totals"] == {"owed": 63000, "top3": 48200}


def test_summary(doc):
    assert doc["summary"] == {
        "lowest": {"week": 2, "amount": -200000},
        "weeks_below_zero": 3,
        "first_week_above_zero_after_gap": 5,
        "lowest_if_top3": {"week": 2, "amount": -151800},
        "weeks_below_zero_if_top3": 2,
        "first_week_above_zero_after_gap_if_top3": 4,
        "gap_reduction_pct": 24.1,
    }
    assert [w["n"] for w in doc["weeks"] if w["closing"] < 0] == [2, 3, 4]


def test_gap_reduction_is_48200(doc):
    s = doc["summary"]
    assert s["lowest_if_top3"]["amount"] - s["lowest"]["amount"] == 48200


def test_honesty_owed_does_not_cover_gap(doc):
    # §3.4 honesty rule: ₹63,000 owed does not cover a ₹2 lakh gap.
    assert doc["totals"]["owed"] < -doc["summary"]["lowest"]["amount"]
    assert doc["summary"]["weeks_below_zero_if_top3"] > 0


def test_message_rank_1_exact(doc):
    assert doc["claims"][0]["message"] == MESSAGE_RANK_1


# ---------- formatting, Python ----------

@pytest.mark.parametrize("n,want", INR_CASES)
def test_inr_python(n, want):
    assert money.inr(n) == want


def test_minus_is_u2212():
    assert money.inr(-200000)[0] == "−"
    assert "-" not in money.inr(-200000)


@pytest.mark.parametrize("n,want", LAKH_CASES)
def test_inr_lakh_python(n, want):
    assert money.inr_lakh(n) == want


@pytest.mark.parametrize("n,want", AXIS_CASES)
def test_axis_python(n, want):
    assert money.axis(n) == want


@pytest.mark.parametrize("iso,label,long,dot,dml", DATE_CASES)
def test_dates_python(iso, label, long, dot, dml):
    d = dt.date.fromisoformat(iso)
    assert (money.week_label(d), money.long_date(d), money.dot_date(d), money.day_month_long(d)) == \
           (label, long, dot, dml)


@pytest.mark.parametrize("bad", [1.5, 200000.0, True, "200000", None])
def test_money_rejects_non_int(bad):
    with pytest.raises(TypeError):
        money.inr(bad)


# ---------- formatting, JS (GC.fmt in site/js/gc-core.js, run under Node in a vm) ----------

def _run_js(calls):
    node = shutil.which("node")
    assert node, "Node.js is required to test site/js/gc-core.js"
    path = str(ROOT / "site" / "js" / "gc-core.js")
    script = (
        "const fs = await import('node:fs'); const vm = await import('node:vm');"
        "const mq = { matches: false, addEventListener() {} };"
        "const box = { navigator: {}, document: { documentElement: { dataset: {} } }, matchMedia: () => mq };"
        "box.window = box; vm.createContext(box);"
        f"vm.runInContext(fs.readFileSync({json.dumps(path)}, 'utf8'), box);"
        "const f = box.GC.fmt;"
        f"const calls = {json.dumps(calls)};"
        "const out = calls.map(([fn, arg]) => { try { return f[fn](arg); } catch (e) { return 'ERR:' + e.name; } });"
        "process.stdout.write(JSON.stringify(out));"
    )
    res = subprocess.run([node, "--input-type=module", "-e", script], capture_output=True, timeout=60)
    assert res.returncode == 0, res.stderr.decode("utf-8", "replace")
    return json.loads(res.stdout.decode("utf-8"))


def test_js_matches_answer_key_and_python(doc):
    calls, want = [], []
    for n, w in INR_CASES:
        calls.append(["inr", n]); want.append(w)
    for n, w in LAKH_CASES:
        calls.append(["inrLakh", n]); want.append(w)
    for n, w in AXIS_CASES:
        calls.append(["axis", n]); want.append(w)
    for iso, label, long, dot, dml in DATE_CASES:
        calls += [["weekLabel", iso], ["longDate", iso], ["dotDate", iso], ["dayMonthLong", iso]]
        want += [label, long, dot, dml]
    # Every money value in demo.json, all three formats, must match Python exactly.
    values = {doc["opening_balance"], *doc["totals"].values(), doc["summary"]["lowest"]["amount"],
              doc["summary"]["lowest_if_top3"]["amount"]}
    for w in doc["weeks"]:
        values |= {w["cash_in"], w["cash_out"], w["closing"], w["closing_if_top3"]}
    values |= {c["amount"] for c in doc["claims"]}
    values |= {-v for v in list(values)} | {1, 99, 100, 101, 49999, 50000, 99999, 100499, 100500, 123456789}
    for v in sorted(values):
        calls += [["inr", v], ["inrLakh", v], ["axis", v]]
        want += [money.inr(v), money.inr_lakh(v), money.axis(v)]
    assert _run_js(calls) == want


def test_js_rejects_non_int():
    out = _run_js([["inr", 1.5], ["inr", "200000"], ["inr", True], ["inrLakh", None]])
    assert out == ["ERR:TypeError"] * 4
