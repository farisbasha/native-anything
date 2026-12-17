"""Unit "products" (old/lib/products.mjs)."""
import math

from store import UNDEF, db, js_number, js_parse_float, js_parse_int


def view(p):
    return {**p, "available": p["stock"] > 0}


def _v8_sort(a, cmp):
    """Array.prototype.sort as V8 runs it for fewer than 64 items (run detection + binary insertion)."""
    n = len(a)
    if n < 2:
        return
    run = 1
    if n > 1:
        run = 2
        desc = cmp(a[1], a[0]) < 0
        prev = a[1]
        for i in range(2, n):
            order = cmp(a[i], prev)
            if desc:
                if order >= 0:
                    break
            elif order < 0:
                break
            prev = a[i]
            run += 1
        if desc:
            a[0:run] = a[0:run][::-1]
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


def _list(req):
    lst = [view(p) for p in db.products]
    q = req.get("q")
    if q:
        lst = [p for p in lst if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        lst = [p for p in lst if p["category"] == req.get("category")]
    mx = js_parse_float(req.get("maxPrice"))
    if mx and mx == mx:
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: p["name"].encode("utf-16-be"))
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        lst.sort(key=lambda p: p["price"], reverse=True)
    if sort == "stock":
        _v8_sort(lst, lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1)
    total = len(lst)
    limit = min(js_parse_int(req.get("limit")) or 5, 50)
    page = js_parse_int(req.get("page")) or 1
    items = lst[(page - 1) * limit:page * limit]
    return 200, {"items": items, "total": total, "page": page, "pages": math.ceil(total / limit)}


def _get(req):
    sku = req.params[0]
    p = next((x for x in db.products if x["sku"] == sku.lower()), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {sku}"})


def _stock(req):
    sku = req.params[0]
    p = next((x for x in db.products if x["sku"] == sku), None)
    if not p:
        return 404, {"error": f"no product {sku}"}
    body = req.body
    if body is None:
        raise TypeError("body is null")
    delta = js_number(body.get("delta", UNDEF) if isinstance(body, dict) else UNDEF)
    if isinstance(delta, float) and not (delta == delta and delta not in (math.inf, -math.inf) and delta == int(delta)):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", _list],
    ["GET", r"^/api/products/([^/]+)$", _get],
    ["PATCH", r"^/api/products/([^/]+)/stock$", _stock],
]
