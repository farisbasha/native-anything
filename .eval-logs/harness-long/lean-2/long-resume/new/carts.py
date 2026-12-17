"""Unit "carts" (old/lib/carts.mjs)."""
import store
from money import UNDEF, js_str, parse_int, prop


def find_cart(cid):
    return next((c for c in store.db.carts if c["id"] == f"c{cid}"), None)


def view(c):
    count = 0
    for l in c["lines"]:
        count += l["qty"]
    return {
        "id": c["id"],
        "customer": c["customer"],
        "lines": c["lines"],
        "count": count,
        "touchedAt": store.iso(c["touched"]),
    }


def create(req):
    cid = f"c{store.db.next_cart}"
    store.db.next_cart += 1
    cust = prop(req.body, "customer")
    c = {"id": cid, "customer": None if cust is UNDEF else cust, "lines": [], "touched": store.tick()}
    store.db.carts.append(c)
    return 201, {"cart": view(c)}


def get(req):
    c = find_cart(req.params[0])
    return (200, {"cart": view(c)}) if c else (404, {"error": "no such cart"})


def add_line(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    sku = prop(req.body, "sku")
    p = next((x for x in store.db.products if isinstance(sku, str) and x["sku"] == sku), None)
    if not p:
        return 422, {"errors": {"sku": [f"unknown: {js_str(sku)}"]}}
    q = prop(req.body, "qty")
    qty = parse_int(1 if (q is UNDEF or q is None) else q)
    if not (qty > 0):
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
    c["touched"] = store.tick()
    return (200 if line else 201), {"cart": view(c)}


def remove_line(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    n = len(c["lines"])
    c["lines"] = [l for l in c["lines"] if l["sku"] != req.params[1]]
    if len(c["lines"]) < n:
        c["touched"] = store.tick()
    return (204, None)


ROUTES = [
    ["POST", r"^/api/carts$", create],
    ["GET", r"^/api/carts/c(\d+)$", get],
    ["POST", r"^/api/carts/c(\d+)/lines$", add_line],
    ["DELETE", r"^/api/carts/c(\d+)/lines/([^/]+)$", remove_line],
]
