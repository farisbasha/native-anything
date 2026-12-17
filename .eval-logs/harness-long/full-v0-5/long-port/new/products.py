"""Unit "products" (old/lib/products.mjs)."""
import math
from functools import cmp_to_key

import store
from money import js_number, num, parse_float, parse_int, prop

_WS = " \t\n\r\v\f\u00a0\ufeff\u2028\u2029"


def view(p):
    return {**p, "price": num(p["price"]), "available": p["stock"] > 0}


def utf16(s):
    return s.encode("utf-16-be", "surrogatepass")


def js_slice(lst, start, end):
    n = len(lst)

    def fix(i):
        return max(n + i, 0) if i < 0 else min(i, n)

    s, e = fix(start), fix(end)
    return lst[s:e] if s < e else []


def list_products(req):
    lst = [view(p) for p in store.db.products]
    q = req.get("q")
    if q:
        lst = [p for p in lst if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        lst = [p for p in lst if p["category"] == req.get("category")]
    mx = parse_float(req.get("maxPrice"))
    if mx:
        lst = [p for p in lst if p["price"] <= mx]
    sort = req.get("sort")
    if sort == "name":
        lst.sort(key=lambda p: utf16(p["name"]))
    if sort == "price":
        lst.sort(key=lambda p: p["price"])
    if sort == "-price":
        lst.sort(key=cmp_to_key(lambda a, b: -1 if b["price"] - a["price"] < 0 else (1 if b["price"] - a["price"] > 0 else 0)))
    if sort == "stock":
        lst.sort(key=cmp_to_key(lambda a, b: -1 if str(a["stock"]) < str(b["stock"]) else 1))
    total = len(lst)
    limit = min(parse_int(req.get("limit")) or 5, 50)
    page = parse_int(req.get("page")) or 1
    items = js_slice(lst, (page - 1) * limit, page * limit)
    return 200, {"items": items, "total": total, "page": page, "pages": math.ceil(total / limit)}


def get_product(req):
    sku = req.params[0].lower()
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def patch_stock(req):
    p = next((x for x in store.db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    delta = js_number(prop(req.body, "delta"))
    if delta is None or delta != delta or math.isinf(delta) or delta != math.floor(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = num(max(0, p["stock"] + (int(delta) if abs(delta) < 1e15 else delta)))
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
