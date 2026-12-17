"""Unit "products" (old/lib/products.mjs)."""
import math

import money
from money import MISSING, get, js_number, js_string, js_truthy, parse_float, parse_int
from store import db


def view(p):
    return {**p, "available": p["stock"] > 0}


def v8_sort(a, cmp):
    """Array.prototype.sort as V8 runs it on a short array (run detection, then binary insertion), for a comparator
    that is not consistent."""
    n = len(a)
    if n < 2:
        return
    run = 2
    desc = cmp(a[1], a[0]) < 0
    for i in range(2, n):
        order = cmp(a[i], a[i - 1])
        if desc:
            if order >= 0:
                break
        elif order < 0:
            break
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
        a[left + 1 : start + 1] = a[left:start]
        a[left] = pivot


def list_products(req):
    lst = [view(p) for p in db.products]
    q = req.get("q")
    if q:
        lst = [p for p in lst if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        lst = [p for p in lst if p["category"] == req.get("category")]
    mx = parse_float(req.get("maxPrice") if req.get("maxPrice") is not None else MISSING)
    if mx == mx and mx != 0:
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: p["name"].encode("utf-16-be", "surrogatepass"))
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        lst.sort(key=lambda p: -p["price"])
    if sort == "stock":
        v8_sort(lst, lambda a, b: -1 if money.js_string(a["stock"]) < money.js_string(b["stock"]) else 1)
    total = len(lst)
    lim = req.get("limit")
    limit = parse_int(MISSING if lim is None else lim)
    limit = min(limit if js_truthy(limit) else 5, 50)
    pg = req.get("page")
    page = parse_int(MISSING if pg is None else pg)
    page = page if js_truthy(page) else 1
    items = lst[(page - 1) * limit : page * limit]
    pages = math.ceil(total / limit)
    return 200, {"items": items, "total": total, "page": page, "pages": pages}


def get_product(req):
    sku = req.params[0].lower()
    p = next((x for x in db.products if x["sku"] == sku), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def patch_stock(req):
    p = next((x for x in db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = js_number(get(req.body, "delta"))
    if not (delta == delta and delta not in (math.inf, -math.inf) and delta == math.floor(delta)):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
