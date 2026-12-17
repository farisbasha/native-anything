"""Unit "orders"."""
import store
from carts import find_cart
from money import PROTO_KEYS, UNDEF, g, js, js_str, truthy, u16slice, u16len
from pricing import price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    d = {k: v for k, v in o.items() if k != "history"}
    d["changes"] = len(o["history"])
    return js(d)


def create(req):
    db = store.db
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in PROTO_KEYS:
            raise TypeError("history")
        if key in db.idempotency:
            return 200, {"order": view(db.idempotency[key]), "replayed": True}
    cref = g(body, "cart")
    cart = find_cart(("" if (cref is None or cref is UNDEF) else js_str(cref))[1:])
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    prods = {p["sku"]: p for p in db.products}
    for l in cart["lines"]:
        if prods[l["sku"]]["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        prods[l["sku"]]["stock"] -= l["qty"]
    at = store.tick()
    number = f"{at.year}-{db.next_order}"
    db.next_order += 1
    pr = price(cart, g(body, "coupon"), g(body, "country"))
    note = g(body, "note")
    if note is None or note is UNDEF:
        note = UNDEF
    elif isinstance(note, str):
        note = u16slice(note, 0, 12)
    elif isinstance(note, list):
        note = note[:12]
    else:
        raise TypeError("slice")
    o = {
        "number": number,
        "customer": cart["customer"],
        "status": "placed",
        "lines": [dict(l) for l in cart["lines"]],
        "price": pr,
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
    lst = [o for o in store.db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in lst], "count": len(lst)}


def get_order(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    return 200, {"order": view(o), "history": js(o["history"])}


def set_status(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = g(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_str(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            next(p for p in store.db.products if p["sku"] == l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", create],
    ["GET", r"^/api/orders$", list_orders],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", get_order],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", set_status],
]
