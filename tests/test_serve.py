"""scripts/serve.py: traversal, listings, Host header, methods, headers, unknown types (§10.4)."""
import importlib.util
import os
import re
import socket
import threading
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("gapcast_serve", ROOT / "scripts" / "serve.py")
serve = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(serve)

REQUIRED_HEADERS = {
    "content-security-policy": serve.CSP_HEADER,
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "x-frame-options": "DENY",
    "cross-origin-opener-policy": "same-origin",
    "cross-origin-resource-policy": "same-origin",
    "cross-origin-embedder-policy": "require-corp",
    "cache-control": "no-store",
    "permissions-policy": serve.PERMISSIONS_POLICY,
}


def _start(site: Path):
    httpd = serve.Server(0, site)
    t = threading.Thread(target=httpd.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)
    t.start()
    return httpd


def raw(port, method="GET", path="/", host="default", extra=b"", version="HTTP/1.1"):
    """Send an exact request (no client-side normalising) and parse the reply."""
    if host == "default":
        host = f"127.0.0.1:{port}"
    req = f"{method} {path} {version}\r\n".encode("latin-1")
    if host is not None:
        req += f"Host: {host}\r\n".encode("latin-1")
    req += extra + b"\r\n"
    with socket.create_connection(("127.0.0.1", port), timeout=5) as s:
        s.sendall(req)
        data = b""
        while chunk := s.recv(65536):
            data += chunk
    head, _, body = data.partition(b"\r\n\r\n")
    lines = head.decode("latin-1").split("\r\n")
    status = int(lines[0].split(" ")[1])
    headers = {}
    for line in lines[1:]:
        k, _, v = line.partition(":")
        headers[k.strip().lower()] = v.strip()
    return status, headers, body


@pytest.fixture(scope="module")
def fake_site(tmp_path_factory):
    base = tmp_path_factory.mktemp("srv")
    (base / "outside.txt").write_text("TOP SECRET outside site", encoding="utf-8")
    (base / "outside.js").write_text("secret()", encoding="utf-8")
    site = base / "site"
    (site / "sub" / "dir").mkdir(parents=True)
    (site / "index.html").write_text("<!doctype html><title>t</title>", encoding="utf-8")
    (site / "app.js").write_text("console.log(1)", encoding="utf-8")
    (site / "font.woff2").write_bytes(b"wOF2fake")
    (site / "secret.txt").write_text("not served", encoding="utf-8")
    (site / "notes.md").write_text("not served", encoding="utf-8")
    (site / "tool.py").write_text("not served", encoding="utf-8")
    (site / ".hidden.js").write_text("hidden", encoding="utf-8")
    (site / "sub" / "dir" / "x.css").write_text("a{}", encoding="utf-8")
    symlink_made = False
    try:
        os.symlink(base / "outside.js", site / "link.js")
        symlink_made = True
    except (OSError, NotImplementedError):
        pass  # Windows without symlink privilege
    httpd = _start(site)
    yield httpd.server_address[1], symlink_made
    httpd.shutdown()
    httpd.server_close()


def test_binds_loopback_only(fake_site):
    httpd = serve.Server(0, ROOT / "site")
    try:
        assert httpd.server_address[0] == "127.0.0.1"
        assert serve.HOST == "127.0.0.1"
    finally:
        httpd.server_close()


def test_serves_allowed_files(fake_site):
    port, _ = fake_site
    for path, ctype in [("/", "text/html; charset=utf-8"), ("/index.html", "text/html; charset=utf-8"),
                        ("/app.js", "text/javascript"), ("/font.woff2", "font/woff2"),
                        ("/sub/dir/x.css", "text/css"), ("/app.js?scene=3", "text/javascript")]:
        status, h, body = raw(port, path=path)
        assert status == 200, path
        assert h["content-type"] == ctype
        assert int(h["content-length"]) == len(body)


def test_head_has_no_body(fake_site):
    port, _ = fake_site
    status, h, body = raw(port, "HEAD", "/app.js")
    assert status == 200 and body == b"" and h["content-length"] == str(len("console.log(1)"))


TRAVERSAL = [
    "/../outside.txt", "/../outside.js", "/%2e%2e/outside.js", "/%2E%2E%2Foutside.js", "/..%2foutside.js",
    "/..%5coutside.js", "/sub/../../outside.js", "/sub/dir/../../../outside.js", "/%252e%252e/outside.js",
    "/.%2e/outside.js", "/%2e./outside.js", "//outside.js", "/\\..\\outside.js", "/C:/Windows/win.ini",
    "/c:%5cwindows%5cwin.ini", "/index.html::$DATA", "/index.html.", "/index.html%20", "/index.html%00.js",
    "/app.js%00.png", "/INDEX~1.HTM", "/con.js", "/nul", "/aux.html", "/.hidden.js", "/%2ehidden.js",
    "http://127.0.0.1/index.html", "*", "/app.js/", "/./app.js", "/sub/./dir/x.css", "/%ff.js",
]


@pytest.mark.parametrize("path", TRAVERSAL)
def test_traversal_and_tricks_blocked(fake_site, path):
    port, _ = fake_site
    status, h, body = raw(port, path=path)
    assert status in (400, 404), (path, status)
    assert b"SECRET" not in body and b"secret()" not in body
    assert h.get("x-content-type-options") == "nosniff"


def test_symlink_out_of_site_blocked(fake_site):
    port, made = fake_site
    if not made:
        pytest.skip("this Windows account cannot create symlinks (so they cannot be planted either)")
    status, _, body = raw(port, path="/link.js")
    assert status == 404 and b"secret()" not in body


@pytest.mark.skipif(os.name != "nt", reason="directory junctions are Windows-only")
def test_junction_out_of_site_blocked(tmp_path):
    """A Windows directory junction (creatable without admin rights) pointing outside site/ is refused."""
    import subprocess
    outside = tmp_path / "outside_dir"
    outside.mkdir()
    (outside / "leak.js").write_text("secret()", encoding="utf-8")
    site = tmp_path / "site"
    site.mkdir()
    (site / "index.html").write_text("ok", encoding="utf-8")
    r = subprocess.run(["cmd", "/c", "mklink", "/J", str(site / "jdir"), str(outside)], capture_output=True)
    assert r.returncode == 0, r.stderr
    assert (site / "jdir" / "leak.js").exists()  # the junction really works
    httpd = _start(site)
    try:
        status, _, body = raw(httpd.server_address[1], path="/jdir/leak.js")
        assert status == 404 and b"secret()" not in body
    finally:
        httpd.shutdown()
        httpd.server_close()


@pytest.mark.parametrize("path", ["/sub", "/sub/", "/sub/dir/", "/sub/dir"])
def test_no_directory_listing(fake_site, path):
    port, _ = fake_site
    status, _, body = raw(port, path=path)
    assert status == 404
    assert b"x.css" not in body and b"<a" not in body


@pytest.mark.parametrize("path", ["/secret.txt", "/notes.md", "/tool.py"])
def test_unknown_types_404(fake_site, path):
    port, _ = fake_site
    assert raw(port, path=path)[0] == 404


@pytest.mark.parametrize("host", ["evil.example", "127.0.0.1", "localhost", "127.0.0.1:9", "LOCALHOST:x",
                                  "attacker.test:8000", ""])
def test_bad_host_rejected(fake_site, host):
    port, _ = fake_site
    status, h, _ = raw(port, path="/index.html", host=host)
    assert status == 421
    assert h["content-security-policy"] == serve.CSP_HEADER


def test_missing_host_rejected(fake_site):
    port, _ = fake_site
    assert raw(port, path="/index.html", host=None, version="HTTP/1.0")[0] == 421


def test_duplicate_host_rejected(fake_site):
    port, _ = fake_site
    extra = f"Host: 127.0.0.1:{port}\r\n".encode()
    assert raw(port, path="/index.html", extra=extra)[0] == 421


def test_localhost_name_allowed(fake_site):
    port, _ = fake_site
    assert raw(port, path="/index.html", host=f"localhost:{port}")[0] == 200


@pytest.mark.parametrize("method", ["POST", "PUT", "DELETE", "PATCH", "OPTIONS", "TRACE", "CONNECT", "PROPFIND", "FOO"])
def test_other_methods_405(fake_site, method):
    port, _ = fake_site
    status, h, _ = raw(port, method, "/index.html", extra=b"Content-Length: 0\r\n")
    assert status == 405
    assert h["allow"] == "GET, HEAD"


@pytest.mark.parametrize("path", ["/index.html", "/nope.js", "/../x"])
def test_security_headers_everywhere(fake_site, path):
    port, _ = fake_site
    _, h, _ = raw(port, path=path)
    for k, v in REQUIRED_HEADERS.items():
        assert h.get(k) == v, k
    assert "server" not in h


def test_error_body_does_not_echo_request(fake_site):
    port, _ = fake_site
    _, _, body = raw(port, path="/<script>alert(1)</script>.js")
    assert b"script" not in body


class _StuckStream:
    """A console in QuickEdit "Select" mode: any write blocks until someone presses Esc."""
    def __init__(self):
        self.release = threading.Event()
        self.writes = 0

    def write(self, text):
        self.writes += 1
        self.release.wait(30)
        return len(text)

    def flush(self):
        pass


def test_paused_console_cannot_freeze_requests(fake_site, monkeypatch):
    # Regression: a click in the server window used to freeze every request (each one blocked on its log line).
    port, _ = fake_site
    stuck = _StuckStream()
    monkeypatch.setattr(serve.sys, "stderr", stuck)
    try:
        for path in ("/", "/app.js", "/nope.js"):  # a 200, another 200, and a 404 (errors log too)
            status, _, _ = raw(port, path=path)  # raw() times out after 5 s if the server hangs
            assert status in (200, 404)
        assert stuck.writes == 0
    finally:
        stuck.release.set()


def test_request_log_only_with_flag(tmp_path, monkeypatch, capsys):
    (tmp_path / "index.html").write_text("<!doctype html><title>t</title>", encoding="utf-8")
    httpd = serve.Server(0, tmp_path, log_requests=True)
    t = threading.Thread(target=httpd.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)
    t.start()
    try:
        assert raw(httpd.server_address[1])[0] == 200
    finally:
        httpd.shutdown()
        httpd.server_close()
    assert '"GET / HTTP/1.1" 200' in capsys.readouterr().err


def test_handler_errors_are_silent_by_default(monkeypatch):
    stuck = _StuckStream()
    monkeypatch.setattr(serve.sys, "stderr", stuck)
    httpd = serve.Server(0, ROOT / "site")
    try:
        try:
            raise ConnectionAbortedError("client went away")
        except ConnectionAbortedError:
            httpd.handle_error(None, ("127.0.0.1", 1))  # must return at once, writing nothing
    finally:
        stuck.release.set()
        httpd.server_close()
    assert stuck.writes == 0


def test_disable_quick_edit_is_safe_without_console():
    assert serve.disable_quick_edit() in (True, False)  # pytest's stdin is not a console: must not raise


def test_meta_csp_matches_server_policy():
    pages = sorted((ROOT / "site").glob("*.html"))
    assert pages, "no HTML pages yet"
    for page in pages:
        html = page.read_text(encoding="utf-8")
        m = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)">', html)
        assert m, f"{page.name} has no CSP meta tag"
        assert m.group(1) == serve.CSP_META, page.name


def test_print_real_headers():
    """Prints every response header for one HTML, one JS and one font file (run with -s to see)."""
    httpd = _start(ROOT / "site")
    port = httpd.server_address[1]
    try:
        html = "/index.html" if (ROOT / "site" / "index.html").exists() else "/styletile.html"
        for path in (html, "/js/gc-core.js", "/fonts/inter-tight-latin-ext-500-normal.woff2"):
            status, h, _ = raw(port, path=path)
            assert status == 200, path
            print(f"\n--- GET {path} -> {status}")
            for k in sorted(h):
                print(f"  {k}: {h[k]}")
            for k, v in REQUIRED_HEADERS.items():
                assert h.get(k) == v
    finally:
        httpd.shutdown()
        httpd.server_close()


def test_many_parallel_requests_all_served():
    """The page loads about 25 files at once; none may be refused (the backlog was 5 before 12 Dec 2026)."""
    import concurrent.futures

    assert serve.Server.request_queue_size >= 64
    httpd = _start(ROOT / "site")
    port = httpd.server_address[1]
    files = ["/index.html", "/css/tokens.css", "/css/base.css", "/css/stage.css", "/css/dashboard.css",
             "/js/gc-core.js", "/js/gc-stage.js", "/js/gc-dashboard.js", "/data/demo.js"]
    try:
        with concurrent.futures.ThreadPoolExecutor(max_workers=60) as pool:
            statuses = list(pool.map(lambda i: raw(port, path=files[i % len(files)])[0], range(60)))
        assert statuses == [200] * 60
    finally:
        httpd.shutdown()
        httpd.server_close()
