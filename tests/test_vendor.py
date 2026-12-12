"""Vendored files: every file listed in VENDOR.md exists and matches its SHA-256; nothing unlisted."""
import hashlib
import re
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
ROW = re.compile(r"^\| (\S+) \| (\S+) \| (\S+) \| ([0-9a-f]{64}) \|$")


def _rows():
    text = (SITE / "vendor" / "VENDOR.md").read_text(encoding="utf-8")
    return [ROW.match(line).groups() for line in text.splitlines() if ROW.match(line)]


def test_vendor_hashes_match():
    rows = _rows()
    assert len(rows) >= 10
    for path, pkg, version, digest in rows:
        f = SITE / path
        assert f.is_file(), path
        assert hashlib.sha256(f.read_bytes()).hexdigest() == digest, f"hash mismatch: {path}"


def test_no_unlisted_vendored_files():
    listed = {r[0] for r in _rows()} | {"vendor/VENDOR.md"}
    present = {p.relative_to(SITE).as_posix()
               for d in ("vendor", "fonts") for p in (SITE / d).rglob("*") if p.is_file()}
    assert present == listed


def test_pinned_versions():
    versions = {(pkg, version) for _, pkg, version, _ in _rows()}
    assert versions == {("gsap", "3.15.1"), ("@fontsource/instrument-serif", "5.3.1"),
                        ("@fontsource/inter-tight", "5.3.1"), ("@fontsource/ibm-plex-mono", "5.3.2"),
                        # redesign 2 (12 Dec 2026): pack A additions
                        ("@fontsource-variable/anybody", "5.3.1"), ("@fontsource/jetbrains-mono", "5.3.1"),
                        ("@fontsource/saira-stencil-one", "5.3.1"),
                        # style tile shootout only (dev dependencies, never loaded by index.html)
                        ("@fontsource/unbounded", "5.3.1"), ("@fontsource/fraunces", "5.3.1"), ("@fontsource/sora", "5.3.1"),
                        ("@fontsource/space-mono", "5.3.1"), ("@fontsource/syne", "5.3.1"), ("@fontsource/bodoni-moda", "5.3.1"),
                        ("@fontsource/dm-sans", "5.3.1")}


def test_shootout_fonts_not_in_app():
    """Font packs B and C are for the style tile only: index.html and the app CSS never load them."""
    for f in ("index.html", "css/tokens.css", "css/base.css", "css/stage.css", "css/dashboard.css"):
        assert "shootout" not in (SITE / f).read_text(encoding="utf-8"), f


def test_licences_present():
    for f in ("vendor/gsap/LICENSE.txt", "fonts/LICENSE-instrument-serif.txt", "fonts/LICENSE-inter-tight.txt",
              "fonts/LICENSE-ibm-plex-mono.txt", "fonts/LICENSE-anybody.txt", "fonts/LICENSE-jetbrains-mono.txt",
              "fonts/LICENSE-saira-stencil-one.txt"):
        assert (SITE / f).stat().st_size > 100, f
