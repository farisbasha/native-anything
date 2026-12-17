"""Unit "products": GET /api/products, GET /api/products/{sku}, PATCH /api/products/{sku}/stock."""
import math

from money import (UNDEF, is_integer, js_number, js_slice, js_str, parse_float, parse_int, prop, truthy)
from store import db


def view(p):
    return {**p, "available": p["stock"] > 0}


def u16(s):
    return s.encode("utf-16-be", "surrogatepass")


def v8_sort(a, cmp):
    """Array.prototype.sort for short arrays (binary insertion, as V8's TimSort does under 64 elements)."""
    a = list(a)
    n = len(a)
    if n < 2:
        return a
    # count the initial run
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
        a[left + 1 : start + 1] = a[left:start]
        a[left] = pivot
    return a


def list_products(req):
    lst = [view(p) for p in db.products]
    q = req.get("q")
    if q:
        ql = q.lower()
        lst = [p for p in lst if ql in p["name"].lower() or q in p["tags"]]
    cat = req.get("category")
    if cat:
        lst = [p for p in lst if p["category"] == cat]
    mx = parse_float(req.get("maxPrice"))
    if truthy(mx):
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: u16(p["name"]))
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        lst = v8_sort(lst, lambda a, b: b["price"] - a["price"])
    if sort == "stock":
        lst = v8_sort(lst, lambda a, b: -1 if u16(js_str(a["stock"])) < u16(js_str(b["stock"])) else 1)
    total = len(lst)
    limit = parse_int(req.get("limit"))
    limit = min(limit if truthy(limit) else 5, 50)
    page = parse_int(req.get("page"))
    page = page if truthy(page) else 1
    items = js_slice(lst, (page - 1) * limit, page * limit)
    return 200, {"items": items, "total": total, "page": page, "pages": math.ceil(total / limit)}


def get_product(req):
    sku = req.params[0].lower()
    p = next((x for x in db.products if x["sku"] == sku), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def patch_stock(req):
    p = next((x for x in db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = js_number(prop(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
