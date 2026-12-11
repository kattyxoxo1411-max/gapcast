// Money and date formatting. Integer maths only.
// Mirrors engine/money.py rule for rule; tests/test_answer_key.py checks both give identical output.
// Not built on Intl.NumberFormat: its en-IN output uses a hyphen-minus and can vary between ICU versions.

const MINUS = "−"; // U+2212 MINUS SIGN
const RUPEE = "₹"; // U+20B9 INDIAN RUPEE SIGN
const LAKH = 100000;

const MON_SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MON_TITLE = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MON_LONG = ["January", "February", "March", "April", "May", "June", "July", "August",
  "September", "October", "November", "December"];
const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function requireInt(n) {
  if (typeof n !== "number" || !Number.isSafeInteger(n)) {
    throw new TypeError("money must be a whole number of rupees");
  }
  return n;
}

function groupIndian(digits) {
  if (digits.length <= 3) return digits;
  let head = digits.slice(0, -3);
  const tail = digits.slice(-3);
  const groups = [];
  while (head.length > 2) {
    groups.unshift(head.slice(-2));
    head = head.slice(0, -2);
  }
  if (head) groups.unshift(head);
  return groups.join(",") + "," + tail;
}

function sign(n) {
  return n < 0 ? MINUS : "";
}

// abs(n) / unit rounded half-up to 2 decimal places, returned in hundredths (integer).
function hundredths(n, unit) {
  const a = Math.abs(n) * 100;
  let q = Math.floor(a / unit);
  const r = a - q * unit;
  if (r * 2 >= unit) q += 1;
  return q;
}

function twoDpStripped(h) {
  const whole = Math.floor(h / 100);
  const frac = h % 100;
  if (frac === 0) return String(whole);
  return `${whole}.${String(frac).padStart(2, "0")}`.replace(/0+$/, "");
}

/** inr(-200000) -> "−₹2,00,000" */
export function inr(n) {
  requireInt(n);
  return `${sign(n)}${RUPEE}${groupIndian(String(Math.abs(n)))}`;
}

/** inrLakh(151800) -> "₹1.52 lakh" */
export function inrLakh(n) {
  requireInt(n);
  const h = hundredths(n, LAKH);
  return `${h ? sign(n) : ""}${RUPEE}${twoDpStripped(h)} lakh`;
}

/** axis(-200000) -> "−₹2L"; axis(0) -> "₹0" */
export function axis(n) {
  requireInt(n);
  if (n === 0) return `${RUPEE}0`;
  const h = hundredths(n, LAKH);
  return `${h ? sign(n) : ""}${RUPEE}${twoDpStripped(h)}L`;
}

/** Strict "YYYY-MM-DD" -> {y, m, d, dow} (dow: 0 = Monday). Throws on anything else. */
export function parseIso(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new TypeError("not an ISO date");
  const [y, m, d] = s.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) {
    throw new RangeError("not a real date");
  }
  return { y, m, d, dow: (t.getUTCDay() + 6) % 7 };
}

export function pad2(n) {
  return String(n).padStart(2, "0");
}

/** "21 DEC" */
export function weekLabel(iso) {
  const { m, d } = parseIso(iso);
  return `${pad2(d)} ${MON_SHORT[m - 1]}`;
}

/** "Mon 14 Dec 2026" */
export function longDate(iso) {
  const { y, m, d, dow } = parseIso(iso);
  return `${DAY_SHORT[dow]} ${d} ${MON_TITLE[m - 1]} ${y}`;
}

/** "14.12.2026" */
export function dotDate(iso) {
  const { y, m, d } = parseIso(iso);
  return `${pad2(d)}.${pad2(m)}.${y}`;
}

/** "21 December" */
export function dayMonthLong(iso) {
  const { m, d } = parseIso(iso);
  return `${d} ${MON_LONG[m - 1]}`;
}
