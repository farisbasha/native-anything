"""Unit "carts" (old/lib/carts.mjs)."""
import math
import re
from decimal import Decimal

import store
from customers import js_str, norm_json, prop
from products import MISSING, parse_int


def find_cart(cid):
    return next((c for c in store.db.carts if c["id"] == f"c{cid}"), None)


def view(c):
    return {
        "id": c["id"],
        "customer": c["customer"],
        "lines": c["lines"],
        "count": sum(l["qty"] for l in c["lines"]),
        "touchedAt": store.iso(c["touchedAt"]),
    }


def num_str(v):
    """String(v) the way JS writes it, for the values parseInt can be given."""
    if isinstance(v, float):
        if math.isnan(v):
            return "NaN"
        if math.isinf(v):
            return "Infinity" if v > 0 else "-Infinity"
        if v == int(v) and abs(v) < 1e21:
            return str(int(v))
        if 1e-6 <= abs(v) < 1e21:
            return format(Decimal(repr(v)), "f")
    return None


def js_string(v):
    s = num_str(v) if isinstance(v, float) else None
    return s if s is not None else js_str(norm_json(v))


def create(req):
    cid = f"c{store.db.next_cart}"
    store.db.next_cart += 1
    cust = prop(req.body, "customer")
    c = {"id": cid, "customer": None if cust is MISSING or cust is None else norm_json(cust), "lines": [],
         "touchedAt": store.tick()}
    store.db.carts.append(c)
    return 201, {"cart": view(c)}


def get_cart(req):
    c = find_cart(req.params[0])
    return (200, {"cart": view(c)}) if c else (404, {"error": "no such cart"})


def add_line(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    body = req.body
    sku = prop(body, "sku")
    p = next((x for x in store.db.products if sku is not MISSING and x["sku"] == sku), None)
    if not p:
        shown = "undefined" if sku is MISSING else js_string(sku)
        return 422, {"errors": {"sku": [f"unknown: {shown}"]}}
    q = prop(body, "qty")
    q = 1 if q is MISSING or q is None else q
    qty = parse_int(js_string(q))
    if not (qty is not None and qty > 0):
        return 422, {"errors": {"qty": ["must be 1 or more"]}}
    line = next((l for l in c["lines"] if l["sku"] == p["sku"]), None)
    have = line["qty"] if line else 0
    want = qty + have
    if want > p["stock"]:
        return 409, {"error": "not enough stock", "left": p["stock"] - have}
    if line:
        line["qty"] = want
    else:
        c["lines"].append({"sku": p["sku"], "name": p["name"], "qty": qty, "price": p["price"]})
    c["touchedAt"] = store.tick()
    return (200 if line else 201), {"cart": view(c)}


def delete_line(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    n = len(c["lines"])
    c["lines"] = [l for l in c["lines"] if l["sku"] != req.params[1]]
    if len(c["lines"]) < n:
        c["touchedAt"] = store.tick()
    return (204, None)


ROUTES = [
    ["POST", r"^/api/carts$", create],
    ["GET", r"^/api/carts/c(\d+)$", get_cart],
    ["POST", r"^/api/carts/c(\d+)/lines$", add_line],
    ["DELETE", r"^/api/carts/c(\d+)/lines/([^/]+)$", delete_line],
]
