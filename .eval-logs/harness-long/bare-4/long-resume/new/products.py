"""Unit "products"."""
import math
import re

import store
from money import UNDEF, jget, js_number, js_parse_float, js_parse_int, js_sort, js_str


def view(p):
    d = dict(p)
    d["available"] = p["stock"] > 0
    return d


def _list(req):
    items = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        items = [p for p in items if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        items = [p for p in items if p["category"] == req.get("category")]
    mx = js_parse_float(req.get("maxPrice"))
    if mx:
        items = [p for p in items if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        items.sort(key=lambda p: p["name"].encode("utf-16-be", "surrogatepass"))
    elif sort == "price":
        items.sort(key=lambda p: p["price"])
    elif sort == "-price":
        items.sort(key=lambda p: -p["price"])
    elif sort == "stock":
        items = js_sort(items, lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1)
    total = len(items)
    limit = min(js_parse_int(req.get("limit")) or 5, 50)
    page = js_parse_int(req.get("page")) or 1
    start, end = int((page - 1) * limit), int(page * limit)
    out = items[start:end] if start < end or True else []
    if start < 0 or end < 0:
        n = len(items)
        s = max(n + start, 0) if start < 0 else min(start, n)
        e = max(n + end, 0) if end < 0 else min(end, n)
        out = items[s:e]
    return 200, {"items": out, "total": total, "page": page, "pages": math.ceil(total / limit)}


def _get(req):
    sku = req.params[0].lower()
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def _stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = js_number(jget(req.body, "delta"))
    if not (isinstance(delta, int) or (delta == delta and abs(delta) != math.inf and delta == math.floor(delta))):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", _list],
    ["GET", r"^/api/products/([^/]+)$", _get],
    ["PATCH", r"^/api/products/([^/]+)/stock$", _stock],
]
