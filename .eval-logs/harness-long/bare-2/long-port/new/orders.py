"""Unit "orders"."""
import store
from carts import find_cart
from money import OBJ_PROTO_KEYS, UNDEF, js_str, prop, res
from pricing import price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["changes"] = len(o["history"])
    return out


def find_product(sku):
    return next(x for x in store.db.products if x["sku"] == sku)


def create(req):
    db = store.db
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in OBJ_PROTO_KEYS or key == "__proto__":
            raise TypeError("history")
        if key in db.idempotency:
            return res(200, {"order": view(db.idempotency[key]), "replayed": True})
    raw = prop(body, "cart")
    cart = find_cart(js_str("" if raw is None or raw is UNDEF else raw)[1:])
    if not cart:
        return res(422, {"errors": {"cart": ["not found"]}})
    if not cart["lines"]:
        return res(422, {"errors": {"cart": ["is empty"]}})
    for l in cart["lines"]:
        if find_product(l["sku"])["stock"] < l["qty"]:
            return res(409, {"error": "not enough stock", "sku": l["sku"]})
    for l in cart["lines"]:
        find_product(l["sku"])["stock"] -= l["qty"]
    at = store.tick()
    number = f"{at.year}-{db.next_order}"
    db.next_order += 1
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
        o["note"] = note[:12] if isinstance(note, list) else note.encode("utf-16-le", "surrogatepass")[:24].decode("utf-16-le", "surrogatepass")
    else:
        raise TypeError("slice")
    o["placedAt"] = at
    o["history"] = []
    cart["lines"] = []
    db.orders.append(o)
    if key:
        db.idempotency[key] = o
    return res(201, {"order": view(o)})


def list_orders(req):
    want = req.query.get("status", [])
    items = [o for o in store.db.orders if not want or o["status"] in want]
    return res(200, {"orders": [view(o) for o in items], "count": len(items)})


def get_order(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    return res(200, {"order": view(o), "history": o["history"]}) if o else res(404, {"error": "no such order"})


def set_status(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return res(404, {"error": "no such order"})
    to = prop(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return res(409, {"error": f"cannot go from {o['status']} to {js_str(to)}"})
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            find_product(l["sku"])["stock"] += l["qty"]
    return res(200, {"order": view(o)})


ROUTES = [
    ["POST", r"^/api/orders\Z", create],
    ["GET", r"^/api/orders\Z", list_orders],
    ["GET", r"^/api/orders/(\d{4}-\d+)\Z", get_order],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status\Z", set_status],
]
