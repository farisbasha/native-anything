"""Unit "products": GET /api/products, GET /api/products/{sku}, PATCH /api/products/{sku}/stock."""
import math

from money import (NAN, UNDEF, is_integer, js_number, js_parse_float, js_parse_int, js_slice, norm, prop, truthy, u16)
from store import db


def view(p):
    return {**p, "available": p["stock"] > 0}


def list_products(req):
    items = [view(p) for p in db.products]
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
        items.sort(key=lambda p: u16(p["name"]))
    if sort == "price":
        items.sort(key=lambda p: p["price"])
    if sort == "-price":
        items.sort(key=lambda p: -p["price"])
    if sort == "stock":
        items.sort(key=lambda p: u16(str(p["stock"])))
    total = len(items)
    limit = js_parse_int(req.get("limit"))
    limit = min(limit if truthy(limit) else 5, 50)
    page = js_parse_int(req.get("page"))
    page = page if truthy(page) else 1
    out = js_slice(items, (page - 1) * limit, page * limit)
    return 200, {"items": out, "total": total, "page": page, "pages": norm(math.ceil(total / limit))}


def get_product(req):
    sku = req.params[0]
    for p in db.products:
        if p["sku"] == sku.lower():
            return 200, {"product": view(p)}
    return 404, {"error": f"no product {sku}"}


def patch_stock(req):
    sku = req.params[0]
    p = next((x for x in db.products if x["sku"] == sku), None)
    if not p:
        return 404, {"error": f"no product {sku}"}
    delta = js_number(prop(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = norm(max(0, p["stock"] + delta))
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
