"""Unit "orders" (old/lib/orders.mjs)."""
import money
import carts
import pricing
import store
from money import UNDEF

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    if not isinstance(o, dict):  # an Object.prototype member found as an idempotency key has no history
        raise TypeError("cannot read properties of undefined")
    rest = {k: v for k, v in o.items() if k != "history"}
    return {**rest, "changes": len(o["history"])}


def create(req):
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in pricing._PROTO_FUNCS or key == "__proto__":
            raise TypeError("history is undefined")
        if key in store.db.idempotency:
            return 200, {"order": view(store.db.idempotency[key]), "replayed": True}
    ref = money.js_str(None if money.get(body, "cart") is None else money.get(body, "cart"))
    ref = "" if money.get(body, "cart") is None or money.get(body, "cart") is UNDEF else ref
    cart = None if (ref and ord(ref[0]) > 0xFFFF) else carts.find_cart(ref[1:])
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    products = store.db.products
    for l in cart["lines"]:
        p = next(x for x in products if x["sku"] == l["sku"])
        if p["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        next(x for x in products if x["sku"] == l["sku"])["stock"] -= l["qty"]
    at = store.tick()
    number = f"{at.year}-{store.db.next_order}"
    store.db.next_order += 1
    customer = cart["customer"]
    lines = [dict(l) for l in cart["lines"]]
    coupon = money.get(body, "coupon")
    if coupon is UNDEF or coupon is None:
        coupon = None
    elif not isinstance(coupon, str):
        raise TypeError("toUpperCase is not a function")
    country = money.get(body, "country")
    country = None if country is UNDEF or country is None else money.js_str(country)
    price = pricing.price(cart, coupon, country)
    note = money.get(body, "note")
    if note is None or note is UNDEF:
        note = UNDEF
    elif isinstance(note, str):
        note = money.str_slice(note, 0, 12)
    elif isinstance(note, list):
        note = note[:12]
    else:
        raise TypeError("note.slice is not a function")
    o = {
        "number": number,
        "customer": customer,
        "status": "placed",
        "lines": lines,
        "price": price,
        "note": note,
        "placedAt": at,
        "history": [],
    }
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
    to = money.get(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {money.js_str(to)}"}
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
