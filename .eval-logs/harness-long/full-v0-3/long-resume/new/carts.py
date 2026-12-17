"""Unit "carts": port of old/lib/carts.mjs."""
import store
from money import UNDEF, get, parse_int, to_str
from store import tick


def find_cart(cid):
    return next((c for c in store.db.carts if c["id"] == "c" + cid), None)


def view(c):
    return {
        "id": c["id"],
        "customer": c["customer"],
        "lines": c["lines"],
        "count": sum(l["qty"] for l in c["lines"]),
        "touchedAt": c["touchedAt"],
    }


def create(req):
    db = store.db
    cid = f"c{db.next_cart}"
    db.next_cart += 1  # the id is taken before body.customer can throw
    customer = get(req.body, "customer")
    c = {"id": cid, "customer": None if customer is UNDEF else customer, "lines": [], "touchedAt": tick()}
    db.carts.append(c)
    return 201, {"cart": view(c)}


def get_cart(req):
    c = find_cart(req.params[0])
    return (200, {"cart": view(c)}) if c else (404, {"error": "no such cart"})


def add_line(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    body = req.body
    sku = get(body, "sku")
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    if not p:
        return 422, {"errors": {"sku": [f"unknown: {to_str(sku)}"]}}
    q = get(body, "qty")
    qty = parse_int(to_str(1 if (q is None or q is UNDEF) else q))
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
    c["touchedAt"] = tick()
    return (200 if line else 201), {"cart": view(c)}


def del_line(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    n = len(c["lines"])
    c["lines"] = [l for l in c["lines"] if l["sku"] != req.params[1]]
    if len(c["lines"]) < n:
        c["touchedAt"] = tick()
    return (204,)


ROUTES = [
    ["POST", r"^/api/carts$", create],
    ["GET", r"^/api/carts/c(\d+)$", get_cart],
    ["POST", r"^/api/carts/c(\d+)/lines$", add_line],
    ["DELETE", r"^/api/carts/c(\d+)/lines/([^/]+)$", del_line],
]
