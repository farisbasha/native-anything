"""Unit "products"."""
import math

import store
from money import NAN, UNDEF, g, is_integer, js, js_number, js_str, parse_float, parse_int, truthy


def view(p):
    return {**p, "available": p["stock"] > 0}


def js_slice(lst, a, b):
    n = len(lst)

    def rel(x):
        if x < 0:
            return max(n + x, 0)
        return min(x, n)
    return lst[rel(a):rel(b)]


def v8_sort(arr, cmp):
    """V8's TimSort for short arrays: one run, then binary insertion. Matters for inconsistent comparators."""
    n = len(arr)
    if n < 2:
        return arr
    a = list(arr)
    run = 2
    desc = cmp(a[1], a[0]) < 0
    prev = a[1]
    for i in range(2, n):
        cur = a[i]
        order = cmp(cur, prev)
        if desc:
            if order >= 0:
                break
        elif order < 0:
            break
        prev = cur
        run += 1
    if desc:
        a[:run] = a[:run][::-1]
    for start in range(run, n):
        left, right, pivot = 0, start, a[start]
        while left < right:
            mid = left + ((right - left) >> 1)
            if cmp(pivot, a[mid]) < 0:
                right = mid
            else:
                left = mid + 1
        a[left + 1:start + 1] = a[left:start]
        a[left] = pivot
    return a


def list_products(req):
    items = [view(p) for p in store.db.products]
    q = req.get("q")
    if truthy(q):
        items = [p for p in items if q.lower() in p["name"].lower() or q in p["tags"]]
    cat = req.get("category")
    if truthy(cat):
        items = [p for p in items if p["category"] == cat]
    mx = parse_float(req.get("maxPrice"))
    if truthy(mx):
        items = [p for p in items if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        items.sort(key=lambda p: p["name"].encode("utf-16-be"))
    if sort == "price":
        items.sort(key=lambda p: p["price"])
    if sort == "-price":
        items.sort(key=lambda p: -p["price"])
    if sort == "stock":
        items = v8_sort(items, lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1)
    total = len(items)
    lim = parse_int(req.get("limit"))
    limit = min(lim if truthy(lim) else 5, 50)
    pg = parse_int(req.get("page"))
    page = pg if truthy(pg) else 1
    out = js_slice(items, (page - 1) * limit, page * limit)
    return 200, js({"items": out, "total": total, "page": page, "pages": math.ceil(total / limit)})


def get_product(req):
    sku = req.params[0]
    for p in store.db.products:
        if p["sku"] == sku.lower():
            return 200, js({"product": view(p)})
    return 404, {"error": f"no product {sku}"}


def patch_stock(req):
    sku = req.params[0]
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    if not p:
        return 404, {"error": f"no product {sku}"}
    delta = js_number(g(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + int(delta))
    return 200, js({"product": view(p)})


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
