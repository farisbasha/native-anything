"""Unit "products"."""
import math
from functools import cmp_to_key

import store
from money import is_integer, jget, js_parse_float, js_parse_int, js_str, js_to_number, route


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
    s = req.get("sort")
    if s == "name":
        lst.sort(key=lambda p: p["name"].encode("utf-16-be", "surrogatepass"))
    if s == "price":
        lst.sort(key=lambda p: p["price"])
    if s == "-price":
        lst.sort(key=lambda p: p["price"], reverse=True)
    if s == "stock":
        lst.sort(key=cmp_to_key(lambda a, b: -1 if js_str(a["stock"]) < js_str(b["stock"]) else 1))
    total = len(lst)
    lim = js_parse_int(req.get("limit"))
    limit = min(lim if lim == lim and lim != 0 else 5, 50)
    pg = js_parse_int(req.get("page"))
    page = pg if pg == pg and pg != 0 else 1
    items = lst[(page - 1) * limit : page * limit]
    return 200, {"items": items, "total": total, "page": page, "pages": math.ceil(total / limit)}


def _get(req):
    sku = req.params[0].lower()
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def _stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = js_to_number(jget(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", route(_list)],
    ["GET", r"^/api/products/([^/]+)$", route(_get)],
    ["PATCH", r"^/api/products/([^/]+)/stock$", route(_stock)],
]
