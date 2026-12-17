"""Unit "products": GET /api/products, GET /api/products/{sku}, PATCH /api/products/{sku}/stock."""
import math
import re
from functools import cmp_to_key

import store

_NUM = re.compile(r"^[+-]?([0-9]+\.?[0-9]*([eE][+-]?[0-9]+)?|\.[0-9]+([eE][+-]?[0-9]+)?)$")
_WS = " \t\n\r\x0b\x0c\u00a0\ufeff\u2028\u2029"


def view(p):
    return {**p, "available": p["stock"] > 0}


def parse_float(s):
    """JS parseFloat: longest numeric prefix, NaN when none."""
    if s is None:
        return math.nan
    m = re.match(r"^[" + _WS + r"]*([+-]?(Infinity|[0-9]+\.?[0-9]*(?:[eE][+-]?[0-9]+)?|\.[0-9]+(?:[eE][+-]?[0-9]+)?))", s)
    if not m:
        return math.nan
    t = m.group(1)
    if t.endswith("Infinity"):
        return -math.inf if t[0] == "-" else math.inf
    return float(t)


def parse_int(s):
    """JS parseInt(s, 10); NaN when no digits."""
    if s is None:
        return math.nan
    m = re.match(r"^[" + _WS + r"]*([+-]?[0-9]+)", s)
    return int(m.group(1)) if m else math.nan


def js_number(v):
    """JS Number(v) for a JSON value."""
    if v is None:
        return 0
    if isinstance(v, bool):
        return 1 if v else 0
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, str):
        s = v.strip(_WS)
        if s == "":
            return 0
        if _NUM.match(s):
            return float(s)
        if re.match(r"^0[xX][0-9a-fA-F]+$", s):
            return int(s, 16)
        if re.match(r"^0[bB][01]+$", s):
            return int(s, 2)
        if re.match(r"^0[oO][0-7]+$", s):
            return int(s, 8)
        if s in ("Infinity", "+Infinity"):
            return math.inf
        if s == "-Infinity":
            return -math.inf
        return math.nan
    if isinstance(v, list):
        if len(v) == 0:
            return 0
        if len(v) == 1:
            e = v[0]
            if e is None:
                return 0
            if isinstance(e, (list, dict)):
                return math.nan
            if isinstance(e, bool):
                return js_number("true" if e else "false")
            return js_number(e if isinstance(e, str) else e)
        return math.nan
    return math.nan


def is_integer(x):
    if isinstance(x, int):
        return True
    return not (math.isnan(x) or math.isinf(x)) and x == math.floor(x)


def js_slice(lst, start, end):
    n = len(lst)
    start = max(n + start, 0) if start < 0 else min(start, n)
    end = max(n + end, 0) if end < 0 else min(end, n)
    return lst[start:end]


def lst(req):
    items = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        items = [p for p in items if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        items = [p for p in items if p["category"] == req.get("category")]
    mx = parse_float(req.get("maxPrice"))
    if mx and not math.isnan(mx):
        items = [p for p in items if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        items.sort(key=lambda p: p["name"])
    if sort == "price":
        items.sort(key=lambda p: p["price"])
    if sort == "-price":
        items.sort(key=cmp_to_key(lambda a, b: (b["price"] - a["price"])))
    if sort == "stock":
        items.sort(key=cmp_to_key(lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1))
    total = len(items)
    li = parse_int(req.get("limit"))
    limit = min(li if (not isinstance(li, float) and li != 0) else 5, 50)
    pg = parse_int(req.get("page"))
    page = pg if (not isinstance(pg, float) and pg != 0) else 1
    out = js_slice(items, (page - 1) * limit, page * limit)
    return 200, {"items": out, "total": total, "page": page, "pages": math.ceil(total / limit)}


def get_one(req):
    sku = req.params[0]
    for p in store.db.products:
        if p["sku"] == sku.lower():
            return 200, {"product": view(p)}
    return 404, {"error": f"no product {sku}"}


def patch_stock(req):
    sku = req.params[0]
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    if not p:
        return 404, {"error": f"no product {sku}"}
    body = req.body
    if body is None:
        raise TypeError("null body")
    delta = js_number(body.get("delta", math.nan) if isinstance(body, dict) else math.nan)
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + int(delta))
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", lst],
    ["GET", r"^/api/products/([^/]+)$", get_one],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
