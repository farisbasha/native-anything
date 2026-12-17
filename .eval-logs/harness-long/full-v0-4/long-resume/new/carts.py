"""Unit "carts" (old/lib/carts.mjs)."""
import store
from money import js_number, js_str, parse_int


def find_cart(cid):
    return next((c for c in store.db.carts if c["id"] == f"c{cid}"), None)


def view(c):
    return {
        "id": c["id"],
        "customer": c["customer"],
        "lines": [dict(l) for l in c["lines"]],
        "count": sum(l["qty"] for l in c["lines"]),
        "touchedAt": store.iso(c["touchedAt"]),
    }


def create(req):
    cid = f"c{store.db.next_cart}"
    store.db.next_cart += 1
    if req.body is None:
        raise TypeError("null body")
    customer = req.body.get("customer") if isinstance(req.body, dict) else None
    c = {"id": cid, "customer": customer, "lines": [], "touchedAt": store.tick()}
    store.db.carts.append(c)
    return 201, {"cart": view(c)}


def get(req):
    c = find_cart(req.params[0])
    return (200, {"cart": view(c)}) if c else (404, {"error": "no such cart"})


def add_line(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    body = req.body
    if body is None:
        raise TypeError("null body")
    if not isinstance(body, dict):
        body = {}
    sku = body.get("sku")
    p = next((x for x in store.db.products if isinstance(sku, str) and x["sku"] == sku), None)
    if not p:
        shown = js_str(sku) if "sku" in body else "undefined"
        return 422, {"errors": {"sku": [f"unknown: {shown}"]}}
    q = body.get("qty")
    qty = parse_int("1" if q is None else js_str(q))
    if not (qty is not None and qty > 0):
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


def del_line(req):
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
    ["DELETE", r"^/api/carts/c(\d+)/lines/([^/]+)$", del_line],
]
