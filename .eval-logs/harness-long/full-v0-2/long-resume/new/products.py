"""Unit "products" (old/lib/products.mjs)."""
import math
from functools import cmp_to_key

import store
from money import get, js_number, js_str, parse_float, parse_int


def view(p):
    return {**p, "available": p["stock"] > 0}


def list_products(req):
    db = store.db
    items = [view(p) for p in db.products]
    q = req.get("q")
    if q:
        items = [p for p in items if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        items = [p for p in items if p["category"] == req.get("category")]
    mx = parse_float(req.get("maxPrice"))
    if mx and mx == mx:
        items = [p for p in items if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        items.sort(key=cmp_to_key(lambda a, b: -1 if a["name"] < b["name"] else (1 if a["name"] > b["name"] else 0)))
    if sort == "price":
        items.sort(key=cmp_to_key(lambda a, b: a["price"] - b["price"]))
    if sort == "-price":
        items.sort(key=cmp_to_key(lambda a, b: b["price"] - a["price"]))
    if sort == "stock":
        items.sort(key=cmp_to_key(lambda a, b: -1 if js_str(a["stock"]) < js_str(b["stock"]) else 1))
    total = len(items)
    n = parse_int(req.get("limit"))
    limit = min(n if n == n and n != 0 else 5, 50)
    pg = parse_int(req.get("page"))
    page = pg if pg == pg and pg != 0 else 1
    out = items[(page - 1) * limit : page * limit]
    return 200, {"items": out, "total": total, "page": page, "pages": math.ceil(total / limit)}


def one(req):
    sku = req.params[0].lower()
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = js_number(get(req.body, "delta"))
    if not (isinstance(delta, int) or (delta == delta and abs(delta) != math.inf and delta == math.floor(delta))):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    if isinstance(delta, float) and abs(delta) < 2**53:
        delta = int(delta)
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", one],
    ["PATCH", r"^/api/products/([^/]+)/stock$", stock],
]
