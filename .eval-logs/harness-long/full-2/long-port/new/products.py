"""Unit "products" (old/lib/products.mjs)."""
import math

import money
import store
from money import UNDEF


def view(p):
    return {**p, "available": p["stock"] > 0}


def _stock_cmp(a, b):
    return -1 if money.js_str(a["stock"]) < money.js_str(b["stock"]) else 1


def v8_sort(lst, cmp):
    """Array.prototype.sort for short arrays as V8 does it (run detection, then binary insertion)."""
    n = len(lst)
    if n < 2:
        return lst
    run = 2
    desc = cmp(lst[1], lst[0]) < 0
    prev = lst[1]
    for i in range(2, n):
        order = cmp(lst[i], prev)
        if desc:
            if order >= 0:
                break
        elif order < 0:
            break
        prev = lst[i]
        run += 1
    if desc:
        lst[:run] = lst[:run][::-1]
    for start in range(run, n):
        pivot = lst[start]
        left, right = 0, start
        while left < right:
            mid = left + ((right - left) >> 1)
            if cmp(pivot, lst[mid]) < 0:
                right = mid
            else:
                left = mid + 1
        lst[left + 1:start + 1] = lst[left:start]
        lst[left] = pivot
    return lst


def list_products(req):
    lst = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        lq = q.lower()
        lst = [p for p in lst if lq in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        lst = [p for p in lst if p["category"] == req.get("category")]
    mx = money.parse_float(req.get("maxPrice"))
    if money.truthy(mx):
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst = v8_sort(lst, lambda a, b: -1 if a["name"] < b["name"] else 1 if a["name"] > b["name"] else 0)
    if sort == "price":
        lst = v8_sort(lst, lambda a, b: a["price"] - b["price"])
    if sort == "-price":
        lst = v8_sort(lst, lambda a, b: b["price"] - a["price"])
    if sort == "stock":
        lst = v8_sort(lst, _stock_cmp)
    total = len(lst)
    limit = money.parse_int(req.get("limit"))
    limit = min(limit if money.truthy(limit) else 5, 50)
    page = money.parse_int(req.get("page"))
    page = page if money.truthy(page) else 1
    items = money.js_slice(lst, (page - 1) * limit, page * limit)
    return 200, {"items": items, "total": total, "page": page, "pages": money.js_ceil(total / limit)}


def get_product(req):
    sku = req.params[0].lower()
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    if p:
        return 200, {"product": view(p)}
    return 404, {"error": f"no product {req.params[0]}"}


def patch_stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = money.js_number(money.get(req.body, "delta"))
    if not (math.isfinite(delta) and delta == math.floor(delta)):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
