"""Unit "orders" (old/lib/orders.mjs)."""
import store
from carts import find_cart
from customers import UNDEF, prop
from money import PROTO_FUNCS, norm, to_string
from pricing import price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    r = {k: v for k, v in o.items() if k != "history"}
    r["placedAt"] = store.iso(o["placedAt"])
    r["changes"] = len(o["history"])
    return norm(r)


def hist(o):
    return [{"from": h["from"], "to": h["to"], "at": store.iso(h["at"])} for h in o["history"]]


def create(req):
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in PROTO_FUNCS or key == "__proto__":
            raise TypeError("history")  # the original reads Object.prototype members as a stored order
        if key in store.db.idempotency:
            return 200, {"order": view(store.db.idempotency[key]), "replayed": True}
    cv = prop(body, "cart")
    cart = find_cart(("" if cv in (None, UNDEF) else to_string(cv))[1:])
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
    pr = price(cart, prop(body, "coupon"), prop(body, "country"))
    note = prop(body, "note")
    o = {"number": number, "customer": cart["customer"], "status": "placed",
         "lines": [dict(l) for l in cart["lines"]], "price": pr}
    if isinstance(note, str):
        u = note.encode("utf-16-le", "surrogatepass")[:24]
        o["note"] = u.decode("utf-16-le", "replace")
    elif isinstance(note, list):
        o["note"] = note[:12]
    elif note is not None and note is not UNDEF:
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


def get_order(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    return (200, {"order": view(o), "history": hist(o)}) if o else (404, {"error": "no such order"})


def set_status(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = prop(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {'undefined' if to is UNDEF else to_string(to)}"}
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
