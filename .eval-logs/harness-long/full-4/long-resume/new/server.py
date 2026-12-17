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
from money import INF, UNDEF, norm, num_str

sys.dont_write_bytecode = True


class Req:
    def __init__(self, params, query, body, headers):
        self.params = params
        self.query = query  # dict of lists; see get()
        self.body = body
        self.headers = headers  # case-insensitive: headers.get("idempotency-key")

    def get(self, name):
        """The first value of a query parameter, or None."""
        return self.query.get(name, [None])[0]


def _decode(g):
    if re.search(r"%(?![0-9a-fA-F]{2})", g):
        raise ValueError("URI malformed")
    return unquote(g, errors="strict")


def _num(s):
    return norm(float(s))


def _bad(s):
    raise ValueError(s)


def dumps(o):
    """JSON.stringify: undefined dropped, whole numbers without .0, NaN and Infinity as null, Dates as ISO strings."""
    if o is None or o is UNDEF:
        return "null"
    if o is True:
        return "true"
    if o is False:
        return "false"
    if isinstance(o, (int, float)):
        return "null" if o != o or o in (INF, -INF) else num_str(norm(o))
    if isinstance(o, str):
        return re.sub("[\\ud800-\\udfff]", lambda m: "\\u%04x" % ord(m.group()), json.dumps(o, ensure_ascii=False))
    if isinstance(o, datetime):
        return '"' + store.iso(o) + '"'
    if isinstance(o, (list, tuple)):
        return "[" + ",".join(dumps(e) for e in o) + "]"
    return "{" + ",".join(dumps(k) + ":" + dumps(v) for k, v in o.items() if v is not UNDEF) + "}"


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
                    body = json.loads(raw.decode("utf-8", "replace"), parse_int=_num, parse_float=_num, parse_constant=_bad) if raw else {}
                except ValueError:
                    return self.reply(400, {"error": "bad json"})
            query = parse_qs(url.query, keep_blank_values=True)
            try:
                result = handler(Req([_decode(g) for g in m.groups()], query, body, self.headers))
            except Exception:
                return self.reply(500, {"error": "internal error"})
            return self.reply(*result)
        return self.reply(404, {"error": "not found"})

    do_OPTIONS = do_HEAD = do_GET = do_POST = do_PATCH = do_DELETE = do_PUT = handle_any


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("PORT", "3001"))), Handler).serve_forever()
