"""Unit "orders": POST, GET /api/orders, GET /api/orders/{number}, POST /api/orders/{number}/status."""
import store
from carts import find_cart
from money import UNDEF, js_len, js_tostring, prop
from pricing import PROTO_FUNCS, price
from store import db

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["changes"] = len(o["history"])
    return out


def product(sku):
    return next(x for x in db.products if x["sku"] == sku)


def slice12(note):
    if note is UNDEF or note is None:
        return UNDEF
    if isinstance(note, str):
        u = note.encode("utf-16-le", "surrogatepass")[:24]
        return u.decode("utf-16-le", "surrogatepass")
    if isinstance(note, list):
        return note[:12]
    raise TypeError("slice")


def create(req):
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in PROTO_FUNCS or key == "__proto__":
            raise TypeError("history")  # Object.prototype members are truthy but are not orders
        if key in db.idempotency:
            return 200, {"order": view(db.idempotency[key]), "replayed": True}
    ref = prop(body, "cart")
    ref = "" if ref is UNDEF or ref is None else js_tostring(ref)
    cart = find_cart(ref[1:])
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
    number = f"{at.year}-{db.next_order}"
    db.next_order += 1
    o = {
        "number": number,
        "customer": cart["customer"],
        "status": "placed",
        "lines": [dict(l) for l in cart["lines"]],
        "price": price(cart, prop(body, "coupon"), prop(body, "country")),
    }
    note = slice12(prop(body, "note"))
    if note is not UNDEF:
        o["note"] = note
    o["placedAt"] = at
    o["history"] = []
    cart["lines"] = []
    db.orders.append(o)
    if key:
        db.idempotency[key] = o
    return 201, {"order": view(o)}


def list_orders(req):
    want = req.query.get("status", [])
    lst = [o for o in db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in lst], "count": len(lst)}


def get_order(req):
    o = next((x for x in db.orders if x["number"] == req.params[0]), None)
    return (200, {"order": view(o), "history": o["history"]}) if o else (404, {"error": "no such order"})


def set_status(req):
    o = next((x for x in db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = prop(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_tostring(to)}"}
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
