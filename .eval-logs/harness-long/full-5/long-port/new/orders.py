"""Unit "orders"."""
import carts
import pricing
import store
from money import OBJ_PROTO_KEYS, UNDEF, bget, js_str

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["changes"] = len(o["history"])
    return out


def product(sku):
    return next(x for x in store.db.products if x["sku"] == sku)


def create(req):
    body = req.body
    key = req.headers.get("idempotency-key")
    if key and (key in OBJ_PROTO_KEYS):
        raise TypeError("history")
    if key and key in store.db.idempotency:
        return 200, {"order": view(store.db.idempotency[key]), "replayed": True}
    cn = bget(body, "cart")
    cart = carts.find_cart(js_str("" if (cn is None or cn is UNDEF) else cn)[1:])
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    for l in cart["lines"]:
        if product(l["sku"])["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        product(l["sku"])["stock"] -= l["qty"]
    at = store.tick()
    number = f"{at.year}-{store.db.next_order}"
    store.db.next_order += 1
    o = {"number": number, "customer": cart["customer"], "status": "placed",
         "lines": [dict(l) for l in cart["lines"]]}
    o["price"] = pricing.price(cart, bget(body, "coupon"), bget(body, "country"))
    note = bget(body, "note")
    if note is None or note is UNDEF:
        note = UNDEF
    elif isinstance(note, (str, list)):
        note = note[:12]
    else:
        raise TypeError("slice")
    o["note"] = note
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


def find(number):
    return next((x for x in store.db.orders if x["number"] == number), None)


def get_order(req):
    o = find(req.params[0])
    return (200, {"order": view(o), "history": o["history"]}) if o else (404, {"error": "no such order"})


def set_status(req):
    o = find(req.params[0])
    if not o:
        return 404, {"error": "no such order"}
    to = bget(req.body, "to")
    if not any(isinstance(to, str) and to == s for s in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_str(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            product(l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", create],
    ["GET", r"^/api/orders$", list_orders],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", get_order],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", set_status],
]
