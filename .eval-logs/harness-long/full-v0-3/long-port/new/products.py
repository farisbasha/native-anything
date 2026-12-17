"""Unit "products" (old/lib/products.mjs)."""
import math
from functools import cmp_to_key

import store
from money import JS_UNDEF, is_integer, js_num_str, js_number, parse_float, parse_int


def view(p):
    return {**p, "available": p["stock"] > 0}


def _u16(s):
    return s.encode("utf-16-be")


def _slice(lst, start, end):
    n = len(lst)

    def rel(x):
        if isinstance(x, float) and math.isinf(x):
            return n if x > 0 else 0
        return max(n + x, 0) if x < 0 else min(x, n)

    s, e = rel(start), rel(end)
    return lst[int(s):int(e)]


def v8_sort(a, cmp):
    """Array.prototype.sort as V8 does it for short arrays (binary insertion after the first run)."""
    n = len(a)
    if n < 2:
        return
    # count run
    run = 2
    if cmp(a[0], a[1]) >= 0 and False:
        pass
    order = cmp(a[1], a[0])
    desc = order < 0
    for i in range(2, n):
        o = cmp(a[i], a[i - 1])
        if desc:
            if o >= 0:
                break
        elif o < 0:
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
        a[left + 1:start + 1] = a[left:start]
        a[left] = pivot


def list_products(req):
    lst = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        lst = [p for p in lst if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        lst = [p for p in lst if p["category"] == req.get("category")]
    mx = parse_float(req.get("maxPrice"))
    if mx and not math.isnan(mx):
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: _u16(p["name"]))
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        lst.sort(key=cmp_to_key(lambda a, b: (b["price"] > a["price"]) - (b["price"] < a["price"])))
    if sort == "stock":
        v8_sort(lst, lambda a, b: -1 if js_num_str(a["stock"]) < js_num_str(b["stock"]) else 1)
    total = len(lst)
    lim = parse_int(req.get("limit"))
    limit = 5 if (isinstance(lim, float) and math.isnan(lim)) or lim == 0 else lim
    limit = min(limit, 50)
    pg = parse_int(req.get("page"))
    page = 1 if (isinstance(pg, float) and math.isnan(pg)) or pg == 0 else pg
    items = _slice(lst, (page - 1) * limit, page * limit)
    return 200, {"items": items, "total": total, "page": page, "pages": math.ceil(total / limit)}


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
    body = req.body
    if body is None:
        raise TypeError("null body")
    delta = js_number(body.get("delta", JS_UNDEF)) if isinstance(body, dict) else js_number(JS_UNDEF)
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
