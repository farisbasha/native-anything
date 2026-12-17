"""Unit "products": port of old/lib/products.mjs."""
import math

import store
from money import get, is_integer, js_slice, number, parse_float, parse_int, to_str, truthy, u16, v8_sort


def view(p):
    return {**p, "available": p["stock"] > 0}


def _cmp_stock(a, b):
    return -1 if to_str(a["stock"]) < to_str(b["stock"]) else 1


def _list(req):
    items = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        items = [p for p in items if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        items = [p for p in items if p["category"] == req.get("category")]
    mx = parse_float(to_str(req.get("maxPrice")))
    if truthy(mx):
        items = [p for p in items if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        items = sorted(items, key=lambda p: u16(p["name"]))
    if sort == "price":
        items = sorted(items, key=lambda p: p["price"])
    if sort == "-price":
        items = sorted(items, key=lambda p: -p["price"])
    if sort == "stock":
        items = v8_sort(items, _cmp_stock)
    total = len(items)
    lim = parse_int(to_str(req.get("limit")))
    lim = lim if truthy(lim) else 5
    limit = min(lim, 50)
    pg = parse_int(to_str(req.get("page")))
    page = pg if truthy(pg) else 1
    out = js_slice(items, (page - 1) * limit, page * limit)
    return 200, {"items": out, "total": total, "page": page, "pages": math.ceil(total / limit)}


def list_products(req):
    return _list(req)


def get_product(req):
    sku = req.params[0].lower()
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def patch_stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = number(get(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
