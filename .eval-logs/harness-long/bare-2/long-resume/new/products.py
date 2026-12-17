"""Unit "products"."""
import math

import store
from money import is_integer, jget, parse_float, parse_int, tonum, truthy

db = store.db


def view(p):
    return {**p, "available": p["stock"] > 0}


def v8_sort(a, cmp):
    """V8's TimSort for fewer than 64 elements (binary insertion sort after the first run)."""
    n = len(a)
    if n < 2:
        return
    run = 2
    desc = cmp(a[1], a[0]) < 0
    prev = a[1]
    for i in range(2, n):
        o = cmp(a[i], prev)
        if (o >= 0) if desc else (o < 0):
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


def u16key(s):
    return s.encode("utf-16-be", "surrogatepass")


def list_products(req):
    lst = [view(p) for p in db.products]
    q = req.get("q")
    if q:
        lst = [p for p in lst if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        lst = [p for p in lst if p["category"] == req.get("category")]
    mx = parse_float(req.get("maxPrice"))
    if truthy(mx):
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: u16key(p["name"]))
    elif sort == "price":
        lst.sort(key=lambda p: p["price"])
    elif sort == "-price":
        lst.sort(key=lambda p: -p["price"])
    elif sort == "stock":
        v8_sort(lst, lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1)
    total = len(lst)
    limit = min(parse_int(req.get("limit")) or 5, 50)
    page = parse_int(req.get("page")) or 1
    items = lst[(page - 1) * limit : page * limit]
    return 200, {"items": items, "total": total, "page": page, "pages": math.ceil(total / limit)}


def get_product(req):
    sku = req.params[0].lower()
    p = next((x for x in db.products if x["sku"] == sku), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def patch_stock(req):
    p = next((x for x in db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = tonum(jget(req.body, "delta"))
    if not is_integer(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + int(delta))
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
