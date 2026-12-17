"""Unit "carts"."""
import store
from money import UNDEF, js_parse_int, js_str, prop, res


def find_cart(cid):
    return next((c for c in store.db.carts if c["id"] == f"c{cid}"), None)


def view(c):
    return {
        "id": c["id"],
        "customer": c["customer"],
        "lines": c["lines"],
        "count": sum(l["qty"] for l in c["lines"]),
        "touchedAt": c["touchedAt"],
    }


def create(req):
    cid = f"c{store.db.next_cart}"
    store.db.next_cart += 1
    cust = prop(req.body, "customer")
    c = {"id": cid, "customer": None if cust is UNDEF else cust, "lines": [], "touchedAt": store.tick()}
    store.db.carts.append(c)
    return res(201, {"cart": view(c)})


def get(req):
    c = find_cart(req.params[0])
    return res(200, {"cart": view(c)}) if c else res(404, {"error": "no such cart"})


def add_line(req):
    c = find_cart(req.params[0])
    if not c:
        return res(404, {"error": "no such cart"})
    body = req.body
    sku = prop(body, "sku")
    p = next((x for x in store.db.products if isinstance(sku, str) and x["sku"] == sku), None)
    if not p:
        return res(422, {"errors": {"sku": [f"unknown: {js_str(sku)}"]}})
    q = prop(body, "qty")
    qty = js_parse_int(1 if q is None or q is UNDEF else q)
    if qty is None or not qty > 0:
        return res(422, {"errors": {"qty": ["must be 1 or more"]}})
    line = next((l for l in c["lines"] if l["sku"] == p["sku"]), None)
    have = line["qty"] if line else 0
    want = qty + have
    if want > p["stock"]:
        return res(409, {"error": "not enough stock", "left": p["stock"] - have})
    if line:
        line["qty"] = want
    else:
        c["lines"].append({"sku": p["sku"], "name": p["name"], "qty": qty, "price": p["price"]})
    c["touchedAt"] = store.tick()
    return res(200 if line else 201, {"cart": view(c)})


def remove_line(req):
    c = find_cart(req.params[0])
    if not c:
        return res(404, {"error": "no such cart"})
    n = len(c["lines"])
    c["lines"] = [l for l in c["lines"] if l["sku"] != req.params[1]]
    if len(c["lines"]) < n:
        c["touchedAt"] = store.tick()
    return res(204)


ROUTES = [
    ["POST", r"^/api/carts\Z", create],
    ["GET", r"^/api/carts/c(\d+)\Z", get],
    ["POST", r"^/api/carts/c(\d+)/lines\Z", add_line],
    ["DELETE", r"^/api/carts/c(\d+)/lines/([^/]+)\Z", remove_line],
]
