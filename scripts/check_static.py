"""Static checks on site/ (GAPCAST_BUILD.md §14 items 2-4, plus a few extra security rules).

Fails if HTML/CSS/JS outside vendor/ and data/ contains: a ₹ amount, an Indian-grouped number, a §3 amount
as a bare integer, a banned API, inline script/style/handlers, or an external URL.
Run:  python scripts/check_static.py      Exit code 1 on any finding.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
SKIP_DIRS = {"vendor", "data"}

# Every amount in GAPCAST_BUILD.md §3 (weekly table, claims, totals, opening balance, big payment).
SECTION3_AMOUNTS = {
    120000, 185000, 270000, 35000, 140000, 375000, 200000, 151800, 210000, 132000, 122000, 73800, 225000,
    134000, 31000, 17200, 205000, 128000, 46000, 94200, 190000, 148000, 88000, 136200, 170000, 197000,
    61000, 109200, 215000, 171000, 105000, 153200, 195000, 168000, 132000, 180200, 160000, 198000, 94000,
    142200, 161000, 118000, 166200, 167000, 151000, 199200, 165000, 176000, 224200, 2470000, 2414000,
    260000, 21500, 14800, 11900, 8600, 6200, 63000, 48200,
}

RULES = [
    ("rupee amount", re.compile(r"₹\s*[\d,]+")),
    ("Indian-grouped number", re.compile(r"\b\d{1,2},\d{2},\d{3}\b")),
    ("§3 amount as bare integer", re.compile(r"(?<![\w.#-])(" + "|".join(str(a) for a in sorted(SECTION3_AMOUNTS, reverse=True)) + r")(?![\w])")),
    ("innerHTML", re.compile(r"\binnerHTML\b")),
    ("outerHTML", re.compile(r"\bouterHTML\b")),
    ("insertAdjacentHTML", re.compile(r"\binsertAdjacentHTML\b")),
    ("document.write", re.compile(r"\bdocument\.write(ln)?\b")),
    ("eval(", re.compile(r"\beval\s*\(")),
    ("new Function", re.compile(r"\bnew\s+Function\b")),
    ("string setTimeout/setInterval", re.compile(r"\bset(Timeout|Interval)\s*\(\s*[\"'`]")),
    ("createContextualFragment/DOMParser", re.compile(r"\b(createContextualFragment|DOMParser|parseFromString)\b")),
    ("web storage / cookies", re.compile(r"\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b")),
    ("file input", re.compile(r"type\s*=\s*[\"']?file", re.I)),
    ("iframe/embed/object", re.compile(r"<\s*(iframe|embed|object)\b", re.I)),
    ("setAttribute style/on*", re.compile(r"setAttribute\(\s*[\"'](style|on\w+)[\"']", re.I)),
    ("javascript: URL", re.compile(r"javascript:", re.I)),
    ("window global assignment", re.compile(r"\bwindow\.[A-Za-z_$][\w$]*\s*=(?!=)")),
    ("fetch / XMLHttpRequest (site must work from file://)", re.compile(r"\bfetch\s*\(|\bXMLHttpRequest\b")),
    ("ES module import/export (classic scripts only)", re.compile(r"^\s*(import\s[\w{*]|import\s*\(|export\s+(default|const|function|class|\{))")),
]
# The one allowed global: the GC namespace, created in js/gc-core.js.
GLOBAL_OK = {("js/gc-core.js", "window.GC = GC;")}
HTML_RULES = [
    ('<script type="module">', re.compile(r"type\s*=\s*[\"']?module", re.I)),
    ("inline event handler", re.compile(r"\son\w+\s*=", re.I)),
    ('style="', re.compile(r"\sstyle\s*=", re.I)),
    ("inline <script> with content", re.compile(r"<script\b(?![^>]*\bsrc=)[^>]*>\s*\S", re.I)),
    ("inline <style>", re.compile(r"<style\b", re.I)),
]
URL_RE = re.compile(r"https?://[^\s\"'<>)]+", re.I)
ALLOWED_URLS = {"http://www.w3.org/2000/svg"}


def files():
    for p in sorted(SITE.rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(SITE)
        if rel.parts[0] in SKIP_DIRS:
            continue
        if p.suffix.lower() in {".html", ".css", ".js", ".svg", ".mjs"}:
            yield p, rel.as_posix()


def strip_comments_js(text: str) -> str:
    """Comments may mention banned APIs in prose; strip // and /* */ comments outside strings (simple scanner)."""
    out, i, n, quote = [], 0, len(text), None
    while i < n:
        c = text[i]
        if quote:
            out.append(c)
            if c == "\\" and i + 1 < n:
                out.append(text[i + 1]); i += 2; continue
            if c == quote:
                quote = None
            i += 1
        elif c in "\"'`":
            quote = c; out.append(c); i += 1
        elif text.startswith("//", i):
            j = text.find("\n", i); i = n if j < 0 else j
        elif text.startswith("/*", i):
            j = text.find("*/", i + 2); i = n if j < 0 else j + 2
        else:
            out.append(c); i += 1
    return "".join(out)


def main() -> int:
    findings = []
    count = 0
    for path, rel in files():
        count += 1
        raw = path.read_text(encoding="utf-8")
        code = strip_comments_js(raw) if path.suffix in {".js", ".mjs"} else re.sub(r"/\*.*?\*/", "", raw, flags=re.S)
        if path.suffix == ".html":
            code = re.sub(r"<!--.*?-->", "", raw, flags=re.S)
        for lineno, line in enumerate(code.splitlines(), 1):
            rules = RULES + (HTML_RULES if path.suffix == ".html" else [])
            for name, rx in rules:
                if name == "window global assignment" and (rel, line.strip()) in GLOBAL_OK:
                    continue
                if rx.search(line):
                    findings.append(f"{rel}:{lineno}: {name}: {line.strip()[:120]}")
            for url in URL_RE.findall(line):
                if url.rstrip(".,;") not in ALLOWED_URLS:
                    findings.append(f"{rel}:{lineno}: external URL: {url}")
    if findings:
        print("check_static: FAIL")
        for f in findings:
            print("  " + f)
        return 1
    print(f"check_static: PASS ({count} files scanned: no hard-coded money, banned APIs, modules, fetch, inline code or external URLs)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
