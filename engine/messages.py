"""Drafted claim messages: one template per reason type, filled only from the claim's own fields.

The owner copies and sends these. Nothing is ever sent by GapCast.
"""
from __future__ import annotations

from . import money


def _bills(bills: list[str]) -> str:
    return ("bill " if len(bills) == 1 else "bills ") + ", ".join(bills)


def _body(c: dict) -> str:
    item, amt, bills = c["_item"], money.inr(c["amount"]), _bills(c["bills"])
    kind = c["reason_type"]
    if kind == "scheme_rebate":
        return (f"Our scheme rebate of {amt} for the {item['period']} is still pending ({bills}). "
                "Could you please issue the credit note this week?")
    if kind == "damage_credit":
        return (f"The credit note of {amt} you promised for damaged stock is still pending ({bills}). "
                "Could you please issue it this week?")
    if kind == "price_drop":
        return (f"The price-drop difference of {amt} on our old stock is still pending ({bills}). "
                "Could you please issue the credit note this week?")
    if kind == "short_supply":
        b = item["basis"]
        return (f"We were billed for {b['cases_billed']} cases but received {b['cases_received']}, "
                f"so {amt} is still due to us ({bills}). Could you please issue the credit note this week?")
    if kind == "expiry_return":
        return (f"The credit of {amt} for the expired stock return you accepted is still pending ({bills}). "
                "Could you please issue the credit note this week?")
    if kind == "display_rent":
        return (f"Our display rent of {amt} for {item['period']} is still pending ({bills}). "
                "Could you please issue the credit note this week?")
    raise ValueError(f"no template for reason type: {kind}")


def draft(claim: dict, sign_off: str) -> str:
    return f"Namaste {claim['supplier']} team,\n\n{_body(claim)}\n\nThank you,\n{sign_off}"
