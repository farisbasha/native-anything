"""Unit "orders"."""
import re

import carts
import pricing
import store
from money import UNDEF, jget, tostr, u16slice

db = store.db

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}
OBJECT_PROTO = pricing.PROTO_NAMES | {"__proto__"}
ORDER_FIELDS = ("number", "customer", "status", "lines", "price", "note", "placedAt", "history")


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["changes"] = len(o["history"])
    return out


def cached(key):
    """db.idempotency[key] on a plain JS object: the order, or something that is truthy but no order (None = miss)."""
    if key in OBJECT_PROTO:
        return "broken"
    if key in db.idempotency:
        return db.idempotency[key]
    po = db.proto_order
    if po is not None and key in ORDER_FIELDS and po.get(key) not in (None, UNDEF, "", 0, False):
        return "broken"
    return None


def create(req):
    key = req.headers.get("idempotency-key")
    if key:
        hit = cached(key)
        if hit == "broken":
            raise TypeError("history is undefined")
        if hit:
            return 200, {"order": view(hit), "replayed": True}
    body = req.body
    cid = tostr(jget(body, "cart") if jget(body, "cart") is not None else "")
    cart = carts.find_cart(cid[1:])
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    for l in cart["lines"]:
        p = next(x for x in db.products if x["sku"] == l["sku"])
        if p["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        next(x for x in db.products if x["sku"] == l["sku"])["stock"] -= l["qty"]
    at = store.tick()
    num = f"{at.year}-{db.next_order}"
    db.next_order += 1
    cust = cart["customer"]
    lines = [dict(l) for l in cart["lines"]]
    pr = pricing.price(cart, body)
    note = jget(body, "note")
    if note is None or note is UNDEF:
        note = UNDEF
    elif isinstance(note, str):
        note = u16slice(note, 0, 12)
    elif isinstance(note, list):
        note = note[:12]
    else:
        raise TypeError("slice is not a function")
    o = {
        "number": num,
        "customer": cust,
        "status": "placed",
        "lines": lines,
        "price": pr,
        "note": note,
        "placedAt": store.iso(at),
        "history": [],
    }
    cart["lines"] = []
    db.orders.append(o)
    if key:
        if key == "__proto__":
            db.proto_order = o
        else:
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
    to = jget(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {tostr(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.iso(store.tick())})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            next(x for x in db.products if x["sku"] == l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", create],
    ["GET", r"^/api/orders$", list_orders],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", get_order],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", set_status],
]
