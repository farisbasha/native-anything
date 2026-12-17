"""The port: a route table on http.server (Python standard library only). Each unit of the plan lives in its own module
and exports ROUTES: [method, path pattern, handler(req)]. A handler returns (status, body) or (status, body, type)."""
import json
import os
import re
import sys
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlsplit

import carts
import customers
import orders
import pricing
import products
import reports
import store
from money import UNDEF, norm_num

sys.dont_write_bytecode = True


def plain(v):
    """Make a value what JSON.stringify would write: integral floats as ints, dates as ISO strings, undefined left out."""
    if isinstance(v, dict):
        return {k: plain(x) for k, x in v.items() if x is not UNDEF}
    if isinstance(v, list):
        return [plain(x) for x in v]
    if isinstance(v, datetime):
        return store.iso(v)
    if isinstance(v, float):
        return None if v != v or abs(v) == float("inf") else norm_num(v)
    return v


class Req:
    def __init__(self, params, query, body, headers):
        self.params = params
        self.query = query  # dict of lists; see get()
        self.body = body
        self.headers = headers  # case-insensitive: headers.get("idempotency-key")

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
            data = (out if ctype != "application/json" else json.dumps(plain(out), ensure_ascii=False, separators=(",", ":"))).encode("utf-8")
        self.send_response(status)
        self.send_header("content-type", ctype)
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def handle_any(self):
        url = urlsplit(self.path)
        raw = self.rfile.read(int(self.headers.get("content-length") or 0))
        for method, pattern, handler in TABLE:
            m = re.match(pattern, url.path, re.ASCII) if method == self.command else None
            if not m:
                continue
            body = None
            if method != "GET":
                try:
                    body = json.loads(raw) if raw else {}
                except ValueError:
                    return self.reply(400, {"error": "bad json"})
            query = parse_qs(url.query, keep_blank_values=True)
            try:
                result = handler(Req([unquote(g) for g in m.groups()], query, body, self.headers))
            except Exception:
                return self.reply(500, {"error": "internal error"})
            return self.reply(*result)
        return self.reply(404, {"error": "not found"})

    do_GET = do_POST = do_PATCH = do_DELETE = do_PUT = handle_any


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("PORT", "3001"))), Handler).serve_forever()
