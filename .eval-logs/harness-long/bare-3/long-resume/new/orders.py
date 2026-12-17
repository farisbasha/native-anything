"""Unit "orders"."""
from carts import find_cart
from money import UNDEF, g, js_str, out, utf16slice, utf16len
from pricing import _PROTO_FN, price
import store

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    d = {k: v for k, v in o.items() if k != "history"}
    d["placedAt"] = store.iso(o["placedAt"])
    if d.get("note", 0) is UNDEF:
        del d["note"]
    d["changes"] = len(o["history"])
    return d


def create(req):
    body, db = req.body, store.db
    key = req.headers.get("idempotency-key")
    if key:
        if key in _PROTO_FN or key == "__proto__":
            raise TypeError("history")
        if key in db.idempotency:
            return out(200, {"order": view(db.idempotency[key]), "replayed": True})
    cart_id = g(body, "cart")
    if cart_id is UNDEF or cart_id is None:
        cart_id = ""
    cart = find_cart(js_str(cart_id)[1:])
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
    lines = [dict(l) for l in cart["lines"]]
    pr = price(cart, body)
    note = g(body, "note")
    if note is None or note is UNDEF:
        note = UNDEF
    elif isinstance(note, str):
        note = utf16slice(note, 0, 12)
    elif isinstance(note, list):
        note = note[:12]
    else:
        raise TypeError("slice")
    o = {
        "number": number,
        "customer": cart["customer"],
        "status": "placed",
        "lines": lines,
        "price": pr,
        "note": note,
        "placedAt": at,
        "history": [],
    }
    cart["lines"] = []
    db.orders.append(o)
    if key:
        db.idempotency[key] = o
    return out(201, {"order": view(o)})


def list_orders(req):
    want = req.query.get("status", [])
    lst = [o for o in store.db.orders if not want or o["status"] in want]
    return out(200, {"orders": [view(o) for o in lst], "count": len(lst)})


def hist(o):
    return [{"from": h["from"], "to": h["to"], "at": store.iso(h["at"])} for h in o["history"]]


def get_order(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    return out(200, {"order": view(o), "history": hist(o)})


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
        prods = {p["sku"]: p for p in store.db.products}
        for l in o["lines"]:
            prods[l["sku"]]["stock"] += l["qty"]
    return out(200, {"order": view(o)})


ROUTES = [
    ["POST", r"^/api/orders\Z", create],
    ["GET", r"^/api/orders\Z", list_orders],
    ["GET", r"^/api/orders/(\d{4}-\d+)\Z", get_order],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status\Z", set_status],
]
