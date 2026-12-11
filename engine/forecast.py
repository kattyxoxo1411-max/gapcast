"""13-week cash forecast: weekly aggregation -> closings, what-if line, summary. Integers only."""
from __future__ import annotations

import datetime as dt

from . import money
from .fixtures import WEEKS, Fixtures


def opening_balance(fx: Fixtures) -> int:
    """The opening balance is the running balance on the bank statement's last line."""
    if not fx.bank_lines:
        raise ValueError("bank statement has no lines")
    return fx.bank_lines[-1].balance


def weekly(fx: Fixtures) -> list[dict]:
    if fx.as_of.weekday() != 0:
        raise ValueError("as-of date must be a Monday")
    window_end = fx.as_of + dt.timedelta(days=7 * WEEKS - 1)
    for t in (*fx.receipts, *fx.payments):
        if not fx.as_of <= t.date <= window_end:
            raise ValueError(f"transaction outside the forecast window: {t}")

    weeks, closing = [], opening_balance(fx)
    for n in range(1, WEEKS + 1):
        start = fx.as_of + dt.timedelta(days=7 * (n - 1))
        end = start + dt.timedelta(days=6)
        cash_in = sum(r.amount for r in fx.receipts if start <= r.date <= end)
        cash_out = sum(p.amount for p in fx.payments if start <= p.date <= end)
        closing = closing + cash_in - cash_out
        weeks.append({
            "n": n,
            "start": start.isoformat(),
            "label": money.week_label(start),
            "cash_in": cash_in,
            "cash_out": cash_out,
            "closing": closing,
        })
    return weeks


def add_what_if(weeks: list[dict], extra: int, arrival_week: int) -> None:
    """closing_if_top3: `extra` arrives in `arrival_week`, so every closing from then on rises by it."""
    for w in weeks:
        w["closing_if_top3"] = w["closing"] + (extra if w["n"] >= arrival_week else 0)


def big_payments(fx: Fixtures, threshold: int) -> list[dict]:
    out = []
    for p in fx.payments:
        if p.amount >= threshold:
            n = (p.date - fx.as_of).days // 7 + 1
            out.append({"week": n, "payee": p.payee, "note": p.note, "amount": p.amount})
    return out


def _lowest(weeks: list[dict], key: str) -> dict:
    low = min(weeks, key=lambda w: (w[key], w["n"]))  # ties: earliest week
    return {"week": low["n"], "amount": low[key]}


def _first_above_after_gap(weeks: list[dict], key: str) -> int | None:
    seen_gap = False
    for w in weeks:
        if w[key] < 0:
            seen_gap = True
        elif seen_gap and w[key] > 0:
            return w["n"]
    return None


def _pct_one_dp(part: int, whole: int) -> float:
    """part/whole as a percentage, rounded half-up to one decimal place (integer maths)."""
    if whole <= 0:
        raise ValueError("whole must be positive")
    q, r = divmod(part * 1000, whole)
    if r * 2 >= whole:
        q += 1
    return q / 10


def summary(weeks: list[dict]) -> dict:
    lowest = _lowest(weeks, "closing")
    lowest_t3 = _lowest(weeks, "closing_if_top3")
    gap = -lowest["amount"]
    reduction = lowest_t3["amount"] - lowest["amount"]
    return {
        "lowest": lowest,
        "weeks_below_zero": sum(1 for w in weeks if w["closing"] < 0),
        "first_week_above_zero_after_gap": _first_above_after_gap(weeks, "closing"),
        "lowest_if_top3": lowest_t3,
        "weeks_below_zero_if_top3": sum(1 for w in weeks if w["closing_if_top3"] < 0),
        "first_week_above_zero_after_gap_if_top3": _first_above_after_gap(weeks, "closing_if_top3"),
        "gap_reduction_pct": _pct_one_dp(reduction, gap),
    }
