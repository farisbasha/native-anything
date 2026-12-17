"""Unit "products": GET /api/products, GET /api/products/{sku}, PATCH /api/products/{sku}/stock."""
import math
from functools import cmp_to_key

import store
from money import bget, js_number, js_parse_float, js_parse_int, js_slice


def view(p):
    return {**p, "available": p["stock"] > 0}


def _stock_cmp(a, b):
    return -1 if str(_s(a["stock"])) < str(_s(b["stock"])) else 1


def _s(x):
    from money import js_tostring
    return js_tostring(x)


def list_products(req):
    items = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        items = [p for p in items if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        items = [p for p in items if p["category"] == req.get("category")]
    mx = js_parse_float(req.get("maxPrice"))
    if mx and not math.isnan(mx):
        items = [p for p in items if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        items.sort(key=lambda p: p["name"].encode("utf-16-be"))
    if sort == "price":
        items.sort(key=lambda p: p["price"])
    if sort == "-price":
        items.sort(key=lambda p: p["price"], reverse=True)
    if sort == "stock":
        items.sort(key=cmp_to_key(lambda a, b: -1 if _s(a["stock"]) < _s(b["stock"]) else 1))
    total = len(items)
    lim = req.get("limit")
    limit = (js_parse_int(lim) if lim is not None else None) or 5
    limit = min(limit, 50)
    pg = req.get("page")
    page = (js_parse_int(pg) if pg is not None else None) or 1
    page_items = js_slice(items, (page - 1) * limit, page * limit)
    return 200, {"items": page_items, "total": total, "page": page, "pages": math.ceil(total / limit)}


def get_product(req):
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
    delta = js_number(bget(req.body, "delta"))
    if isinstance(delta, float) and (math.isnan(delta) or math.isinf(delta) or delta != math.floor(delta)):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
