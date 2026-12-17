import math

import store
from money import NAN, UNDEF, clean, is_int, js_sort, parse_float, parse_int, prop, to_number, to_str, truthy

db = store.db


def view(p):
    return {**p, "available": p["stock"] > 0}


def _slice(lst, start, end):
    n = len(lst)

    def norm(i):
        if i != i:
            return 0
        return max(n + i, 0) if i < 0 else min(i, n)

    return lst[norm(start):norm(end)]


def list_products(req):
    lst = [view(p) for p in db.products]
    q = req.get("q")
    if q:
        lq = q.lower()
        lst = [p for p in lst if lq in p["name"].lower() or q in p["tags"]]
    cat = req.get("category")
    if cat:
        lst = [p for p in lst if p["category"] == cat]
    mx = parse_float(req.get("maxPrice"))
    if truthy(mx):
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: p["name"].encode("utf-16-be", "surrogatepass"))
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        lst.sort(key=lambda p: -p["price"])
    if sort == "stock":
        js_sort(lst, lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1)
    total = len(lst)
    lim = parse_int(req.get("limit"))
    limit = min(lim if truthy(lim) else 5, 50)
    pg = parse_int(req.get("page"))
    page = pg if truthy(pg) else 1
    items = _slice(lst, (page - 1) * limit, page * limit)
    return 200, clean({"items": items, "total": total, "page": page, "pages": math.ceil(total / limit)})


def get_product(req):
    sku = req.params[0].lower()
    p = next((x for x in db.products if x["sku"] == sku), None)
    return (200, clean({"product": view(p)})) if p else (404, {"error": f"no product {req.params[0]}"})


def patch_stock(req):
    p = next((x for x in db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = to_number(prop(req.body, "delta"))
    if not is_int(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    if isinstance(delta, float):
        delta = int(delta)
    p["stock"] = max(0, p["stock"] + delta)
    return 200, clean({"product": view(p)})


class _Q:
    def __init__(self, req):
        self.req = req

    def get(self, k):
        return self.req.get(k)


ROUTES = [
    ["GET", r"^/api/products$", lambda req: list_products(req)],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
