"""Unit "products": GET /api/products, GET /api/products/{sku}, PATCH /api/products/{sku}/stock."""
import math
from functools import cmp_to_key

import store
from money import UNDEFINED, is_integer, js_slice, num, parse_float, parse_int, to_number


def view(p):
    return {**p, "price": num(p["price"]), "available": p["stock"] > 0}


def list_products(req):
    items = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        items = [p for p in items if q.lower() in p["name"].lower() or q in p["tags"]]
    cat = req.get("category")
    if cat:
        items = [p for p in items if p["category"] == cat]
    mx = parse_float(req.get("maxPrice"))
    if mx and not math.isnan(mx):
        items = [p for p in items if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        items.sort(key=cmp_to_key(lambda a, b: -1 if a["name"] < b["name"] else (1 if a["name"] > b["name"] else 0)))
    if sort == "price":
        items.sort(key=lambda p: p["price"])
    if sort == "-price":
        items.sort(key=lambda p: -p["price"])
    if sort == "stock":
        items.sort(key=cmp_to_key(lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1))
    total = len(items)
    lim = parse_int(req.get("limit"))
    limit = min(lim if (not isinstance(lim, float) and lim != 0) else 5, 50)
    pg = parse_int(req.get("page"))
    page = pg if (not isinstance(pg, float) and pg != 0) else 1
    out = js_slice(items, (page - 1) * limit, page * limit)
    return 200, {"items": out, "total": total, "page": page, "pages": math.ceil(total / limit)}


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
    body = req.body
    if body is None:
        raise TypeError("null body")
    delta = to_number(body.get("delta", UNDEFINED)) if isinstance(body, dict) else to_number(UNDEFINED)
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + int(delta))
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
