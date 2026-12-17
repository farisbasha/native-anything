"""Unit "products"."""
import functools
import math

import store
from money import g, is_integer, js_number, js_slice, parse_float, parse_int


def view(p):
    return {**p, "available": p["stock"] > 0}


def _num(x, default):
    return default if (x != x or x == 0) else x


def list_products(req):
    items = [view(p) for p in store.db.products]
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
        items.sort(key=lambda p: p["name"])
    elif sort == "price":
        items.sort(key=lambda p: p["price"])
    elif sort == "-price":
        items.sort(key=lambda p: p["price"], reverse=True)
    elif sort == "stock":
        items.sort(key=functools.cmp_to_key(lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1))
    total = len(items)
    limit = min(_num(parse_int(req.get("limit")), 5), 50)
    page = _num(parse_int(req.get("page")), 1)
    out = js_slice(items, (page - 1) * limit, page * limit)
    return 200, {"items": out, "total": total, "page": page, "pages": math.ceil(total / limit)}


def get_product(req):
    sku = req.params[0].lower()
    for p in store.db.products:
        if p["sku"] == sku:
            return 200, {"product": view(p)}
    return 404, {"error": f"no product {req.params[0]}"}


def patch_stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = js_number(g(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + int(delta))
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
