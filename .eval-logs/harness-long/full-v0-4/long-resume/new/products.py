"""Unit "products" (old/lib/products.mjs)."""
import math

import store
from money import is_integer, js_number, js_slice, norm, parse_float, parse_int, v8_sort


def view(p):
    return {**p, "available": p["stock"] > 0}


def _list(req):
    lst = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        lst = [p for p in lst if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        lst = [p for p in lst if p["category"] == req.get("category")]
    mx = parse_float(req.get("maxPrice"))
    if mx:  # NaN and 0 are falsy
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: p["name"])
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        lst.sort(key=lambda p: -p["price"])
    if sort == "stock":
        v8_sort(lst, lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1)
    total = len(lst)
    limit = min(parse_int(req.get("limit")) or 5, 50)
    page = parse_int(req.get("page")) or 1
    items = js_slice(lst, (page - 1) * limit, page * limit)
    return 200, norm({"items": items, "total": total, "page": page, "pages": math.ceil(total / limit)})


def _get(req):
    sku = req.params[0].lower()
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    return (200, {"product": norm(view(p))}) if p else (404, {"error": f"no product {req.params[0]}"})


def _stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    if req.body is None:
        raise TypeError("body is null")
    delta = js_number(req.body.get("delta")) if isinstance(req.body, dict) else None
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": norm(view(p))}


ROUTES = [
    ["GET", r"^/api/products$", _list],
    ["GET", r"^/api/products/([^/]+)$", _get],
    ["PATCH", r"^/api/products/([^/]+)/stock$", _stock],
]
