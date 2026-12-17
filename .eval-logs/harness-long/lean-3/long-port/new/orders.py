"""Unit "orders"."""
import re

import store
from carts import find_cart
from money import UNDEF, jget, js_string, u16slice, u16len
from pricing import price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}
PROTO = {"constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__", "__lookupSetter__",
         "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "__proto__", "toLocaleString"}


def view(o):
    r = {k: v for k, v in o.items() if k != "history"}
    r["changes"] = len(o["history"])
    return r


def _prod(sku):
    return next(x for x in store.db.products if x["sku"] == sku)


def _create(req):
    db = store.db
    body = req.body
    vals = req.headers.get_all("idempotency-key")
    key = ", ".join(vals) if vals else None
    if key:
        if key in PROTO:
            raise TypeError("not an order")
        if key in db.idempotency:
            return 200, {"order": view(db.idempotency[key]), "replayed": True}
    ref = jget(body, "cart")
    ref = "" if (ref is None or ref is UNDEF) else js_string(ref)
    cart = find_cart(u16slice(ref, 1, u16len(ref)))
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    for l in cart["lines"]:
        if _prod(l["sku"])["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        _prod(l["sku"])["stock"] -= l["qty"]
    at = store.tick()
    number = f"{at.year}-{db.next_order}"
    db.next_order += 1
    pr = price(cart, jget(body, "coupon"), jget(body, "country"))
    o = {
        "number": number,
        "customer": cart["customer"],
        "status": "placed",
        "lines": [dict(l) for l in cart["lines"]],
        "price": pr,
    }
    note = jget(body, "note")
    if note is None or note is UNDEF:
        o["note"] = UNDEF
    elif isinstance(note, str):
        o["note"] = u16slice(note, 0, 12)
    elif isinstance(note, list):
        o["note"] = note[:12]
    else:
        raise TypeError("slice is not a function")
    o["placedAt"] = at
    o["history"] = []
    cart["lines"] = []
    db.orders.append(o)
    if key:
        db.idempotency[key] = o
    return 201, {"order": view(o)}


def _list(req):
    want = req.query.get("status", [])
    lst = [o for o in store.db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in lst], "count": len(lst)}


def _get(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    return (200, {"order": view(o), "history": o["history"]}) if o else (404, {"error": "no such order"})


def _status(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = jget(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_string(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            _prod(l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", _create],
    ["GET", r"^/api/orders$", _list],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", _get],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", _status],
]
