"""Unit "carts": POST /api/carts, GET /api/carts/c{id}, POST /api/carts/c{id}/lines, DELETE /api/carts/c{id}/lines/{sku}."""
import store
from customers import fields, norm, to_string
from products import parse_int

_MISSING = object()


def find_cart(id_):
    return next((c for c in store.db.carts if c["id"] == f"c{id_}"), None)


def view(c):
    return {
        "id": c["id"],
        "customer": c["customer"],
        "lines": c["lines"],
        "count": sum(l["qty"] for l in c["lines"]),
        "touchedAt": store.iso(c["touchedAt"]),
    }


def _js_str(v):
    if v is _MISSING:
        return "undefined"
    if v is None:
        return "null"
    return to_string(v)


def create(req):
    b = fields(req.body)
    customer = b.get("customer")
    n = store.db.next_cart
    store.db.next_cart += 1
    c = {"id": f"c{n}", "customer": norm(customer), "lines": [], "touchedAt": store.tick()}
    store.db.carts.append(c)
    return 201, {"cart": view(c)}


def get_one(req):
    c = find_cart(req.params[0])
    return (200, {"cart": view(c)}) if c else (404, {"error": "no such cart"})


def add_line(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    b = fields(req.body)
    sku = b.get("sku", _MISSING)
    p = next((x for x in store.db.products if isinstance(sku, str) and x["sku"] == sku), None)
    if not p:
        return 422, {"errors": {"sku": [f"unknown: {_js_str(sku)}"]}}
    q = b.get("qty")
    if q is None:
        q = 1
    if isinstance(q, int) and not isinstance(q, bool) and abs(q) >= 10**21:
        q = float(q)
    qty = parse_int(q if isinstance(q, str) else _js_str(q))
    if not (not isinstance(qty, float) and qty > 0):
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
    ["GET", r"^/api/carts/c(\d+)$", get_one],
    ["POST", r"^/api/carts/c(\d+)/lines$", add_line],
    ["DELETE", r"^/api/carts/c(\d+)/lines/([^/]+)$", delete_line],
]
