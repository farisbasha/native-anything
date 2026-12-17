"""Unit "products"."""
import math

import store
from money import UNDEF, js_number, js_parse_float, js_parse_int, js_slice, prop, res


def view(p):
    return {**p, "available": p["stock"] > 0}


def list_products(req):
    items = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        items = [p for p in items if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        items = [p for p in items if p["category"] == req.get("category")]
    mx = js_parse_float(req.get("maxPrice"))
    if mx:
        items = [p for p in items if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        items.sort(key=lambda p: p["name"].encode("utf-16-be"))
    if sort == "price":
        items.sort(key=lambda p: p["price"])
    if sort == "-price":
        items.sort(key=lambda p: -p["price"])
    if sort == "stock":
        items.sort(key=lambda p: str(p["stock"]))
    total = len(items)
    limit = min(js_parse_int(req.get("limit")) or 5, 50)
    page = js_parse_int(req.get("page")) or 1
    out = js_slice(items, (page - 1) * limit, page * limit)
    return res(200, {"items": out, "total": total, "page": page, "pages": math.ceil(total / limit)})


def get_product(req):
    sku = req.params[0].lower()
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    return res(200, {"product": view(p)}) if p else res(404, {"error": f"no product {req.params[0]}"})


def patch_stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return res(404, {"error": f"no product {req.params[0]}"})
    delta = js_number(prop(req.body, "delta"))
    if isinstance(delta, float) and not (math.isfinite(delta) and delta == math.floor(delta)):
        return res(422, {"errors": {"delta": ["must be a whole number"]}})
    p["stock"] = max(0, p["stock"] + int(delta))
    return res(200, {"product": view(p)})


ROUTES = [
    ["GET", r"^/api/products\Z", list_products],
    ["GET", r"^/api/products/([^/]+)\Z", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock\Z", patch_stock],
]
