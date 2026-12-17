"""Unit "products"."""
import functools
import math

import store
from money import NAN, UNDEF, js_number, js_slice, js_str, parse_float, parse_int, prop


def view(p):
    return {**p, "available": p["stock"] > 0}


def _list(req):
    lst = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        lst = [p for p in lst if q.lower() in p["name"].lower() or q in p["tags"]]
    cat = req.get("category")
    if cat:
        lst = [p for p in lst if p["category"] == cat]
    mx = parse_float(req.get("maxPrice"))
    if mx and not math.isnan(mx):
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: p["name"].encode("utf-16-be", "surrogatepass"))
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        lst.sort(key=functools.cmp_to_key(lambda a, b: (b["price"] > a["price"]) - (b["price"] < a["price"])))
    if sort == "stock":
        lst.sort(key=functools.cmp_to_key(lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1))
    total = len(lst)
    limit = parse_int(req.get("limit"))
    limit = min(limit if limit and limit == limit else 5, 50)
    page = parse_int(req.get("page"))
    page = page if page and page == page else 1
    items = js_slice(lst, (page - 1) * limit, page * limit)
    return 200, {"items": items, "total": total, "page": page, "pages": math.ceil(total / limit)}


def _one(req):
    sku = req.params[0].lower()
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def _stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = js_number(prop(req.body, "delta"))
    if isinstance(delta, float) and not (math.isfinite(delta) and delta == math.floor(delta)):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + int(delta))
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", _list],
    ["GET", r"^/api/products/([^/]+)$", _one],
    ["PATCH", r"^/api/products/([^/]+)/stock$", _stock],
]
