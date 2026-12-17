"""Unit "orders"."""
import store
from carts import find_cart
from money import PROTO_FUNCS, UNDEF, bget, js_tostring, u16len, u16slice
from pricing import price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    d = {k: v for k, v in o.items() if k != "history"}
    d["changes"] = len(o["history"])
    return d


def create(req):
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in PROTO_FUNCS or key == "__proto__":
            raise TypeError("history")
        if key in store.db.idempotency:
            return 200, {"order": view(store.db.idempotency[key]), "replayed": True}
    c = bget(body, "cart")
    cs = js_tostring("" if c is None or c is UNDEF else c)
    cart = find_cart(cs[1:])
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    prods = {p["sku"]: p for p in store.db.products}
    for l in cart["lines"]:
        if prods[l["sku"]]["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        prods[l["sku"]]["stock"] -= l["qty"]
    at = store.iso(store.tick())
    number = f"{at[:4]}-{store.db.next_order}"
    store.db.next_order += 1
    cust = cart["customer"]
    lines = [dict(l) for l in cart["lines"]]
    pr = price(cart, bget(body, "coupon"), bget(body, "country"))
    note = bget(body, "note")
    if note is None or note is UNDEF:
        note = UNDEF
    elif isinstance(note, str):
        note = u16slice(note, 0, min(12, u16len(note)))
    elif isinstance(note, list):
        note = note[:12]
    else:
        raise TypeError("slice")
    o = {"number": number, "customer": cust, "status": "placed", "lines": lines, "price": pr, "note": note,
         "placedAt": at, "history": []}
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
    to = bget(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_tostring(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.iso(store.tick())})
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
