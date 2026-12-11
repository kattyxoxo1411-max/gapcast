"""Deterministic fictional data for the demo (fixed seed 2026). Nothing here is real.

This module plays the part of the three input files (purchase bills, sales invoices, bank statement).
It generates individual transactions; the forecast and claims engines only ever aggregate them.
"""
from __future__ import annotations

import datetime as dt
import random
from dataclasses import dataclass, field

SEED = 2026
AS_OF = dt.date(2026, 12, 14)  # Monday
WEEKS = 13
DISTRIBUTOR = "Demo Distributors (fictional)"
SIGN_OFF = "Demo Distributors"
CITY = "Jaipur"
PRODUCT = "GapCast"
CURRENCY = "INR"

TOP3_ARRIVAL_WEEK = 2          # what-if assumption: top 3 claims arrive in this week
BIG_PAYMENT_MIN = 200_000      # a single payment at or above this is a "big payment"
STEP = 100                     # every generated amount is a multiple of ₹100

SUPPLIERS = ("Zorbo Foods", "Quillo Snacks", "Brightmint Care", "Fizzlo Drinks", "Masala Orbit")

# Fictional weekly totals (cash in, cash out). The generated transactions sum to these exactly.
WEEK_TOTALS = (
    (185_000, 270_000),
    (140_000, 375_000),
    (210_000, 132_000),
    (225_000, 134_000),
    (205_000, 128_000),
    (190_000, 148_000),
    (170_000, 197_000),
    (215_000, 171_000),
    (195_000, 168_000),
    (160_000, 198_000),
    (185_000, 161_000),
    (200_000, 167_000),
    (190_000, 165_000),
)

# One-off big supplier orders: (week, payee, note, amount).
BIG_ORDERS = ((2, "Zorbo Foods", "year-end stock", 260_000),)

# Closing balance of the fictional bank statement on the day before AS_OF.
# The engine reads the opening balance from the statement's last line, not from here.
STATEMENT_CLOSING_BALANCE = 120_000

SALARIES = 45_000
GODOWN_RENT = 18_000

# Credit items: money suppliers should give back. "basis" holds the inputs; claims.py computes the
# expected amount from them. received > 0 means a credit note already arrived.
CREDIT_ITEMS = (
    # Open
    {"supplier": "Zorbo Foods", "reason_type": "scheme_rebate",
     "reason": "Scheme rebate · Sep quarter target met", "period": "September quarter",
     "bills": ("ZF/26/0412", "ZF/26/0433", "ZF/26/0458"), "pending_since": "2026-10-14",
     "basis": {"purchases": 860_000, "rate_bp": 250}, "received": 0, "credit_note": None},
    {"supplier": "Quillo Snacks", "reason_type": "damage_credit",
     "reason": "Damaged stock · credit note promised", "period": None,
     "bills": ("QS-7781", "QS-7804"), "pending_since": "2026-10-30",
     "basis": {"promised": 14_800}, "received": 0, "credit_note": None},
    {"supplier": "Brightmint Care", "reason_type": "price_drop",
     "reason": "Price drop · old stock difference", "period": None,
     "bills": ("BMC/1192",), "pending_since": "2026-11-06",
     "basis": {"units": 340, "drop_per_unit": 35}, "received": 0, "credit_note": None},
    {"supplier": "Fizzlo Drinks", "reason_type": "short_supply",
     "reason": "Short supply · billed 120 cases, got 112", "period": None,
     "bills": ("FD-20931",), "pending_since": "2026-11-23",
     "basis": {"cases_billed": 120, "cases_received": 112, "case_rate": 1_075}, "received": 0,
     "credit_note": None},
    {"supplier": "Masala Orbit", "reason_type": "expiry_return",
     "reason": "Expired stock · return accepted", "period": None,
     "bills": ("MO/556",), "pending_since": "2026-10-05",
     "basis": {"accepted_value": 6_200}, "received": 0, "credit_note": None},
    # Already settled: these must never appear as claims.
    {"supplier": "Quillo Snacks", "reason_type": "damage_credit",
     "reason": "Damaged stock · August", "period": None,
     "bills": ("QS-7402",), "pending_since": "2026-08-21",
     "basis": {"promised": 4_200}, "received": 4_200, "credit_note": "QS-CN-118"},
    {"supplier": "Fizzlo Drinks", "reason_type": "scheme_rebate",
     "reason": "Scheme rebate · Diwali scheme", "period": "Diwali scheme",
     "bills": ("FD-19877", "FD-19902"), "pending_since": "2026-10-25",
     "basis": {"purchases": 360_000, "rate_bp": 250}, "received": 9_000, "credit_note": "FD-CN-2041"},
    {"supplier": "Brightmint Care", "reason_type": "display_rent",
     "reason": "Display rent · October", "period": "October",
     "bills": ("BMC/1101",), "pending_since": "2026-10-31",
     "basis": {"rent": 3_500}, "received": 3_500, "credit_note": "BMC-CN-77"},
    {"supplier": "Masala Orbit", "reason_type": "short_supply",
     "reason": "Short supply · September", "period": None,
     "bills": ("MO/498",), "pending_since": "2026-09-12",
     "basis": {"cases_billed": 60, "cases_received": 57, "case_rate": 800}, "received": 2_400,
     "credit_note": "MO-CN-31"},
)

SCHEME_CIRCULARS = (
    ("Zorbo Foods", "Sep quarter target scheme"),
    ("Fizzlo Drinks", "Diwali scheme"),
    ("Brightmint Care", "Display rent scheme"),
)

_BILL_FORMATS = {
    "Zorbo Foods": ("ZF/26/{:04d}", 471),
    "Quillo Snacks": ("QS-{:04d}", 7820),
    "Brightmint Care": ("BMC/{:04d}", 1200),
    "Fizzlo Drinks": ("FD-{:05d}", 20950),
    "Masala Orbit": ("MO/{:03d}", 560),
}


@dataclass(frozen=True)
class Receipt:
    date: dt.date
    payer: str
    invoice: str
    amount: int


@dataclass(frozen=True)
class Payment:
    date: dt.date
    payee: str
    category: str  # supplier | salaries | rent | transport
    note: str
    bill: str | None
    amount: int


@dataclass(frozen=True)
class BankLine:
    date: dt.date
    description: str
    amount: int  # signed: + money in, - money out
    balance: int


@dataclass
class Fixtures:
    as_of: dt.date
    receipts: list[Receipt] = field(default_factory=list)
    payments: list[Payment] = field(default_factory=list)
    bank_lines: list[BankLine] = field(default_factory=list)
    credit_items: tuple = CREDIT_ITEMS
    scheme_circulars: tuple = SCHEME_CIRCULARS


def _split(rng: random.Random, total: int, k: int, min_part: int) -> list[int]:
    """Split total into k positive multiples of STEP, each >= min_part, summing exactly to total.

    Weights are drawn from 50..100 so no part can exceed about half of a 3-way split.
    """
    if total % STEP or min_part % STEP:
        raise ValueError("amounts must be multiples of STEP")
    units, min_u = total // STEP, min_part // STEP
    spare = units - k * min_u
    if spare < 0:
        raise ValueError("total too small for the split")
    weights = [rng.randint(50, 100) for _ in range(k)]
    wsum = sum(weights)
    parts = [spare * w // wsum for w in weights]
    order = list(range(k))
    rng.shuffle(order)
    for i in order[: spare - sum(parts)]:
        parts[i] += 1
    return [(p + min_u) * STEP for p in parts]


def _week_start(n: int) -> dt.date:
    return AS_OF + dt.timedelta(days=7 * (n - 1))


def _bank_history(rng: random.Random, closing_balance: int) -> list[BankLine]:
    """Four weeks of bank statement lines before AS_OF, ending exactly on the opening balance."""
    first = AS_OF - dt.timedelta(days=28)
    for _ in range(1000):
        n = rng.randint(70, 90)
        raw = []
        for _ in range(n):
            day = first + dt.timedelta(days=rng.randint(0, 27))
            if rng.random() < 0.55:
                raw.append((day, "Shop receipt (UPI/NEFT)", rng.randint(20, 250) * STEP))
            else:
                raw.append((day, rng.choice(("Supplier payment", "Transport", "Shop expenses")),
                            -rng.randint(30, 300) * STEP))
        raw.sort(key=lambda t: t[0])
        start = closing_balance - sum(a for _, _, a in raw)
        bal, lines, ok = start, [], 50_000 <= start <= 400_000
        for day, desc, amt in raw:
            bal += amt
            ok = ok and bal >= 10_000
            lines.append(BankLine(day, desc, amt, bal))
        if ok:
            return lines
    raise RuntimeError("could not generate a positive bank history")


def build() -> Fixtures:
    rng = random.Random(SEED)
    fx = Fixtures(as_of=AS_OF)
    fx.bank_lines = _bank_history(rng, STATEMENT_CLOSING_BALANCE)

    bill_seq = {s: start for s, (_, start) in _BILL_FORMATS.items()}
    invoice_seq = 1

    for n, (cash_in, cash_out) in enumerate(WEEK_TOTALS, start=1):
        start = _week_start(n)

        # Inflows: 8-14 shop receipts, multiples of ₹100, Monday to Saturday.
        k = rng.randint(8, 14)
        for amount in _split(rng, cash_in, k, 2_000):
            day = start + dt.timedelta(days=rng.randint(0, 5))
            fx.receipts.append(Receipt(day, f"Retail shop {rng.randint(1, 40):02d}",
                                       f"DD/SI/{invoice_seq:04d}", amount))
            invoice_seq += 1

        # Outflows: transport every week; salaries and rent in the week holding the 1st of a month.
        week_out = []
        week_out.append(Payment(start + dt.timedelta(days=rng.randint(0, 5)), "Transport contractor",
                                "transport", "weekly delivery runs", None, rng.randint(60, 120) * STEP))
        for d in (start + dt.timedelta(days=i) for i in range(7)):
            if d.day == 1:
                week_out.append(Payment(d, "Staff salaries", "salaries", "monthly salaries", None, SALARIES))
                week_out.append(Payment(d, "Godown rent", "rent", "monthly rent", None, GODOWN_RENT))
        for w, payee, note, amount in BIG_ORDERS:
            if w == n:
                fmt, _ = _BILL_FORMATS[payee]
                week_out.append(Payment(start + dt.timedelta(days=2), payee, "supplier", note,
                                        fmt.format(bill_seq[payee]), amount))
                bill_seq[payee] += 1
        remainder = cash_out - sum(p.amount for p in week_out)
        k = 2 if remainder < 120_000 else 3
        for payee, amount in zip(rng.sample(SUPPLIERS, k), _split(rng, remainder, k, 5_000)):
            fmt, _ = _BILL_FORMATS[payee]
            week_out.append(Payment(start + dt.timedelta(days=rng.randint(0, 5)), payee, "supplier",
                                    "stock purchase", fmt.format(bill_seq[payee]), amount))
            bill_seq[payee] += 1
        fx.payments.extend(week_out)

    # Self-checks on the generated data.
    for p in fx.payments:
        is_big = any(p.payee == b[1] and p.note == b[2] and p.amount == b[3] for b in BIG_ORDERS)
        if not is_big and p.amount >= BIG_PAYMENT_MIN:
            raise RuntimeError("a routine payment reached the big-payment threshold")
    for t in (*fx.receipts, *fx.payments):
        if t.amount <= 0 or t.amount % STEP:
            raise RuntimeError("generated amounts must be positive multiples of ₹100")
    fx.receipts.sort(key=lambda r: (r.date, r.invoice))
    fx.payments.sort(key=lambda p: (p.date, p.payee, p.amount))
    return fx
