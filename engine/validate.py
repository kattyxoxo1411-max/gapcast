"""Checks the demo.json shape (schema_version 1) before it is written. Stdlib only, no jsonschema.

Strict: exact key sets at every level, types, ranges, string caps, and every derived number
is recomputed and compared.
"""
from __future__ import annotations

import datetime as dt
import re

from . import forecast, money

TOP_KEYS = {"schema_version", "meta", "assumptions", "opening_balance", "weeks", "big_payments",
            "summary", "claims", "totals"}
META_KEYS = {"product", "distributor", "city", "as_of", "currency", "fictional", "counts"}
COUNT_KEYS = {"purchase_bills", "credit_notes", "scheme_circulars", "sales_invoices", "bank_lines"}
WEEK_KEYS = {"n", "start", "label", "cash_in", "cash_out", "closing", "closing_if_top3"}
BIG_KEYS = {"week", "payee", "note", "amount"}
SUMMARY_KEYS = {"lowest", "weeks_below_zero", "first_week_above_zero_after_gap", "lowest_if_top3",
                "weeks_below_zero_if_top3", "first_week_above_zero_after_gap_if_top3",
                "gap_reduction_pct"}
CLAIM_KEYS = {"rank", "supplier", "reason_type", "reason", "bills", "pending_since", "days_pending",
              "amount", "top3", "message"}
REASON_TYPES = {"scheme_rebate", "damage_credit", "price_drop", "short_supply", "expiry_return",
                "display_rent"}
MONEY_LIMIT = 10**9
FLOAT_PATHS = {"summary.gap_reduction_pct"}
BOOL_PATHS = re.compile(r"^(meta\.fictional|claims\[\d+\]\.top3)$")
LABEL_RE = re.compile(r"^\d{2} (JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)$")


class ShapeError(ValueError):
    pass


def _fail(path: str, msg: str) -> None:
    raise ShapeError(f"{path}: {msg}")


def _dict(v, path, keys):
    if not isinstance(v, dict):
        _fail(path, "must be an object")
    if set(v) != keys:
        _fail(path, f"keys differ; unknown={sorted(set(v) - keys)} missing={sorted(keys - set(v))}")


def _int(v, path, lo=-MONEY_LIMIT, hi=MONEY_LIMIT):
    if type(v) is not int:
        _fail(path, "must be an integer")
    if not lo <= v <= hi:
        _fail(path, f"out of range {lo}..{hi}")


def _str(v, path, max_len, min_len=1):
    if not isinstance(v, str):
        _fail(path, "must be a string")
    if not min_len <= len(v) <= max_len:
        _fail(path, f"length must be {min_len}..{max_len}")
    if any(ord(c) < 32 and c != "\n" for c in v):
        _fail(path, "control characters not allowed")


def _list(v, path, lo, hi):
    if not isinstance(v, list):
        _fail(path, "must be a list")
    if not lo <= len(v) <= hi:
        _fail(path, f"must have {lo}..{hi} items")


def _date(v, path) -> dt.date:
    _str(v, path, 10, 10)
    try:
        return money.parse_iso(v)
    except ValueError:
        _fail(path, "must be YYYY-MM-DD")


def _walk_types(v, path=""):
    """No floats or booleans except where the contract allows them."""
    if isinstance(v, bool):
        if not BOOL_PATHS.match(path):
            _fail(path, "boolean not allowed here")
    elif isinstance(v, float):
        if path not in FLOAT_PATHS:
            _fail(path, "float not allowed (money is whole rupees)")
    elif isinstance(v, dict):
        for k, x in v.items():
            _walk_types(x, f"{path}.{k}" if path else k)
    elif isinstance(v, list):
        for i, x in enumerate(v):
            _walk_types(x, f"{path}[{i}]")


def validate(doc: dict) -> None:
    _dict(doc, "$", TOP_KEYS)
    _walk_types(doc)
    if doc["schema_version"] != 1:
        _fail("schema_version", "must be 1")

    meta = doc["meta"]
    _dict(meta, "meta", META_KEYS)
    if meta["product"] != "GapCast":
        _fail("meta.product", "must be GapCast")
    _str(meta["distributor"], "meta.distributor", 60)
    if "fictional" not in meta["distributor"].lower():
        _fail("meta.distributor", "must say it is fictional")
    _str(meta["city"], "meta.city", 40)
    as_of = _date(meta["as_of"], "meta.as_of")
    if as_of.weekday() != 0:
        _fail("meta.as_of", "must be a Monday")
    if meta["currency"] != "INR":
        _fail("meta.currency", "must be INR")
    if meta["fictional"] is not True:
        _fail("meta.fictional", "must be true")
    _dict(meta["counts"], "meta.counts", COUNT_KEYS)
    for k, v in meta["counts"].items():
        _int(v, f"meta.counts.{k}", 0, 100_000)

    _list(doc["assumptions"], "assumptions", 1, 10)
    for i, a in enumerate(doc["assumptions"]):
        _str(a, f"assumptions[{i}]", 120)

    _int(doc["opening_balance"], "opening_balance")

    weeks = doc["weeks"]
    _list(weeks, "weeks", 13, 13)
    claims_ = doc["claims"]
    _list(claims_, "claims", 1, 20)
    totals = doc["totals"]
    _dict(totals, "totals", {"owed", "top3"})

    prev = doc["opening_balance"]
    for i, w in enumerate(weeks):
        p = f"weeks[{i}]"
        _dict(w, p, WEEK_KEYS)
        _int(w["n"], f"{p}.n", 1, 13)
        if w["n"] != i + 1:
            _fail(f"{p}.n", "weeks must be numbered 1..13 in order")
        start = _date(w["start"], f"{p}.start")
        if start != as_of + dt.timedelta(days=7 * i):
            _fail(f"{p}.start", "weeks must be consecutive Mondays from as_of")
        _str(w["label"], f"{p}.label", 6, 6)
        if not LABEL_RE.match(w["label"]) or w["label"] != money.week_label(start):
            _fail(f"{p}.label", "label must match the start date, e.g. '21 DEC'")
        for k in ("cash_in", "cash_out"):
            _int(w[k], f"{p}.{k}", 0, MONEY_LIMIT)
        for k in ("closing", "closing_if_top3"):
            _int(w[k], f"{p}.{k}")
        if w["closing"] != prev + w["cash_in"] - w["cash_out"]:
            _fail(f"{p}.closing", "must equal previous closing + cash in - cash out")
        prev = w["closing"]
        uplift = w["closing_if_top3"] - w["closing"]
        if uplift not in (0, totals["top3"]):
            _fail(f"{p}.closing_if_top3", "must be closing or closing + top-3 total")

    uplifts = [w["closing_if_top3"] - w["closing"] for w in weeks]
    if uplifts != sorted(uplifts):
        _fail("weeks", "what-if money cannot disappear once it has arrived")

    _list(doc["big_payments"], "big_payments", 0, 10)
    for i, b in enumerate(doc["big_payments"]):
        p = f"big_payments[{i}]"
        _dict(b, p, BIG_KEYS)
        _int(b["week"], f"{p}.week", 1, 13)
        _str(b["payee"], f"{p}.payee", 40)
        _str(b["note"], f"{p}.note", 60)
        _int(b["amount"], f"{p}.amount", 1, MONEY_LIMIT)
        if b["amount"] > weeks[b["week"] - 1]["cash_out"]:
            _fail(f"{p}.amount", "bigger than that week's cash out")

    s = doc["summary"]
    _dict(s, "summary", SUMMARY_KEYS)
    for k in ("lowest", "lowest_if_top3"):
        _dict(s[k], f"summary.{k}", {"week", "amount"})
    if s != forecast.summary(weeks):
        _fail("summary", "does not match a recomputation from the weeks")

    for i, c in enumerate(claims_):
        p = f"claims[{i}]"
        _dict(c, p, CLAIM_KEYS)
        _int(c["rank"], f"{p}.rank", 1, 20)
        if c["rank"] != i + 1:
            _fail(f"{p}.rank", "ranks must be 1..n in order")
        _str(c["supplier"], f"{p}.supplier", 40)
        if c["reason_type"] not in REASON_TYPES:
            _fail(f"{p}.reason_type", "unknown reason type")
        _str(c["reason"], f"{p}.reason", 80)
        _list(c["bills"], f"{p}.bills", 1, 10)
        for j, b in enumerate(c["bills"]):
            _str(b, f"{p}.bills[{j}]", 20)
        since = _date(c["pending_since"], f"{p}.pending_since")
        _int(c["days_pending"], f"{p}.days_pending", 0, 3650)
        if c["days_pending"] != (as_of - since).days:
            _fail(f"{p}.days_pending", "must equal as_of - pending_since")
        _int(c["amount"], f"{p}.amount", 1, MONEY_LIMIT)
        if c["top3"] is not (c["rank"] <= 3):
            _fail(f"{p}.top3", "must be true exactly for ranks 1-3")
        _str(c["message"], f"{p}.message", 600)
        if money.inr(c["amount"]) not in c["message"]:
            _fail(f"{p}.message", "must contain the claim's exact amount")
        for b in c["bills"]:
            if b not in c["message"]:
                _fail(f"{p}.message", f"must contain bill {b}")
        if not c["message"].startswith(f"Namaste {c['supplier']} team,"):
            _fail(f"{p}.message", "must greet the claim's supplier")
        if i:
            prev_c = claims_[i - 1]
            if (-prev_c["amount"], prev_c["pending_since"]) > (-c["amount"], c["pending_since"]):
                _fail(p, "claims must be ranked by amount, then oldest first")

    _int(totals["owed"], "totals.owed", 0)
    _int(totals["top3"], "totals.top3", 0)
    if totals["owed"] != sum(c["amount"] for c in claims_):
        _fail("totals.owed", "must equal the sum of all claims")
    if totals["top3"] != sum(c["amount"] for c in claims_ if c["top3"]):
        _fail("totals.top3", "must equal the sum of the top 3 claims")
