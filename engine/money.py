"""Money and date formatting. Integer maths only: no floats anywhere.

The same rules are implemented in site/js/format.js; tests check both give identical output.
"""
from __future__ import annotations

import datetime as dt

MINUS = "−"  # U+2212 MINUS SIGN, never a hyphen
RUPEE = "₹"  # U+20B9 INDIAN RUPEE SIGN

LAKH = 100_000

_MON_SHORT = ("JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC")
_MON_TITLE = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
_MON_LONG = ("January", "February", "March", "April", "May", "June", "July", "August",
             "September", "October", "November", "December")
_DAY_SHORT = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")


def _require_int(n: object) -> int:
    # bool is a subclass of int; reject it too.
    if type(n) is not int:
        raise TypeError(f"money must be a Python int, got {type(n).__name__}")
    return n


def _group_indian(digits: str) -> str:
    """'200000' -> '2,00,000'. Last 3 digits, then groups of 2."""
    if len(digits) <= 3:
        return digits
    head, tail = digits[:-3], digits[-3:]
    groups = []
    while len(head) > 2:
        groups.insert(0, head[-2:])
        head = head[:-2]
    if head:
        groups.insert(0, head)
    return ",".join(groups) + "," + tail


def _sign(n: int) -> str:
    return MINUS if n < 0 else ""


def _hundredths(n: int, unit: int) -> int:
    """abs(n) / unit, rounded half-up to 2 decimal places, returned in hundredths (integer)."""
    q, r = divmod(abs(n) * 100, unit)
    if r * 2 >= unit:
        q += 1
    return q


def _two_dp_stripped(h: int) -> str:
    """Hundredths -> '2', '1.52', '1.5' (trailing zeros stripped)."""
    whole, frac = divmod(h, 100)
    if frac == 0:
        return str(whole)
    return f"{whole}.{frac:02d}".rstrip("0")


def inr(n: int) -> str:
    """inr(-200000) -> '−₹2,00,000'."""
    _require_int(n)
    return f"{_sign(n)}{RUPEE}{_group_indian(str(abs(n)))}"


def inr_lakh(n: int) -> str:
    """inr_lakh(151800) -> '₹1.52 lakh'."""
    _require_int(n)
    h = _hundredths(n, LAKH)
    sign = _sign(n) if h else ""
    return f"{sign}{RUPEE}{_two_dp_stripped(h)} lakh"


def axis(n: int) -> str:
    """axis(-200000) -> '−₹2L'; axis(0) -> '₹0'."""
    _require_int(n)
    if n == 0:
        return f"{RUPEE}0"
    h = _hundredths(n, LAKH)
    sign = _sign(n) if h else ""
    return f"{sign}{RUPEE}{_two_dp_stripped(h)}L"


def parse_iso(s: str) -> dt.date:
    """Strict 'YYYY-MM-DD'."""
    if not isinstance(s, str) or len(s) != 10 or s[4] != "-" or s[7] != "-":
        raise ValueError(f"not an ISO date: {s!r}")
    return dt.date.fromisoformat(s)


def week_label(d: dt.date) -> str:
    """'21 DEC'."""
    return f"{d.day:02d} {_MON_SHORT[d.month - 1]}"


def long_date(d: dt.date) -> str:
    """'Mon 14 Dec 2026'."""
    return f"{_DAY_SHORT[d.weekday()]} {d.day} {_MON_TITLE[d.month - 1]} {d.year}"


def dot_date(d: dt.date) -> str:
    """'14.12.2026'."""
    return f"{d.day:02d}.{d.month:02d}.{d.year}"


def day_month_long(d: dt.date) -> str:
    """'21 December'."""
    return f"{d.day} {_MON_LONG[d.month - 1]}"
