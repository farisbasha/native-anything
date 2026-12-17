"""Unit "products": GET /api/products, GET /api/products/{sku}, PATCH /api/products/{sku}/stock (old/lib/products.mjs)."""
import math

from money import (UNDEF, is_integer, js_number, js_slice, parse_float, parse_int, prop, utf16_key, v8_sort)
from store import db


def view(p):
    return {**p, "available": p["stock"] > 0}


def list_products(req):
    items = [view(p) for p in db.products]
    q = req.get("q")
    if q:
        items = [p for p in items if q.lower() in p["name"].lower() or q in p["tags"]]
    cat = req.get("category")
    if cat:
        items = [p for p in items if p["category"] == cat]
    mx = parse_float(req.get("maxPrice"))
    if mx and mx == mx:
        items = [p for p in items if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        items = sorted(items, key=lambda p: utf16_key(p["name"]))
    if sort == "price":
        items = sorted(items, key=lambda p: p["price"])
    if sort == "-price":
        items = sorted(items, key=lambda p: p["price"], reverse=True)
    if sort == "stock":
        items = v8_sort(items, lambda a, b: -1 if utf16_key(str(a["stock"])) < utf16_key(str(b["stock"])) else 1)
    total = len(items)
    lim = parse_int(req.get("limit"))
    limit = min(lim if (lim == lim and lim != 0) else 5, 50)
    pg = parse_int(req.get("page"))
    page = pg if (pg == pg and pg != 0) else 1
    out = js_slice(items, (page - 1) * limit, page * limit)
    pages = math.ceil(total / limit) if limit else (math.nan if total == 0 else math.inf)
    return 200, {"items": out, "total": total, "page": page, "pages": pages}


def get_product(req):
    sku = req.params[0].lower()
    for p in db.products:
        if p["sku"] == sku:
            return 200, {"product": view(p)}
    return 404, {"error": f"no product {req.params[0]}"}


def patch_stock(req):
    p = next((x for x in db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = js_number(prop(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
