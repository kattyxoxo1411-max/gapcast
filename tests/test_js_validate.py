"""Runs scripts/test_validate.mjs: the browser-side validator must accept demo.json and reject tampered copies."""
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


def test_js_validator_rejects_tampered_data():
    node = shutil.which("node")
    if node is None:
        pytest.fail("node is not installed; it is needed to test the browser-side validator")
    run = subprocess.run([node, str(ROOT / "scripts" / "test_validate.mjs")], cwd=ROOT,
                         capture_output=True, text=True, encoding="utf-8", timeout=60)
    assert run.returncode == 0, run.stdout + run.stderr
    assert "PASS: validator accepts the real file and rejects every tampered copy" in run.stdout
