import math

from js import UNDEF, isint, jsstr, parsefloat, parseint, prop, route, tonumber
from store import db


def view(p):
    return {**p, "available": p["stock"] > 0}


def v8_sort(a, cmp):
    """V8's TimSort for short arrays (run detection plus binary insertion), so an inconsistent comparator ends the same."""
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


def do_list(req):
    lst = [view(p) for p in db.products]
    q = req.get("q")
    if q:
        lst = [p for p in lst if q.lower() in p["name"].lower() or q in p["tags"]]
    cat = req.get("category")
    if cat:
        lst = [p for p in lst if p["category"] == cat]
    mx = parsefloat(req.get("maxPrice"))
    if mx:
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: p["name"].encode("utf-16-be"))
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        lst.sort(key=lambda p: p["price"], reverse=True)
    if sort == "stock":
        lst = v8_sort(lst, lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1)
    total = len(lst)
    limit = min(parseint(req.get("limit")) or 5, 50)
    page = parseint(req.get("page")) or 1
    items = lst[(page - 1) * limit : page * limit]
    return 200, {"items": items, "total": total, "page": page, "pages": math.ceil(total / limit)}


def do_get(req):
    sku = req.params[0].lower()
    for p in db.products:
        if p["sku"] == sku:
            return 200, {"product": view(p)}
    return 404, {"error": f"no product {req.params[0]}"}


def do_stock(req):
    p = next((x for x in db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = tonumber(prop(req.body, "delta"))
    if not isint(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + delta)
    return 200, {"product": view(p)}


ROUTES = [
    route("GET", r"^/api/products$", do_list),
    route("GET", r"^/api/products/([^/]+)$", do_get),
    route("PATCH", r"^/api/products/([^/]+)/stock$", do_stock),
]
