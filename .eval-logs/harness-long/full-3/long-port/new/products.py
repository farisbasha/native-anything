"""Unit "products": GET /api/products, GET /api/products/{sku}, PATCH /api/products/{sku}/stock."""
import math

import store
from money import is_integer, js_number, js_slice, norm_num, parse_float, parse_int, prop, truthy


def view(p):
    return {**p, "available": p["stock"] > 0}


def v8_sort(a, cmp):
    """Array.prototype.sort for fewer than 64 items (V8: one run, binary insertion), so even an inconsistent comparator
    gives the same order."""
    n = len(a)
    if n < 2:
        return
    run = 2
    desc = cmp(a[1], a[0]) < 0
    if desc:
        while run < n and cmp(a[run], a[run - 1]) < 0:
            run += 1
        a[:run] = a[:run][::-1]
    else:
        while run < n and cmp(a[run], a[run - 1]) >= 0:
            run += 1
    for start in range(run, n):
        pivot = a[start]
        left, right = 0, start
        while left < right:
            mid = left + ((right - left) >> 1)
            if cmp(pivot, a[mid]) < 0:
                right = mid
            else:
                left = mid + 1
        for p in range(start, left, -1):
            a[p] = a[p - 1]
        a[left] = pivot


def list_products(req):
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
        lst.sort(key=lambda p: p["name"].encode("utf-16-be"))
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        v8_sort(lst, lambda a, b: b["price"] - a["price"])
    if sort == "stock":
        v8_sort(lst, lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1)
    total = len(lst)
    lim = parse_int(req.get("limit"))
    limit = min(lim if truthy(lim) else 5, 50)
    pg = parse_int(req.get("page"))
    page = pg if truthy(pg) else 1
    items = js_slice(lst, (page - 1) * limit, page * limit)
    return 200, {"items": items, "total": total, "page": page, "pages": norm_num(math.ceil(total / limit))}


def get_product(req):
    sku = req.params[0]
    for p in store.db.products:
        if p["sku"] == sku.lower():
            return 200, {"product": view(p)}
    return 404, {"error": f"no product {sku}"}


def patch_stock(req):
    sku = req.params[0]
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    if p is None:
        return 404, {"error": f"no product {sku}"}
    delta = js_number(prop(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = norm_num(max(0, p["stock"] + delta))
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
