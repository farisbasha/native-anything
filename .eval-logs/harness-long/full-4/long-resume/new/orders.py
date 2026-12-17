"""Unit "orders"."""
from carts import find_cart
from money import PROTO, UNDEF, js_str, nullish, prop, str_slice
from pricing import price
from store import db, tick

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    return {**{k: v for k, v in o.items() if k != "history"}, "changes": len(o["history"])}


def find_product(sku):
    return next(x for x in db.products if x["sku"] == sku)


def create(req):
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in PROTO:  # db.idempotency[key] is an inherited value the original then fails on
            raise TypeError("history")
        if key in db.idempotency:
            return 200, {"order": view(db.idempotency[key]), "replayed": True}
    cart = find_cart(js_str(nullish(prop(body, "cart"), ""))[1:])
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    for l in cart["lines"]:
        if find_product(l["sku"])["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        find_product(l["sku"])["stock"] -= l["qty"]
    at = tick()
    number = f"{at.year}-{db.next_order}"
    db.next_order += 1
    customer = cart["customer"]
    lines = [dict(l) for l in cart["lines"]]
    p = price(cart, nullish(prop(body, "coupon"), None), prop(body, "country"))
    note = prop(body, "note")
    if note is None or note is UNDEF:
        note = UNDEF
    elif isinstance(note, str):
        note = str_slice(note, 0, 12)
    elif isinstance(note, list):
        note = note[0:12]
    else:
        raise TypeError("slice")
    o = {
        "number": number,
        "customer": customer,
        "status": "placed",
        "lines": lines,
        "price": p,
        "note": note,
        "placedAt": at,
        "history": [],
    }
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
    if not any(isinstance(n, str) and isinstance(to, str) and n == to for n in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_str(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            find_product(l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", create],
    ["GET", r"^/api/orders$", list_orders],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", get_order],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", set_status],
]
