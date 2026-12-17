"""Unit "products" (old/lib/products.mjs)."""
import math

import store
from money import jsnum, parse_float, parse_int, to_number


def view(p):
    return {**p, "available": p["stock"] > 0}


def js_sort(a, cmp):
    """V8's TimSort for short arrays (run detection + binary insertion), so inconsistent comparators behave alike."""
    n = len(a)
    if n < 2:
        return
    run = 2
    if cmp(a[1], a[0]) < 0:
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
        a[left + 1:start + 1] = a[left:start]
        a[left] = pivot


def js_slice(lst, start, end):
    n = len(lst)

    def rel(x):
        return max(n + x, 0) if x < 0 else min(x, n)

    s, e = rel(start), rel(end)
    return lst[s:e]


def list_products(req):
    items = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        items = [p for p in items if q.lower() in p["name"].lower() or q in p["tags"]]
    cat = req.get("category")
    if cat:
        items = [p for p in items if p["category"] == cat]
    mx = parse_float(req.get("maxPrice"))
    if mx and not math.isnan(mx):
        items = [p for p in items if p["price"] <= mx]
    sort = req.get("sort")
    cmp = None
    if sort == "name":
        cmp = lambda a, b: -1 if a["name"] < b["name"] else (1 if a["name"] > b["name"] else 0)
    elif sort == "price":
        cmp = lambda a, b: a["price"] - b["price"]
    elif sort == "-price":
        cmp = lambda a, b: b["price"] - a["price"]
    elif sort == "stock":
        cmp = lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1
    if cmp:
        js_sort(items, cmp)
    total = len(items)
    lim = parse_int(req.get("limit"))
    limit = min(5 if (lim != lim or lim == 0) else lim, 50)
    pg = parse_int(req.get("page"))
    page = 1 if (pg != pg or pg == 0) else pg
    out = js_slice(items, (page - 1) * limit, page * limit)
    return 200, {"items": out, "total": total, "page": page, "pages": math.ceil(total / limit)}


def get_product(req):
    sku = req.params[0].lower()
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def patch_stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    body = req.body
    if body is None:
        raise TypeError("null body")
    delta = (to_number(body["delta"]) if "delta" in body else math.nan) if isinstance(body, dict) else math.nan
    if not (math.isfinite(delta) and delta == int(delta)):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = jsnum(max(0, p["stock"] + delta))
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
