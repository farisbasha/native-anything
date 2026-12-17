"""Unit "products"."""
import math
from functools import cmp_to_key

import store
from money import getp, is_integer, jsonable, js_slice, js_str, parse_float, parse_int, to_number, truthy, whole


def view(p):
    return {**p, "available": p["stock"] > 0}


def list_products(req):
    lst = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        lst = [p for p in lst if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        lst = [p for p in lst if p["category"] == req.get("category")]
    mx = parse_float(req.get("maxPrice")) if req.get("maxPrice") is not None else math.nan
    if mx and mx == mx:
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: p["name"])
    if sort == "price":
        lst.sort(key=cmp_to_key(lambda a, b: a["price"] - b["price"]))
    if sort == "-price":
        lst.sort(key=cmp_to_key(lambda a, b: b["price"] - a["price"]))
    if sort == "stock":
        lst.sort(key=cmp_to_key(lambda a, b: -1 if js_str(a["stock"]) < js_str(b["stock"]) else 1))
    total = len(lst)
    lim = parse_int(req.get("limit")) if req.get("limit") is not None else None
    limit = min(lim or 5, 50)
    pg = parse_int(req.get("page")) if req.get("page") is not None else None
    page = pg or 1
    items = js_slice(lst, (page - 1) * limit, page * limit)
    return 200, jsonable({"items": items, "total": total, "page": page, "pages": math.ceil(total / limit)})


def get_product(req):
    sku = req.params[0]
    p = next((x for x in store.db.products if x["sku"] == sku.lower()), None)
    return (200, jsonable({"product": view(p)})) if p else (404, {"error": f"no product {sku}"})


def patch_stock(req):
    sku = req.params[0]
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    if not p:
        return 404, {"error": f"no product {sku}"}
    delta = to_number(getp(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + whole(delta))
    return 200, jsonable({"product": view(p)})


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
