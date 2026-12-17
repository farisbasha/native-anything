"""Unit "orders" (old/lib/orders.mjs)."""
import store
from carts import find_cart, js_string
from customers import js_str, norm_json, prop
from pricing import PROTO_FUNCS, price
from products import MISSING

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}
PROTO_KEYS = PROTO_FUNCS | {"__proto__"}


def view(o):
    d = {k: v for k, v in o.items() if k != "history"}
    d["placedAt"] = store.iso(o["placedAt"])
    d["changes"] = len(o["history"])
    return norm_json(d)


def create(req):
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in PROTO_KEYS:
            raise TypeError("history")
        if key in store.db.idempotency:
            return 200, {"order": view(store.db.idempotency[key]), "replayed": True}
    cart_ref = prop(body, "cart")
    ref = "" if cart_ref is MISSING or cart_ref is None else js_string(cart_ref)
    cart = find_cart(ref[1:])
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
    coupon = prop(body, "coupon")
    country = prop(body, "country")
    pr = price(cart, None if coupon is MISSING else coupon, None if country is MISSING else country)
    o = {"number": number, "customer": cart["customer"], "status": "placed",
         "lines": [dict(l) for l in cart["lines"]], "price": pr}
    note = prop(body, "note")
    if note is not MISSING and note is not None:
        if isinstance(note, str):
            o["note"] = note.encode("utf-16-le", "surrogatepass")[:24].decode("utf-16-le", "surrogatepass")
        elif isinstance(note, list):
            o["note"] = note[:12]
        else:
            raise TypeError("slice")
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


def hist(o):
    return [{"from": h["from"], "to": h["to"], "at": store.iso(h["at"])} for h in o["history"]]


def get_order(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    return (200, {"order": view(o), "history": norm_json(hist(o))}) if o else (404, {"error": "no such order"})


def set_status(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = prop(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        shown = "undefined" if to is MISSING else js_string(to)
        return 409, {"error": f"cannot go from {o['status']} to {shown}"}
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
