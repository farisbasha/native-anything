"""Unit "products" (old/lib/products.mjs)."""
import math
from functools import cmp_to_key

import store
from money import has, js_number, js_parse_float, js_parse_int, js_tostring, prop, truthy


def view(p):
    return {**p, "available": p["stock"] > 0}


def _stock_cmp(a, b):
    return -1 if js_tostring(a["stock"]) < js_tostring(b["stock"]) else 1


def list_products(req):
    items = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        items = [p for p in items if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        items = [p for p in items if p["category"] == req.get("category")]
    mx = js_parse_float(req.get("maxPrice"))
    if truthy(mx):
        items = [p for p in items if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        items.sort(key=lambda p: p["name"])
    if sort == "price":
        items.sort(key=lambda p: p["price"])
    if sort == "-price":
        items.sort(key=lambda p: p["price"], reverse=True)
    if sort == "stock":
        items.sort(key=cmp_to_key(_stock_cmp))
    total = len(items)
    lim = js_parse_int(req.get("limit"))
    limit = min(lim if truthy(lim) else 5, 50)
    pg = js_parse_int(req.get("page"))
    page = pg if truthy(pg) else 1
    return 200, {"items": items[(page - 1) * limit:page * limit], "total": total, "page": page,
                 "pages": math.ceil(total / limit)}


def get_product(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0].lower()), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def patch_stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = js_number(prop(req.body, "delta")) if has(req.body, "delta") else math.nan
    if not (math.isfinite(delta) and delta == math.floor(delta)):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
