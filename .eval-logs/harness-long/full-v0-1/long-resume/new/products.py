"""Unit "products" (old/lib/products.mjs)."""
import math
import re
from functools import cmp_to_key

import store


def view(p):
    return {**p, "available": p["stock"] > 0}


def parse_float(s):
    """JS parseFloat: longest numeric prefix, else NaN."""
    if s is None:
        return math.nan
    m = re.match(r"[ \t\n\r\v\f\u00a0\ufeff]*([+-]?(?:Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?))", s)
    if not m:
        return math.nan
    return float(m.group(1).replace("Infinity", "inf"))


def parse_int(s):
    """JS parseInt(s, 10): None when NaN."""
    if s is None:
        return None
    m = re.match(r"[ \t\n\r\v\f\u00a0\ufeff]*([+-]?\d+)", s)
    return int(m.group(1)) if m else None


def js_slice(lst, start, end):
    n = len(lst)
    start = max(n + start, 0) if start < 0 else min(start, n)
    end = max(n + end, 0) if end < 0 else min(end, n)
    return lst[start:end]


def u16(s):
    return s.encode("utf-16-be")


def js_number(v):
    """JS Number(v) for a JSON value; JSON-missing is passed as the string-less sentinel MISSING."""
    if v is MISSING:
        return math.nan
    if v is None:
        return 0
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, list):
        if not v:
            return 0
        if len(v) == 1 and not isinstance(v[0], (dict, list)):
            return js_number(MISSING if False else ("" if v[0] is None else v[0]))
        return math.nan
    if isinstance(v, dict):
        return math.nan
    s = v.strip(" \t\n\r\v\f\u00a0\ufeff\u2028\u2029")
    if s == "":
        return 0
    try:
        if re.fullmatch(r"0[xX][0-9a-fA-F]+", s):
            return int(s, 16)
        if re.fullmatch(r"0[bB][01]+", s):
            return int(s[2:], 2)
        if re.fullmatch(r"0[oO][0-7]+", s):
            return int(s[2:], 8)
        if re.fullmatch(r"[+-]?(Infinity)", s):
            return float(s.replace("Infinity", "inf"))
        if re.fullmatch(r"[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?", s):
            return float(s)
    except ValueError:
        pass
    return math.nan


MISSING = object()


def norm(x):
    if isinstance(x, float) and math.isfinite(x) and x == int(x):
        return int(x)
    return x


def list_products(req):
    lst = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        lst = [p for p in lst if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        lst = [p for p in lst if p["category"] == req.get("category")]
    mx = parse_float(req.get("maxPrice"))
    if mx and not math.isnan(mx):
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: u16(p["name"]))
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        lst.sort(key=cmp_to_key(lambda a, b: (b["price"] > a["price"]) - (b["price"] < a["price"])))
    if sort == "stock":
        lst.sort(key=cmp_to_key(lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1))
    total = len(lst)
    limit = min(parse_int(req.get("limit")) or 5, 50)
    page = parse_int(req.get("page")) or 1
    items = js_slice(lst, (page - 1) * limit, page * limit)
    return 200, {"items": items, "total": total, "page": page, "pages": math.ceil(total / limit)}


def get_product(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0].lower()), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def patch_stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    body = req.body
    if body is None:
        raise TypeError("null body")
    delta = js_number(body.get("delta", MISSING) if isinstance(body, dict) else MISSING)
    if isinstance(delta, float) and not (math.isfinite(delta) and delta == int(delta)):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = norm(max(0, p["stock"] + delta))
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
