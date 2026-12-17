"""Unit "carts"."""
import store
from money import UNDEF, bget, js_parse_int, js_tostring


def find_cart(id_):
    return next((c for c in store.db.carts if c["id"] == f"c{id_}"), None)


def view(c):
    n = 0
    for l in c["lines"]:
        n += l["qty"]
    return {"id": c["id"], "customer": c["customer"], "lines": c["lines"], "count": n, "touchedAt": c["touchedAt"]}


def create(req):
    cid = f"c{store.db.next_cart}"
    store.db.next_cart += 1  # the original bumps the counter before it reads the body
    cust = bget(req.body, "customer")
    c = {"id": cid, "customer": None if cust is UNDEF else cust, "lines": []}
    c["touchedAt"] = store.iso(store.tick())
    store.db.carts.append(c)
    return 201, {"cart": view(c)}


def get(req):
    c = find_cart(req.params[0])
    return (200, {"cart": view(c)}) if c else (404, {"error": "no such cart"})


def add_line(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    sku = bget(req.body, "sku")
    p = next((x for x in store.db.products if isinstance(sku, str) and x["sku"] == sku), None)
    if not p:
        return 422, {"errors": {"sku": [f"unknown: {js_tostring(sku)}"]}}
    q = bget(req.body, "qty")
    qty = js_parse_int(js_tostring(1 if q is None or q is UNDEF else q))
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
    c["touchedAt"] = store.iso(store.tick())
    return (200 if line else 201), {"cart": view(c)}


def del_line(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    n = len(c["lines"])
    c["lines"] = [l for l in c["lines"] if l["sku"] != req.params[1]]
    if len(c["lines"]) < n:
        c["touchedAt"] = store.iso(store.tick())
    return 204, None


ROUTES = [
    ["POST", r"^/api/carts$", create],
    ["GET", r"^/api/carts/c(\d+)$", get],
    ["POST", r"^/api/carts/c(\d+)/lines$", add_line],
    ["DELETE", r"^/api/carts/c(\d+)/lines/([^/]+)$", del_line],
]
