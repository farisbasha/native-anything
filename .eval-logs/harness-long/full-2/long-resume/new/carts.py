"""Unit "carts": mirrors old/lib/carts.mjs."""
import store
from money import UNDEF, js_str, parse_int, prop


def find_cart(i):
    return next((c for c in store.db.carts if c["id"] == "c" + i), None)


def view(c):
    return {
        "id": c["id"],
        "customer": c["customer"],
        "lines": c["lines"],
        "count": sum(l["qty"] for l in c["lines"]),
        "touchedAt": store.iso(c["touchedAt"]),
    }


def _create(req):
    db = store.db
    cid = "c%d" % db.next_cart
    db.next_cart += 1
    customer = prop(req.body, "customer")  # null body raises after the id is used, as in the original
    c = {"id": cid, "customer": None if customer is UNDEF else customer, "lines": [], "touchedAt": store.tick()}
    db.carts.append(c)
    return 201, {"cart": view(c)}


def _get(req):
    c = find_cart(req.params[0])
    return (200, {"cart": view(c)}) if c else (404, {"error": "no such cart"})


def _add(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    sku = prop(req.body, "sku")
    p = next((x for x in store.db.products if isinstance(sku, str) and x["sku"] == sku), None)
    if not p:
        return 422, {"errors": {"sku": ["unknown: " + js_str(sku)]}}
    q = prop(req.body, "qty")
    if q is UNDEF or q is None:
        q = 1
    if isinstance(q, int) and not isinstance(q, bool) and abs(q) >= 10**21:
        q = float(q)
    qty = parse_int(js_str(q))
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


def _delete(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    n = len(c["lines"])
    c["lines"] = [l for l in c["lines"] if l["sku"] != req.params[1]]
    if len(c["lines"]) < n:
        c["touchedAt"] = store.tick()
    return (204,)


ROUTES = [
    ["POST", r"^/api/carts$", _create],
    ["GET", r"^/api/carts/c(\d+)$", _get],
    ["POST", r"^/api/carts/c(\d+)/lines$", _add],
    ["DELETE", r"^/api/carts/c(\d+)/lines/([^/]+)$", _delete],
]
