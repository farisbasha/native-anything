from js import UNDEF, jsstr, nullish, parseint, prop, route
from store import db, tick


def find_cart(i):
    return next((c for c in db.carts if c["id"] == f"c{i}"), None)


def view(c):
    return {
        "id": c["id"],
        "customer": c["customer"],
        "lines": c["lines"],
        "count": sum(l["qty"] for l in c["lines"]),
        "touchedAt": c["touchedAt"],
    }


def do_create(req):
    cid = f"c{db.next_cart}"
    db.next_cart += 1
    cust = prop(req.body, "customer")
    c = {"id": cid, "customer": None if nullish(cust) else cust, "lines": [], "touchedAt": tick()}
    db.carts.append(c)
    return 201, {"cart": view(c)}


def do_get(req):
    c = find_cart(req.params[0])
    return (200, {"cart": view(c)}) if c else (404, {"error": "no such cart"})


def do_add(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    sku = prop(req.body, "sku")
    p = next((x for x in db.products if isinstance(sku, str) and x["sku"] == sku), None)
    if not p:
        return 422, {"errors": {"sku": [f"unknown: {jsstr(sku)}"]}}
    q = prop(req.body, "qty")
    qty = parseint(1 if nullish(q) else q)
    if qty is None or not qty > 0:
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


def do_delete(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    n = len(c["lines"])
    c["lines"] = [l for l in c["lines"] if l["sku"] != req.params[1]]
    if len(c["lines"]) < n:
        c["touchedAt"] = tick()
    return (204,)


ROUTES = [
    route("POST", r"^/api/carts$", do_create),
    route("GET", r"^/api/carts/c(\d+)$", do_get),
    route("POST", r"^/api/carts/c(\d+)/lines$", do_add),
    route("DELETE", r"^/api/carts/c(\d+)/lines/([^/]+)$", do_delete),
]
