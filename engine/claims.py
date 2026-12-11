"""Money suppliers owe: expected - received -> open claims -> ranking. Integers only."""
from __future__ import annotations

from . import money
from .fixtures import Fixtures


def expected_amount(item: dict) -> int:
    """Compute what the supplier should credit, from the item's inputs."""
    b, kind = item["basis"], item["reason_type"]
    if kind == "scheme_rebate":
        q, r = divmod(b["purchases"] * b["rate_bp"], 10_000)
        if r:
            raise ValueError("rebate does not come to whole rupees")
        return q
    if kind == "price_drop":
        return b["units"] * b["drop_per_unit"]
    if kind == "short_supply":
        missing = b["cases_billed"] - b["cases_received"]
        if missing < 0:
            raise ValueError("received more cases than billed")
        return missing * b["case_rate"]
    if kind == "damage_credit":
        return b["promised"]
    if kind == "expiry_return":
        return b["accepted_value"]
    if kind == "display_rent":
        return b["rent"]
    raise ValueError(f"unknown reason type: {kind}")


def open_claims(fx: Fixtures) -> list[dict]:
    """Every item with a non-zero open amount, ranked by amount (high to low), ties oldest first."""
    rows = []
    for item in fx.credit_items:
        expected = expected_amount(item)
        received = item["received"]
        if type(expected) is not int or type(received) is not int:
            raise TypeError("money must be int")
        open_amount = expected - received
        if open_amount < 0:
            raise ValueError(f"received more than expected: {item['supplier']} {item['reason']}")
        if open_amount == 0:
            continue  # settled
        since = money.parse_iso(item["pending_since"])
        rows.append({
            "supplier": item["supplier"],
            "reason_type": item["reason_type"],
            "reason": item["reason"],
            "bills": list(item["bills"]),
            "pending_since": item["pending_since"],
            "days_pending": (fx.as_of - since).days,
            "amount": open_amount,
            "_item": item,
        })
    rows.sort(key=lambda r: (-r["amount"], r["pending_since"]))
    for i, r in enumerate(rows, start=1):
        r["rank"] = i
        r["top3"] = i <= 3
    return rows


def totals(rows: list[dict]) -> dict:
    return {"owed": sum(r["amount"] for r in rows),
            "top3": sum(r["amount"] for r in rows if r["top3"])}
