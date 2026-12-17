"""Unit "products"."""
import math

import store
from money import clean, is_nan, js_number, js_slice, js_truthy, parse_float, parse_int, prop


def view(p):
    return {**p, "available": p["stock"] > 0}


def v8_sort(a, cmp):
    """Array.prototype.sort of V8 for fewer than 64 elements (run detection + binary insertion), so that an
    inconsistent comparator gives the same order."""
    a = list(a)
    n = len(a)
    if n < 2:
        return a
    run = 2
    desc = cmp(a[1], a[0]) < 0
    prev = a[1]
    for i in range(2, n):
        o = cmp(a[i], prev)
        if (desc and o >= 0) or (not desc and o < 0):
            break
        prev = a[i]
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
        a[left + 1 : start + 1] = a[left:start]
        a[left] = pivot
    return a


def lst(req):
    items = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        ql = q.lower()
        items = [p for p in items if ql in p["name"].lower() or q in p["tags"]]
    cat = req.get("category")
    if cat:
        items = [p for p in items if p["category"] == cat]
    mx = parse_float(req.get("maxPrice") if req.get("maxPrice") is not None else None)
    if js_truthy(mx):
        items = [p for p in items if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        items = sorted(items, key=lambda p: p["name"])
    if sort == "price":
        items = sorted(items, key=lambda p: p["price"])
    if sort == "-price":
        items = sorted(items, key=lambda p: -p["price"])
    if sort == "stock":
        items = v8_sort(items, lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1)
    total = len(items)
    lim = parse_int(req.get("limit"))
    limit = min(lim if js_truthy(lim) else 5, 50)
    pg = parse_int(req.get("page"))
    page = pg if js_truthy(pg) else 1
    out = js_slice(items, (page - 1) * limit, page * limit)
    return 200, clean({"items": out, "total": total, "page": page, "pages": math.ceil(total / limit)})


def get(req):
    sku = req.params[0].lower()
    for p in store.db.products:
        if p["sku"] == sku:
            return 200, clean({"product": view(p)})
    return 404, {"error": f"no product {req.params[0]}"}


def stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    d = js_number(prop(req.body, "delta"))
    if is_nan(d) or d in (float("inf"), float("-inf")) or d != int(d):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    d = int(d) if abs(d) <= 2**53 else d
    p["stock"] = max(0, p["stock"] + d)
    return 200, clean({"product": view(p)})


ROUTES = [
    ["GET", r"^/api/products$", lst],
    ["GET", r"^/api/products/([^/]+)$", get],
    ["PATCH", r"^/api/products/([^/]+)/stock$", stock],
]
