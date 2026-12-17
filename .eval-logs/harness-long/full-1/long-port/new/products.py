"""Unit "products": port of old/lib/products.mjs."""
import math

from money import (UNDEF, get, is_integer, js_num_str, js_str, js_tonumber, js_truthy, parse_float, parse_int,
                   js_slice, v8_sort)
import store


def view(p):
    return {**p, "available": p["stock"] > 0}


def _u16(s):
    return s.encode("utf-16-be", "surrogatepass")


def list_products(req):
    db = store.db
    lst = [view(p) for p in db.products]
    q = req.get("q")
    if q:
        lst = [p for p in lst if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        lst = [p for p in lst if p["category"] == req.get("category")]
    mx = parse_float(req.get("maxPrice"))
    if js_truthy(mx):
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: _u16(p["name"]))
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        lst.sort(key=lambda p: -p["price"])
    if sort == "stock":
        v8_sort(lst, lambda a, b: -1 if js_num_str(a["stock"]) < js_num_str(b["stock"]) else 1)
    total = len(lst)
    lim = parse_int(req.get("limit"))
    limit = min(lim if js_truthy(lim) else 5, 50)
    pg = parse_int(req.get("page"))
    page = pg if js_truthy(pg) else 1
    items = js_slice(lst, (page - 1) * limit, page * limit)
    pages = math.ceil(total / limit) if math.isfinite(total / limit) else 0
    return 200, {"items": items, "total": total, "page": page, "pages": pages}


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
    delta = js_tonumber(get(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
