"""Engine rules: ranking, settled credits, Mondays, 13 weeks, messages, fixtures, validator, determinism."""
import copy
import datetime as dt
import json
from collections import Counter

import pytest

from engine import build, claims, fixtures, forecast, messages, money, validate


@pytest.fixture(scope="module")
def doc():
    return build.build_document()


@pytest.fixture(scope="module")
def fx():
    return fixtures.build()


def test_thirteen_monday_weeks(doc):
    assert len(doc["weeks"]) == 13
    for i, w in enumerate(doc["weeks"]):
        d = dt.date.fromisoformat(w["start"])
        assert d.weekday() == 0, w
        assert w["n"] == i + 1
        assert w["label"] == money.week_label(d)


def test_ranking_amount_then_oldest(fx):
    rows = claims.open_claims(fx)
    keys = [(-r["amount"], r["pending_since"]) for r in rows]
    assert keys == sorted(keys)
    assert [r["rank"] for r in rows] == list(range(1, len(rows) + 1))


def test_tie_broken_by_oldest_first(fx):
    tied = copy.deepcopy(fx)
    items = list(tied.credit_items)
    # Make rank 2 and 3 equal amounts; the older one (Quillo, 2026-10-30) must rank first.
    items[2] = {**items[2], "basis": {"units": 1, "drop_per_unit": 14_800}}
    tied.credit_items = tuple(items)
    rows = claims.open_claims(tied)
    pair = [(r["supplier"], r["amount"]) for r in rows[1:3]]
    assert pair == [("Quillo Snacks", 14800), ("Brightmint Care", 14800)]


def test_settled_credits_excluded(fx, doc):
    settled = [i for i in fx.credit_items if claims.expected_amount(i) - i["received"] == 0]
    assert len(settled) >= 3
    shown = {(c["supplier"], c["reason"]) for c in doc["claims"]}
    for s in settled:
        assert (s["supplier"], s["reason"]) not in shown
    # The examples from the brief are present as settled items.
    found = {(s["supplier"], claims.expected_amount(s)) for s in settled}
    assert {("Quillo Snacks", 4200), ("Fizzlo Drinks", 9000), ("Brightmint Care", 3500)} <= found


def test_claim_is_expected_minus_received(fx):
    partial = copy.deepcopy(fx)
    items = list(partial.credit_items)
    items[0] = {**items[0], "received": 1_500}  # Zorbo pays part of the rebate
    partial.credit_items = tuple(items)
    rows = claims.open_claims(partial)
    zorbo = next(r for r in rows if r["supplier"] == "Zorbo Foods")
    assert zorbo["amount"] == 21500 - 1500


def test_overpaid_credit_is_an_error(fx):
    bad = copy.deepcopy(fx)
    items = list(bad.credit_items)
    items[4] = {**items[4], "received": 999_999}
    bad.credit_items = tuple(items)
    with pytest.raises(ValueError):
        claims.open_claims(bad)


def test_every_message_has_amount_and_all_bills(doc):
    for c in doc["claims"]:
        assert money.inr(c["amount"]) in c["message"]
        for b in c["bills"]:
            assert b in c["message"]
        assert c["message"].startswith(f"Namaste {c['supplier']} team,")
        assert c["message"].endswith("Thank you,\nDemo Distributors")
        assert len(c["message"]) <= 600


def test_every_reason_type_has_its_own_template(fx):
    bodies = {}
    for item in fx.credit_items:
        row = {"supplier": item["supplier"], "reason_type": item["reason_type"],
               "bills": list(item["bills"]), "amount": 1234, "_item": item}
        bodies.setdefault(item["reason_type"], messages.draft(row, "X"))
    assert len(bodies) == len(validate.REASON_TYPES)
    firsts = {b.split("\n\n")[1].split(" ")[:3].__str__() for b in bodies.values()}
    assert len(firsts) == len(bodies)  # templates differ


def test_short_supply_message_uses_case_counts(doc):
    c = next(c for c in doc["claims"] if c["reason_type"] == "short_supply")
    assert "billed for 120 cases but received 112" in c["message"]


def test_receipts_fixture_rules(fx):
    per_week = Counter((r.date - fx.as_of).days // 7 + 1 for r in fx.receipts)
    assert sorted(per_week) == list(range(1, 14))
    assert all(8 <= n <= 14 for n in per_week.values())
    assert all(r.amount > 0 and r.amount % 100 == 0 for r in fx.receipts)


def test_payments_include_the_big_one(fx):
    big = [p for p in fx.payments if p.amount >= fixtures.BIG_PAYMENT_MIN]
    assert [(p.payee, p.note, p.amount) for p in big] == [("Zorbo Foods", "year-end stock", 260000)]
    assert {p.category for p in fx.payments} == {"supplier", "salaries", "rent", "transport"}


def test_transactions_sum_to_weekly_totals(fx, doc):
    for w, (cin, cout) in zip(doc["weeks"], fixtures.WEEK_TOTALS):
        assert (w["cash_in"], w["cash_out"]) == (cin, cout)


def test_opening_balance_comes_from_bank_statement(fx, doc):
    assert doc["opening_balance"] == fx.bank_lines[-1].balance
    running = fx.bank_lines[0].balance - fx.bank_lines[0].amount
    for line in fx.bank_lines:
        running += line.amount
        assert running == line.balance


def test_counts_written_by_engine(doc, fx):
    c = doc["meta"]["counts"]
    assert c["bank_lines"] == len(fx.bank_lines)
    assert c["sales_invoices"] == len(fx.receipts)
    assert c["scheme_circulars"] == 3
    assert c["credit_notes"] == 4
    assert all(type(v) is int and v > 0 for v in c.values())


def test_money_is_never_float(doc):
    def walk(v, path=""):
        if isinstance(v, float):
            assert path == "summary.gap_reduction_pct", path
        elif isinstance(v, dict):
            for k, x in v.items():
                walk(x, f"{path}.{k}" if path else k)
        elif isinstance(v, list):
            for i, x in enumerate(v):
                walk(x, f"{path}[{i}]")
    walk(doc)


def test_build_is_deterministic():
    assert build.render(build.build_document()) == build.render(build.build_document())


def test_committed_demo_json_equals_fresh_build():
    on_disk = build.OUT.read_bytes()
    assert on_disk == build.render(build.build_document()), "run: python -m engine.build"


def test_committed_demo_js_equals_fresh_build():
    """demo.js (for file:// loading) must carry exactly the same document as demo.json."""
    fresh = build.render(build.build_document())
    assert build.OUT_JS.read_bytes() == build.render_js(fresh), "run: python -m engine.build"
    text = build.OUT_JS.read_text(encoding="ascii")
    prefix = "window.GAPCAST_DEMO_JSON = "
    line = next(ln for ln in text.splitlines() if ln.startswith(prefix))
    assert json.loads(json.loads(line[len(prefix):].rstrip(";"))) == json.loads(fresh.decode("utf-8"))


# ---------- the validator rejects broken data ----------

def _mutations(doc):
    def m(fn):
        d = copy.deepcopy(doc)
        fn(d)
        return d
    yield "unknown top key", m(lambda d: d.__setitem__("extra", 1))
    yield "missing key", m(lambda d: d.pop("totals"))
    yield "12 weeks", m(lambda d: d["weeks"].pop())
    yield "float money", m(lambda d: d["weeks"][0].__setitem__("cash_in", 185000.0))
    yield "broken chain", m(lambda d: d["weeks"][3].__setitem__("closing", 1))
    yield "not monday", m(lambda d: d["weeks"][0].__setitem__("start", "2026-12-15"))
    yield "bad label", m(lambda d: d["weeks"][0].__setitem__("label", "14 Dec"))
    yield "long supplier", m(lambda d: d["claims"][0].__setitem__("supplier", "x" * 41))
    yield "long message", m(lambda d: d["claims"][0].__setitem__("message", "x" * 601))
    yield "message lacks amount", m(lambda d: d["claims"][0].__setitem__(
        "message", d["claims"][0]["message"].replace("21,500", "21,000")))
    yield "wrong rank order", m(lambda d: d["claims"].reverse())
    yield "wrong total", m(lambda d: d["totals"].__setitem__("owed", 1))
    yield "fictional false", m(lambda d: d["meta"].__setitem__("fictional", False))
    yield "summary tampered", m(lambda d: d["summary"].__setitem__("weeks_below_zero", 0))
    yield "no claims", m(lambda d: d.__setitem__("claims", []))
    yield "control char", m(lambda d: d["claims"][0].__setitem__("reason", "a\u0000b"))
    yield "bool as int", m(lambda d: d.__setitem__("opening_balance", True))


@pytest.mark.parametrize("name", [n for n, _ in _mutations(build.build_document())])
def test_validator_rejects(name, doc):
    bad = dict(_mutations(doc))[name]
    with pytest.raises(validate.ShapeError):
        validate.validate(json.loads(json.dumps(bad)))


def test_validator_accepts_real_doc(doc):
    validate.validate(json.loads(build.render(doc).decode("utf-8")))
