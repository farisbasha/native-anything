"""Unit "orders": POST, GET /api/orders, GET /api/orders/{number}, POST /api/orders/{number}/status."""
import store
from carts import find_cart
from money import UNDEF, js_string, prop
from pricing import OBJECT_FUNCTIONS, price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    rest = {k: v for k, v in o.items() if k != "history"}
    return {**rest, "changes": len(o["history"])}


def create(req):
    body = req.body
    key = None
    vals = req.headers.get_all("idempotency-key")
    if vals:
        key = ", ".join(vals)
    if key:
        if key in OBJECT_FUNCTIONS or key == "__proto__":
            # db.idempotency[key] finds something inherited from Object.prototype; view() of it throws
            raise TypeError("cannot read properties of undefined")
        if key in store.db.idempotency:
            return 200, {"order": view(store.db.idempotency[key]), "replayed": True}
    ref = prop(body, "cart")
    cart = find_cart(("" if ref is None or ref is UNDEF else js_string(ref))[1:])
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    for l in cart["lines"]:
        p = next(x for x in store.db.products if x["sku"] == l["sku"])
        if p["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        next(x for x in store.db.products if x["sku"] == l["sku"])["stock"] -= l["qty"]
    at = store.tick()
    number = f"{at.year}-{store.db.next_order}"
    store.db.next_order += 1
    o = {
        "number": number,
        "customer": cart["customer"],
        "status": "placed",
        "lines": [dict(l) for l in cart["lines"]],
        "price": price(cart, prop(body, "coupon"), prop(body, "country")),
    }
    note = prop(body, "note")
    if note is None or note is UNDEF:
        o["note"] = UNDEF
    elif isinstance(note, (str, list)):
        o["note"] = note[:12]
    else:
        raise TypeError("note.slice is not a function")
    o["placedAt"] = at
    o["history"] = []
    cart["lines"] = []
    store.db.orders.append(o)
    if key:
        store.db.idempotency[key] = o
    return 201, {"order": view(o)}


def list_orders(req):
    want = req.query.get("status", [])
    lst = [o for o in store.db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in lst], "count": len(lst)}


def get_order(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    return (200, {"order": view(o), "history": o["history"]}) if o else (404, {"error": "no such order"})


def set_status(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = prop(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_string(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            next(x for x in store.db.products if x["sku"] == l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", create],
    ["GET", r"^/api/orders$", list_orders],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", get_order],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", set_status],
]
