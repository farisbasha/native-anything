"""Unit "products": GET /api/products, GET /api/products/{sku}, PATCH /api/products/{sku}/stock."""
import math

import store
from money import (NAN, num_str, is_integer, js_number, js_slice, parse_float, parse_int, prop)


def view(p):
    return {**p, "available": p["stock"] > 0}


def _cmp_stock(a, b):
    return -1 if num_str(a["stock"]) < num_str(b["stock"]) else 1


def v8_sort(a, cmp):
    """Array.prototype.sort for short arrays (binary insertion sort of V8), the comparator being inconsistent."""
    a = list(a)
    n = len(a)
    if n < 2:
        return a
    run = 2
    desc = cmp(a[1], a[0]) < 0
    prev = a[1]
    for i in range(2, n):
        o = cmp(a[i], prev)
        if desc:
            if o >= 0:
                break
        elif o < 0:
            break
        prev = a[i]
        run += 1
    if desc:
        a[:run] = reversed(a[:run])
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


def lst(req):
    items = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        items = [p for p in items if q.lower() in p["name"].lower() or q in p["tags"]]
    cat = req.get("category")
    if cat:
        items = [p for p in items if p["category"] == cat]
    mx = parse_float(req.get("maxPrice") or "")
    if mx and mx == mx:
        items = [p for p in items if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        items.sort(key=lambda p: p["name"])
    if sort == "price":
        items.sort(key=lambda p: p["price"])
    if sort == "-price":
        items.sort(key=lambda p: -p["price"])
    if sort == "stock":
        items = v8_sort(items, _cmp_stock)
    total = len(items)
    lim = parse_int(req.get("limit") or "")
    lim = 5 if (lim != lim or lim == 0) else lim
    limit = min(lim, 50)
    pg = parse_int(req.get("page") or "")
    page = 1 if (pg != pg or pg == 0) else pg
    out = js_slice(items, (page - 1) * limit, page * limit)
    return 200, {"items": out, "total": total, "page": page, "pages": math.ceil(total / limit)}


def get(req):
    sku = req.params[0]
    p = next((x for x in store.db.products if x["sku"] == sku.lower()), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {sku}"})


def patch(req):
    sku = req.params[0]
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    if not p:
        return 404, {"error": f"no product {sku}"}
    delta = js_number(prop(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", lst],
    ["GET", r"^/api/products/([^/]+)$", get],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch],
]
