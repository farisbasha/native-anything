"""Unit "products": port of old/lib/products.mjs."""
import math

import store
from money import (UNDEF, gv, js_number, js_slice, numstr, parse_float, parse_int, u16key, v8_sort)


def view(p):
    return {**p, "available": p["stock"] > 0}


def find(sku):
    return next((p for p in store.db.products if p["sku"] == sku), None)


def list_products(req):
    lst = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        lst = [p for p in lst if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        lst = [p for p in lst if p["category"] == req.get("category")]
    mx = parse_float(req.get("maxPrice") if req.get("maxPrice") is not None else "null")
    if mx and mx == mx:
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: u16key(p["name"]))
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        lst.sort(key=lambda p: p["price"], reverse=True)
    if sort == "stock":
        lst = v8_sort(lst, lambda a, b: -1 if numstr(a["stock"]) < numstr(b["stock"]) else 1)
    total = len(lst)
    lim = parse_int(req.get("limit") if req.get("limit") is not None else "null")
    limit = min(lim if (lim == lim and lim != 0) else 5, 50)
    pg = parse_int(req.get("page") if req.get("page") is not None else "null")
    page = pg if (pg == pg and pg != 0) else 1
    items = js_slice(lst, (page - 1) * limit, page * limit)
    ratio = total / limit if limit not in (math.inf, -math.inf) else (0.0 if limit > 0 else -0.0)
    pages = math.ceil(ratio)
    return 200, {"items": items, "total": total, "page": page, "pages": pages}


def get_product(req):
    p = find(req.params[0].lower())
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def patch_stock(req):
    p = find(req.params[0])
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = js_number(gv(req.body, "delta"))
    if not (isinstance(delta, int) or (isinstance(delta, float) and math.isfinite(delta) and delta == math.floor(delta))):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
