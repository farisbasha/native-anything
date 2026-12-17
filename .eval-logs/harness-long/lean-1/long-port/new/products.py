"""Unit "products": GET /api/products, GET /api/products/{sku}, PATCH /api/products/{sku}/stock."""
import math

import store
from money import UNDEF, getp, is_integer, js_number, parse_float, parse_int, u16, v8sort


def view(p):
    return {**p, "available": p["stock"] > 0}


def jsslice(lst, start, end):
    n = len(lst)
    s = max(n + start, 0) if start < 0 else min(start, n)
    e = max(n + end, 0) if end < 0 else min(end, n)
    return lst[s:e] if s < e else []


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
        v8sort(items, lambda a, b: -1 if u16(a["name"]) < u16(b["name"]) else (1 if u16(a["name"]) > u16(b["name"]) else 0))
    if sort == "price":
        v8sort(items, lambda a, b: a["price"] - b["price"])
    if sort == "-price":
        v8sort(items, lambda a, b: b["price"] - a["price"])
    if sort == "stock":
        v8sort(items, lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1)
    total = len(items)
    pl = parse_int(req.get("limit"))
    limit = min(pl if (not isinstance(pl, float) and pl) else 5, 50)
    pg = parse_int(req.get("page"))
    page = pg if (not isinstance(pg, float) and pg) else 1
    out = jsslice(items, (page - 1) * limit, page * limit)
    return 200, {"items": out, "total": total, "page": page, "pages": math.ceil(total / limit)}


def one(req):
    sku = req.params[0].lower()
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = js_number(getp(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", lst],
    ["GET", r"^/api/products/([^/]+)$", one],
    ["PATCH", r"^/api/products/([^/]+)/stock$", stock],
]
