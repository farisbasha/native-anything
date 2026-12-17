"""Unit "carts"."""
import store
from money import UNDEF, getp, js_str, parse_int


def find_cart(id_):
    return next((c for c in store.db.carts if c["id"] == f"c{id_}"), None)


def view(c):
    return {"id": c["id"], "customer": c["customer"], "lines": c["lines"],
            "count": sum(l["qty"] for l in c["lines"]), "touchedAt": c["touchedAt"]}


def create(req):
    cust = getp(req.body, "customer")
    db = store.db
    c = {"id": f"c{db.next_cart}", "customer": None if cust is UNDEF else cust, "lines": [], "touchedAt": None}
    db.next_cart += 1
    c["touchedAt"] = store.tick()
    db.carts.append(c)
    return 201, {"cart": view(c)}


def get(req):
    c = find_cart(req.params[0])
    return (200, {"cart": view(c)}) if c else (404, {"error": "no such cart"})


def add(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    sku = getp(req.body, "sku")
    p = next((x for x in store.db.products if isinstance(sku, str) and x["sku"] == sku), None)
    if not p:
        return 422, {"errors": {"sku": [f"unknown: {js_str(sku)}"]}}
    q = getp(req.body, "qty")
    qty = parse_int(js_str(1 if q is None or q is UNDEF else q))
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


def remove(req):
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
    ["POST", r"^/api/carts/c(\d+)/lines$", add],
    ["DELETE", r"^/api/carts/c(\d+)/lines/([^/]+)$", remove],
]
