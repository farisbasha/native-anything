import math
from functools import cmp_to_key

import store
from money import UNDEF, is_integer, js_slice, number, parse_float, parse_int, prop, truthy


def view(p):
    return {**p, "available": p["stock"] > 0}


def _find(sku):
    return next((p for p in store.db.products if p["sku"] == sku), None)


def _list(req):
    lst = [view(p) for p in store.db.products]
    q = req.get("q")
    if truthy(q):
        lst = [p for p in lst if q.lower() in p["name"].lower() or q in p["tags"]]
    if truthy(req.get("category")):
        lst = [p for p in lst if p["category"] == req.get("category")]
    mx = parse_float(req.get("maxPrice"))
    if truthy(mx):
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: p["name"])
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        lst.sort(key=lambda p: p["price"], reverse=True)
    if sort == "stock":
        lst.sort(key=cmp_to_key(lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1))
    total = len(lst)
    lim = parse_int(req.get("limit"))
    limit = min(lim if truthy(lim) else 5, 50)
    pg = parse_int(req.get("page"))
    page = pg if truthy(pg) else 1
    items = js_slice(lst, (page - 1) * limit, page * limit)
    return 200, {"items": items, "total": total, "page": page, "pages": -(-total // limit)}


def _get(req):
    p = _find(req.params[0].lower())
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def _stock(req):
    p = _find(req.params[0])
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = number(prop(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", _list],
    ["GET", r"^/api/products/([^/]+)$", _get],
    ["PATCH", r"^/api/products/([^/]+)/stock$", _stock],
]
