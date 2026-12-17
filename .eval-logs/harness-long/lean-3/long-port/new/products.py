"""Unit "products": GET /api/products, GET /api/products/{sku}, PATCH /api/products/{sku}/stock."""
import math

import store
from money import (NAN, jget, js_number, js_parse_float, js_parse_int, js_slice, js_string, u16key, v8_sort)


def view(p):
    return {**p, "available": p["stock"] > 0}


def _list(req):
    db = store.db
    lst = [view(p) for p in db.products]
    q = req.get("q")
    if q:
        lst = [p for p in lst if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        lst = [p for p in lst if p["category"] == req.get("category")]
    mx = js_parse_float(req.get("maxPrice"))
    if mx and mx == mx:
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: u16key(p["name"]))
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        lst.sort(key=lambda p: p["price"], reverse=True)
        # stable descending like b-a: reverse=True keeps equal elements in original order
    if sort == "stock":
        v8_sort(lst, lambda a, b: -1 if js_string(a["stock"]) < js_string(b["stock"]) else 1)
    total = len(lst)
    lim = js_parse_int(req.get("limit"))
    if lim != lim or lim == 0:
        lim = 5
    limit = min(lim, 50)
    page = js_parse_int(req.get("page"))
    if page != page or page == 0:
        page = 1
    items = js_slice(lst, (page - 1) * limit, page * limit)
    return 200, {"items": items, "total": total, "page": page, "pages": math.ceil(total / limit)}


def _get(req):
    sku = req.params[0].lower()
    for p in store.db.products:
        if p["sku"] == sku:
            return 200, {"product": view(p)}
    return 404, {"error": f"no product {req.params[0]}"}


def _stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = js_number(jget(req.body, "delta"))
    if delta != delta or delta in (math.inf, -math.inf) or delta != math.floor(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", _list],
    ["GET", r"^/api/products/([^/]+)$", _get],
    ["PATCH", r"^/api/products/([^/]+)/stock$", _stock],
]
