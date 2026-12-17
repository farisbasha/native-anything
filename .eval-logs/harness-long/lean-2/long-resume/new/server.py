"""The port: a route table on http.server (Python standard library only). Each unit of the plan lives in its own module
and exports ROUTES: [method, path pattern, handler(req)]. A handler returns (status, body) or (status, body, type)."""
import json
import os
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlsplit

import carts
import customers
import orders
import pricing
import products
import reports
import store
from money import dumps, norm_int

sys.dont_write_bytecode = True


def bad_const(_name):
    raise ValueError("not JSON")


def decode_uri(s):
    """decodeURIComponent: a bad escape or bad UTF-8 throws (a 500 in the original)."""
    if re.search(r"%(?![0-9a-fA-F]{2})", s):
        raise ValueError("URI malformed")
    return unquote(s, errors="strict")


def norm_path(p):
    """new URL(...).pathname: dot segments are resolved before routing."""
    if not re.search(r"(^|/)(\.|%2e)(\.|%2e)?(/|$)", p, re.I):
        return p
    out = []
    segs = p.split("/")
    for i, seg in enumerate(segs):
        low = seg.lower()
        if low in (".", "%2e"):
            if i == len(segs) - 1:
                out.append("")
        elif low in ("..", ".%2e", "%2e.", "%2e%2e"):
            if len(out) > 1:
                out.pop()
            if i == len(segs) - 1:
                out.append("")
        else:
            out.append(seg)
    return "/".join(out)


class Req:
    def __init__(self, params, query, body, headers):
        self.params = params
        self.query = query  # dict of lists; see get()
        self.body = body
        self.headers = headers  # case-insensitive: headers.get("idempotency-key")

    def header(self, name):
        """Node joins repeated headers with ', '; None when absent."""
        vals = self.headers.get_all(name)
        return ", ".join(vals) if vals else None

    def get(self, name):
        """The first value of a query parameter, or None."""
        return self.query.get(name, [None])[0]


def do_reset(_req):
    store.reset()
    return 200, {"ok": True}


TABLE = [
    ["POST", r"^/__reset$", do_reset],
    *products.ROUTES,
    *customers.ROUTES,
    *carts.ROUTES,
    *pricing.ROUTES,
    *orders.ROUTES,
    *reports.ROUTES,
]


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def reply(self, status, out=None, ctype="application/json"):
        data = b""
        if out is not None:
            data = (out if ctype != "application/json" else dumps(out)).encode("utf-8")
        self.send_response(status)
        self.send_header("content-type", ctype)
        if status not in (204, 304):
            self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def handle_any(self):
        url = urlsplit(self.path)
        path = norm_path(url.path)
        raw = self.rfile.read(int(self.headers.get("content-length") or 0))
        for method, pattern, handler in TABLE:
            m = re.match(pattern, path, re.ASCII) if method == self.command else None
            if not m:
                continue
            body = None
            if method != "GET":
                try:
                    body = json.loads(raw.decode("utf-8", "replace"), parse_constant=bad_const, parse_int=lambda t: norm_int(int(t))) if raw else {}
                except ValueError:
                    return self.reply(400, {"error": "bad json"})
            query = parse_qs(url.query, keep_blank_values=True)
            try:
                result = handler(Req([decode_uri(g) for g in m.groups()], query, body, self.headers))
            except Exception:
                return self.reply(500, {"error": "internal error"})
            return self.reply(*result)
        return self.reply(404, {"error": "not found"})

    do_GET = do_POST = do_PATCH = do_DELETE = do_PUT = do_OPTIONS = handle_any


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("PORT", "3001"))), Handler).serve_forever()
