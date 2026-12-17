"""Unit "carts" (old/lib/carts.mjs)."""
import store
from money import JS_UNDEF, js_tostring, parse_int


def find_cart(id_):
    return next((c for c in store.db.carts if c["id"] == f"c{id_}"), None)


def view(c):
    return {
        "id": c["id"],
        "customer": c["customer"],
        "lines": c["lines"],
        "count": sum_qty(c["lines"]),
        "touchedAt": c["touchedAt"],
    }


def sum_qty(lines):
    n = 0
    for l in lines:
        n += l["qty"]
    return n


def _get(b, k):
    return b.get(k, JS_UNDEF) if isinstance(b, dict) else JS_UNDEF


def create(req):
    body = req.body
    if body is None:
        raise TypeError("null body")
    cust = _get(body, "customer")
    if cust is JS_UNDEF:
        cust = None
    c = {"id": f"c{store.db.next_cart}", "customer": cust, "lines": [], "touchedAt": None}
    store.db.next_cart += 1
    c["touchedAt"] = store.tick()
    store.db.carts.append(c)
    return 201, {"cart": view(c)}


def get(req):
    c = find_cart(req.params[0])
    return (200, {"cart": view(c)}) if c else (404, {"error": "no such cart"})


def add_line(req):
    body = req.body
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    if body is None:
        raise TypeError("null body")
    sku = _get(body, "sku")
    p = next((x for x in store.db.products if isinstance(sku, str) and x["sku"] == sku), None)
    if not p:
        return 422, {"errors": {"sku": [f"unknown: {js_tostring(sku)}"]}}
    q = _get(body, "qty")
    if q is JS_UNDEF or q is None:
        q = 1
    qty = parse_int(js_tostring(q))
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
    return (204,)


ROUTES = [
    ["POST", r"^/api/carts$", create],
    ["GET", r"^/api/carts/c(\d+)$", get],
    ["POST", r"^/api/carts/c(\d+)/lines$", add_line],
    ["DELETE", r"^/api/carts/c(\d+)/lines/([^/]+)$", delete_line],
]
