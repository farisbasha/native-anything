"""Unit "products": GET /api/products, GET /api/products/{sku}, PATCH /api/products/{sku}/stock."""
import functools
import math

import money as jsnum
import store


def view(p):
    return {**p, "available": p["stock"] > 0}


def list_products(req):
    lst = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        lst = [p for p in lst if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        lst = [p for p in lst if p["category"] == req.get("category")]
    mx = jsnum.parse_float(req.get("maxPrice"))
    if mx and mx == mx:
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: p["name"])
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        lst.sort(key=functools.cmp_to_key(lambda a, b: (b["price"] > a["price"]) - (b["price"] < a["price"])))
    if sort == "stock":
        lst = jsnum.v8_sort(lst, lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1)
    total = len(lst)
    lim = jsnum.parse_int10(req.get("limit"))
    limit = min(lim if lim == lim and lim != 0 else 5, 50)
    pg = jsnum.parse_int10(req.get("page"))
    page = pg if pg == pg and pg != 0 else 1
    items = lst[(page - 1) * limit:page * limit] if (page - 1) * limit >= 0 or True else []
    return 200, {"items": items, "total": total, "page": page, "pages": math.ceil(total / limit)}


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
    delta = jsnum.number(body.get("delta", jsnum.UNDEFINED)) if isinstance(body, dict) else jsnum.nan
    if not jsnum.is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = jsnum.norm(max(0, p["stock"] + delta))
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
