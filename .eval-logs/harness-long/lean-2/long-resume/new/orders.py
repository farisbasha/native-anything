"""Unit "orders" (old/lib/orders.mjs)."""
import re

import store
from carts import find_cart
from money import UNDEF, js_str, prop, u16slice
from pricing import PROTO_FUNCS, price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}
# db.idempotency[key] on a plain object finds these inherited properties, which are truthy
INHERITED = PROTO_FUNCS | {"__proto__"}


def view(o):
    d = {k: v for k, v in o.items() if k not in ("history", "placed", "note")}
    d["lines"] = o["lines"]
    d = {k: d[k] for k in ("number", "customer", "status", "lines", "price")}
    d["note"] = o["note"]
    d["placedAt"] = store.iso(o["placed"])
    d["changes"] = len(o["history"])
    return d


def find_product(sku):
    return next(p for p in store.db.products if p["sku"] == sku)


def create(req):
    db = store.db
    key = req.header("idempotency-key")
    if key:
        if key in INHERITED:
            raise TypeError("history")
        if key in db.idempotency:
            return 200, {"order": view(db.idempotency[key]), "replayed": True}
    body = req.body
    cart_ref = prop(body, "cart")
    s = "" if (cart_ref is None or cart_ref is UNDEF) else js_str(cart_ref)
    cart = find_cart(u16slice(s, 1))
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    for l in cart["lines"]:
        if find_product(l["sku"])["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        find_product(l["sku"])["stock"] -= l["qty"]
    at = store.tick()
    number = f"{at.year}-{db.next_order}"
    db.next_order += 1
    p = price(cart, prop(body, "coupon"), prop(body, "country"))
    note = prop(body, "note")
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
        "price": p,
        "note": note,
        "placed": at,
        "history": [],
    }
    cart["lines"] = []
    db.orders.append(o)
    if key:
        db.idempotency[key] = o
    return 201, {"order": view(o)}


def list_orders(req):
    want = req.query.get("status", [])
    items = [o for o in store.db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in items], "count": len(items)}


def history(o):
    return [{"from": h["from"], "to": h["to"], "at": store.iso(h["at"])} for h in o["history"]]


def get_order(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    return (200, {"order": view(o), "history": history(o)}) if o else (404, {"error": "no such order"})


def set_status(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = prop(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_str(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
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
