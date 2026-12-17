"""The port: a route table on http.server (Python standard library only). Each unit of the plan lives in its own module
and exports ROUTES: [method, path pattern, handler(req)]. A handler returns (status, body) or (status, body, type)."""
import json
import math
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
from money import UNDEF, num_to_str

sys.dont_write_bytecode = True


_ESC = {'"': '\\"', "\\": "\\\\", "\b": "\\b", "\f": "\\f", "\n": "\\n", "\r": "\\r", "\t": "\\t"}


def _jstr(s):
    out = ['"']
    for ch in s:
        o = ord(ch)
        if ch in _ESC:
            out.append(_ESC[ch])
        elif o < 0x20 or 0xD800 <= o <= 0xDFFF:
            out.append("\\u%04x" % o)
        else:
            out.append(ch)
    out.append('"')
    return "".join(out)


def _keys(d):
    idx = [k for k in d if k.isascii() and k.isdigit() and (k == "0" or k[0] != "0") and int(k) < 4294967295]
    return sorted(idx, key=int) + [k for k in d if k not in set(idx)]


def dumps(v):
    """JSON.stringify: JS number formats, undefined/omitted values, dates as ISO strings."""
    if v is None or v != v and isinstance(v, float):
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, (int, float)):
        return "null" if isinstance(v, float) and not math.isfinite(v) else num_to_str(v)
    if isinstance(v, str):
        return _jstr(v)
    if isinstance(v, datetime):
        return '"' + store.iso(v) + '"'
    if isinstance(v, (list, tuple)):
        return "[" + ",".join("null" if x is UNDEF or callable(x) else dumps(x) for x in v) + "]"
    parts = []
    for k in _keys(v):
        x = v[k]
        if x is UNDEF or callable(x):
            continue
        parts.append(_jstr(k) + ":" + dumps(x))
    return "{" + ",".join(parts) + "}"


def _decode(g):
    if re.search(r"%(?![0-9a-fA-F]{2})", g):
        raise ValueError("URI malformed")
    return unquote(g, errors="strict")


def _no_const(c):
    raise ValueError(c)


def _int(s):
    n = int(s)
    return n if abs(n) < 2 ** 53 else float(n)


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
            text = out if ctype != "application/json" else dumps(out)
            data = text.encode("utf-16", "surrogatepass").decode("utf-16", "replace").encode("utf-8")
        self.send_response(status)
        self.send_header("content-type", ctype)
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def handle_any(self):
        url = urlsplit(self.path)
        segs = []
        for seg in url.path.split("/")[1:]:
            low = seg.lower().replace("%2e", ".")
            if low == "..":
                if len(segs) > 0:
                    segs.pop()
                if segs == [] or True:
                    pass
            elif low != ".":
                segs.append(seg)
        trail = url.path.split("/")[-1].lower().replace("%2e", ".") in (".", "..")
        npath = "/" + "/".join(segs) + ("/" if trail and segs else "")
        url = url._replace(path=npath)
        raw = self.rfile.read(int(self.headers.get("content-length") or 0))
        for method, pattern, handler in TABLE:
            m = re.match(pattern, url.path, re.ASCII) if method == self.command else None
            if not m:
                continue
            body = None
            if method != "GET":
                try:
                    body = json.loads(raw.decode("utf-8", "replace"), parse_constant=_no_const, parse_int=_int) if raw else {}
                except ValueError:
                    return self.reply(400, {"error": "bad json"})
            query = parse_qs(url.query, keep_blank_values=True)
            try:
                result = handler(Req([_decode(g) for g in m.groups()], query, body, self.headers))
            except Exception:
                return self.reply(500, {"error": "internal error"})
            return self.reply(*result)
        return self.reply(404, {"error": "not found"})

    do_GET = do_POST = do_PATCH = do_DELETE = do_PUT = handle_any


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("PORT", "3001"))), Handler).serve_forever()
