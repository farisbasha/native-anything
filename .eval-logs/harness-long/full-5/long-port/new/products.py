"""Unit "products": GET /api/products, GET /api/products/{sku}, PATCH /api/products/{sku}/stock."""
import math

import store
from money import NAN, bget, is_integer, js_number, js_slice, parse_float, parse_int, truthy


def view(p):
    return {**p, "available": p["stock"] > 0}


def utf16(s):
    return s.encode("utf-16-be", "surrogatepass")


def v8_sort(items, cmp):
    """V8's Array.prototype.sort for short arrays (run detection + binary insertion), which an inconsistent
    comparator makes visible."""
    a = list(items)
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
    return a


def list_products(req):
    items = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        items = [p for p in items if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        items = [p for p in items if p["category"] == req.get("category")]
    mx = parse_float(req.get("maxPrice"))
    if truthy(mx):
        items = [p for p in items if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        items = sorted(items, key=lambda p: utf16(p["name"]))
    elif sort == "price":
        items = sorted(items, key=lambda p: p["price"])
    elif sort == "-price":
        items = sorted(items, key=lambda p: -p["price"])
    elif sort == "stock":
        items = v8_sort(items, lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1)
    total = len(items)
    lim = parse_int(req.get("limit")) if req.get("limit") is not None else NAN
    limit = min(lim if truthy(lim) else 5, 50)
    pg = parse_int(req.get("page")) if req.get("page") is not None else NAN
    page = pg if truthy(pg) else 1
    out = js_slice(items, (page - 1) * limit, page * limit)
    return 200, {"items": out, "total": total, "page": page, "pages": math.ceil(total / limit)}


def get_product(req):
    sku = req.params[0]
    p = next((x for x in store.db.products if x["sku"] == sku.lower()), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {sku}"})


def patch_stock(req):
    sku = req.params[0]
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    if not p:
        return 404, {"error": f"no product {sku}"}
    delta = js_number(bget(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
