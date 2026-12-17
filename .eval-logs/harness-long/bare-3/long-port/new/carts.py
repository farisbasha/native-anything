"""Unit "carts"."""
import store
from money import UNDEF, jget, js_parse_int, js_str, nullish, route


def find_cart(id_):
    return next((c for c in store.db.carts if c["id"] == f"c{id_}"), None)


def view(c):
    return {
        "id": c["id"],
        "customer": c["customer"],
        "lines": c["lines"],
        "count": sum(l["qty"] for l in c["lines"]),
        "touchedAt": c["touchedAt"],
    }


def _create(req):
    db = store.db
    cust = jget(req.body, "customer")
    c = {"id": f"c{db.next_cart}", "customer": None if nullish(cust) else cust, "lines": []}
    db.next_cart += 1
    c["touchedAt"] = store.tick()
    db.carts.append(c)
    return 201, {"cart": view(c)}


def _get(req):
    c = find_cart(req.params[0])
    return (200, {"cart": view(c)}) if c else (404, {"error": "no such cart"})


def _add(req):
    db = store.db
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    sku = jget(req.body, "sku")
    p = next((x for x in db.products if isinstance(sku, str) and x["sku"] == sku), None)
    if not p:
        return 422, {"errors": {"sku": [f"unknown: {js_str(sku)}"]}}
    q = jget(req.body, "qty")
    qty = js_parse_int(1 if nullish(q) else q)
    if not qty > 0:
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


def _remove(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    n = len(c["lines"])
    c["lines"] = [l for l in c["lines"] if l["sku"] != req.params[1]]
    if len(c["lines"]) < n:
        c["touchedAt"] = store.tick()
    return (204,)


ROUTES = [
    ["POST", r"^/api/carts$", route(_create)],
    ["GET", r"^/api/carts/c(\d+)$", route(_get)],
    ["POST", r"^/api/carts/c(\d+)/lines$", route(_add)],
    ["DELETE", r"^/api/carts/c(\d+)/lines/([^/]+)$", route(_remove)],
]
