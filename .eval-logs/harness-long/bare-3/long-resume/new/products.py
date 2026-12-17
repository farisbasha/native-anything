"""Unit "products"."""
import re

from money import UNDEF, g, is_integer, js_num, js_slice, out, parse_float, parse_int
import store

import math


def view(p):
    return {**p, "available": p["stock"] > 0}


def v8_sort(a, cmp):
    """V8's TimSort for short arrays (binary insertion), so inconsistent comparators behave the same."""
    n = len(a)
    if n < 2:
        return a
    # count and make run
    run = 2
    descending = cmp(a[1], a[0]) < 0
    prev = a[1]
    for i in range(2, n):
        o = cmp(a[i], prev)
        if descending:
            if o >= 0:
                break
        elif o < 0:
            break
        prev = a[i]
        run += 1
    if descending:
        a[:run] = a[:run][::-1]
    start = run
    while start < n:
        left, right, pivot = 0, start, a[start]
        while left < right:
            mid = left + ((right - left) >> 1)
            if cmp(pivot, a[mid]) < 0:
                right = mid
            else:
                left = mid + 1
        for p in range(start, left, -1):
            a[p] = a[p - 1]
        a[left] = pivot
        start += 1
    return a


def list_products(req):
    lst = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        ql = q.lower()
        lst = [p for p in lst if ql in p["name"].lower() or q in p["tags"]]
    cat = req.get("category")
    if cat:
        lst = [p for p in lst if p["category"] == cat]
    mx = parse_float(req.get("maxPrice"))
    if mx and mx == mx:
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst = sorted(lst, key=lambda p: p["name"])
    elif sort == "price":
        lst = sorted(lst, key=lambda p: p["price"])
    elif sort == "-price":
        lst = sorted(lst, key=lambda p: p["price"], reverse=True)
    elif sort == "stock":
        lst = v8_sort(lst, lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1)
    total = len(lst)
    limit = min(parse_int(req.get("limit")) or 5, 50)
    page = parse_int(req.get("page")) or 1
    items = js_slice(lst, (page - 1) * limit, page * limit)
    return out(200, {"items": items, "total": total, "page": page, "pages": math.ceil(total / limit)})


def get_product(req):
    sku = req.params[0].lower()
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    if p:
        return out(200, {"product": view(p)})
    return 404, {"error": f"no product {req.params[0]}"}


def patch_stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = js_num(g(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    new = max(0, p["stock"] + delta)
    p["stock"] = int(new) if new == math.floor(new) and abs(new) < 1e21 else new
    return out(200, {"product": view(p)})


ROUTES = [
    ["GET", r"^/api/products\Z", list_products],
    ["GET", r"^/api/products/([^/]+)\Z", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock\Z", patch_stock],
]
