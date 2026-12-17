"""Unit "carts" (old/lib/carts.mjs)."""
import store
from money import has, js_parse_int, js_tostring, prop


def find_cart(i):
    return next((c for c in store.db.carts if c["id"] == f"c{i}"), None)


def view(c):
    return {"id": c["id"], "customer": c["customer"], "lines": c["lines"],
            "count": sum(l["qty"] for l in c["lines"]), "touchedAt": c["touchedAt"]}


def create(req):
    cust = prop(req.body, "customer")
    c = {"id": f"c{store.db.next_cart}", "customer": cust, "lines": [], "touchedAt": None}
    store.db.next_cart += 1
    c["touchedAt"] = store.tick()
    store.db.carts.append(c)
    return 201, {"cart": view(c)}


def get_cart(req):
    c = find_cart(req.params[0])
    return (200, {"cart": view(c)}) if c else (404, {"error": "no such cart"})


def add_line(req):
    body = req.body
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    sku = prop(body, "sku")
    p = next((x for x in store.db.products if x["sku"] == sku), None)
    if not p:
        return 422, {"errors": {"sku": ["unknown: " + (js_tostring(sku) if has(body, "sku") else "undefined")]}}
    q = prop(body, "qty")
    qty = js_parse_int(1 if q is None else q)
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
    return 204, None


ROUTES = [
    ["POST", r"^/api/carts$", create],
    ["GET", r"^/api/carts/c(\d+)$", get_cart],
    ["POST", r"^/api/carts/c(\d+)/lines$", add_line],
    ["DELETE", r"^/api/carts/c(\d+)/lines/([^/]+)$", delete_line],
]
