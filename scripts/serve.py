"""GapCast local server: serves the static files in site/ on 127.0.0.1 only. Python stdlib only.

Run:  python scripts/serve.py            then open http://127.0.0.1:8000/
      python scripts/serve.py --port 8001

Security (GAPCAST_BUILD.md §10.4):
- binds 127.0.0.1 only, never 0.0.0.0; refuses other processes sharing the port (Windows);
- Host header must be 127.0.0.1:<port> or localhost:<port>, else 421 (blocks DNS rebinding);
- GET and HEAD only, everything else 405 with an Allow header;
- files only from site/, through a strict path whitelist + real-path containment check;
  no directory listings, no hidden files, no unknown file types (all 404);
- security headers on every response, errors included; no Server banner.

Reliability (Windows): the server never writes to its console after start-up (request logging is off unless
--log is given) and turns off the console's QuickEdit mode. A click inside a console window pauses every
program writing to it, which used to freeze the whole site mid-pitch.
"""
from __future__ import annotations

import argparse
import os
import re
import socket
import socketserver
import sys
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote

ROOT =Path(__file__).resolve().parent.parent
SITE = Path(os.path.realpath(ROOT / "site"))
HOST = "127.0.0.1"
DEFAULT_PORT = 8000
MAX_FILE_BYTES = 20 * 1024 * 1024

# Same policy as the <meta> tag in site/index.html, plus frame-ancestors (only valid as a header).
CSP_META = ("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; "
            "connect-src 'none'; media-src 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'; "
            "manifest-src 'none'; base-uri 'none'; form-action 'none'; "
            "require-trusted-types-for 'script'; trusted-types 'none'")
CSP_HEADER = CSP_META + "; frame-ancestors 'none'"

PERMISSIONS_POLICY = ("camera=(), microphone=(), geolocation=(), payment=(), usb=(), "
                      "fullscreen=(self), screen-wake-lock=(self)")

SECURITY_HEADERS = (
    ("Content-Security-Policy", CSP_HEADER),
    ("X-Content-Type-Options", "nosniff"),
    ("Referrer-Policy", "no-referrer"),
    ("X-Frame-Options", "DENY"),
    ("Cross-Origin-Opener-Policy", "same-origin"),
    ("Cross-Origin-Resource-Policy", "same-origin"),
    ("Cross-Origin-Embedder-Policy", "require-corp"),
    ("Cache-Control", "no-store"),
    ("Permissions-Policy", PERMISSIONS_POLICY),
)

MIME = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css",
    ".js": "text/javascript",
    ".json": "application/json",
    ".woff2": "font/woff2",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
}

# Each path segment: letters, digits, '_', '-', '.', never starting or ending with '.'.
# This alone rules out '..', hidden files, '%', '\', ':', '~', spaces, NUL and empty segments.
_SEG = r"[A-Za-z0-9_-](?:[A-Za-z0-9._-]*[A-Za-z0-9_-])?"
SAFE_PATH = re.compile(rf"/(?:{_SEG}/)*(?:{_SEG})?")
# Windows device names (CON, NUL, COM1...) are never files.
RESERVED = re.compile(r"(?i)^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$")


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.0"  # one request per connection: nothing to hold open
    timeout = 15                   # seconds; drops idle or slow clients

    # ---- responses -------------------------------------------------------
    def send_response(self, code, message=None):
        # Same as the base class but without the Server header (no version banner).
        self.log_request(code)
        self.send_response_only(code, message)
        self.send_header("Date", self.date_time_string())

    def _security_headers(self):
        for name, value in SECURITY_HEADERS:
            self.send_header(name, value)

    def send_error(self, code, message=None, explain=None):
        """Plain-text errors with the security headers; never echoes request data back."""
        try:
            phrase = HTTPStatus(code).phrase
        except ValueError:
            phrase = "Error"
        body = f"{code} {phrase}\n".encode("ascii")
        self.close_connection = True
        self.send_response(code, phrase)
        self._security_headers()
        if code == 405:
            self.send_header("Allow", "GET, HEAD")
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Connection", "close")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def log_message(self, format, *args):
        # Off by default: a paused console (a click in the window) would block this write and freeze the
        # request. With --log, terminal only (stderr); Python 3.12 already escapes control characters.
        if self.server.log_requests:
            sys.stderr.write(f"{self.address_string()} [{self.log_date_time_string()}] {format % args}\n")

    # ---- request handling --------------------------------------------------
    def _host_ok(self) -> bool:
        hosts = self.headers.get_all("Host") or []
        return len(hosts) == 1 and hosts[0] in self.server.allowed_hosts

    def do_GET(self):
        self._serve(head=False)

    def do_HEAD(self):
        self._serve(head=True)

    def __getattr__(self, name):
        # Any other method (POST, PUT, DELETE, OPTIONS, TRACE, made-up ones...) -> 405, not 501.
        if name.startswith("do_"):
            return self._not_allowed
        raise AttributeError(name)

    def _not_allowed(self):
        if not self._host_ok():
            return self.send_error(421)
        self.send_error(405)

    def _resolve(self) -> Path | None:
        target = self.path
        if not target.startswith("/"):
            return None  # absolute-form or garbage request targets
        path = target.split("?", 1)[0].split("#", 1)[0]
        try:
            path = unquote(path, errors="strict")
        except UnicodeDecodeError:
            return None
        if path == "/":
            path = "/index.html"
        if not SAFE_PATH.fullmatch(path):
            return None
        segments = path[1:].split("/")
        if "" in segments:
            return None  # trailing slash or empty segment: directories are never served
        if any(RESERVED.match(s) for s in segments):
            return None
        site: Path = self.server.site
        try:
            real = Path(os.path.realpath(site.joinpath(*segments), strict=True))
        except (OSError, ValueError):
            return None
        if not real.is_relative_to(site) or real == site or not real.is_file():
            return None  # outside site/ (symlinks included), a directory, or not a regular file
        if real.suffix.lower() not in MIME:
            return None
        return real

    def _serve(self, head: bool):
        if not self._host_ok():
            return self.send_error(421)
        real = self._resolve()
        if real is None:
            return self.send_error(404)
        try:
            size = real.stat().st_size
            if size > MAX_FILE_BYTES:
                return self.send_error(404)
            data = b"" if head else real.read_bytes()
        except OSError:
            return self.send_error(404)
        self.send_response(200)
        self._security_headers()
        self.send_header("Content-Type", MIME[real.suffix.lower()])
        self.send_header("Content-Length", str(size))
        self.end_headers()
        if not head:
            self.wfile.write(data)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    # The page asks for about 25 files at once. socketserver's default backlog of 5 let Windows refuse
    # connections on a busy laptop (seen once: tokens.css, ERR_CONNECTION_REFUSED). 64 leaves headroom.
    request_queue_size = 64
    allow_reuse_address = False  # on Windows, SO_REUSEADDR would let another program grab the port

    def __init__(self, port: int, site: Path = SITE, log_requests: bool = False):
        self.site = Path(os.path.realpath(site))
        self.log_requests = log_requests
        super().__init__((HOST, port), Handler)
        real_port = self.server_address[1]
        self.allowed_hosts = {f"127.0.0.1:{real_port}", f"localhost:{real_port}"}

    def handle_error(self, request, client_address):
        # A browser dropping a connection mid-transfer is normal. socketserver would print a traceback,
        # and a paused console would block that print; print it only with --log.
        if self.log_requests:
            super().handle_error(request, client_address)

    def server_bind(self):
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):  # Windows: no other socket may share this port
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        socketserver.TCPServer.server_bind(self)  # skips HTTPServer's reverse-DNS lookup
        self.server_name, self.server_port = HOST, self.server_address[1]


def disable_quick_edit() -> bool:
    """Windows only: turn off QuickEdit (click-to-select) for this console, so a click can't pause the server.
    Returns True if the console mode was changed. Does nothing without a console (tests, pipes)."""
    if os.name != "nt":
        return False
    import ctypes
    from ctypes import wintypes
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel32.GetStdHandle.restype = wintypes.HANDLE
    handle = kernel32.GetStdHandle(-10)  # STD_INPUT_HANDLE
    mode = wintypes.DWORD()
    if not handle or not kernel32.GetConsoleMode(handle, ctypes.byref(mode)):
        return False
    ENABLE_QUICK_EDIT_MODE, ENABLE_EXTENDED_FLAGS = 0x0040, 0x0080
    return bool(kernel32.SetConsoleMode(handle, (mode.value | ENABLE_EXTENDED_FLAGS) & ~ENABLE_QUICK_EDIT_MODE))


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Serve site/ on 127.0.0.1 only.")
    ap.add_argument("--port", type=int, default=DEFAULT_PORT)
    ap.add_argument("--log", action="store_true", help="print one line per request (off by default)")
    args = ap.parse_args(argv)
    if not 1024 <= args.port <= 65535:
        ap.error("port must be 1024-65535")
    try:
        httpd = Server(args.port, log_requests=args.log)
    except OSError as e:
        print(f"Could not start on 127.0.0.1:{args.port}: {e}. Is GapCast already running?", file=sys.stderr)
        return 1
    print(f"GapCast is running at http://127.0.0.1:{args.port}/  (offline, this computer only)", flush=True)
    print("Keep this window open during the pitch. Press Ctrl+C to stop.", flush=True)
    disable_quick_edit()
    try:
        httpd.serve_forever(poll_interval=0.5)
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        httpd.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
