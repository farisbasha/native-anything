"""Unit "products" (old/lib/products.mjs)."""
import math

import store
from money import UNDEF, js_number, js_slice, parse_float, parse_int, prop, truthy, v8_sort


def view(p):
    return {**p, "available": p["stock"] > 0}


def find(sku):
    return next((p for p in store.db.products if p["sku"] == sku), None)


def list_products(req):
    items = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        items = [p for p in items if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        items = [p for p in items if p["category"] == req.get("category")]
    mx = parse_float(req.get("maxPrice"))
    if truthy(mx):
        items = [p for p in items if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        items = v8_sort(items, lambda a, b: -1 if a["name"] < b["name"] else (1 if a["name"] > b["name"] else 0))
    if sort == "price":
        items = v8_sort(items, lambda a, b: a["price"] - b["price"])
    if sort == "-price":
        items = v8_sort(items, lambda a, b: b["price"] - a["price"])
    if sort == "stock":
        items = v8_sort(items, lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1)
    total = len(items)
    lim = parse_int(req.get("limit"))
    limit = min(lim if truthy(lim) else 5, 50)
    pg = parse_int(req.get("page"))
    page = pg if truthy(pg) else 1
    page_items = js_slice(items, (page - 1) * limit, page * limit)
    return 200, {"items": page_items, "total": total, "page": page, "pages": math.ceil(total / limit)}


def get_product(req):
    p = find(req.params[0].lower())
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def patch_stock(req):
    p = find(req.params[0])
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = js_number(prop(req.body, "delta"))
    if isinstance(delta, float) and not (math.isfinite(delta) and delta.is_integer()):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
