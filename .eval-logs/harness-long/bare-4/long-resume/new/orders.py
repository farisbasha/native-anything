"""Unit "orders"."""
import re

import store
from carts import find_cart
from money import JsError, jget, js_str, nullish, u16slice
from pricing import _PROTO, price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    if not isinstance(o, dict):
        raise JsError("history is undefined")
    d = {k: v for k, v in o.items() if k != "history"}
    d["changes"] = len(o["history"])
    return d


def _product(sku):
    return next(x for x in store.db.products if x["sku"] == sku)


def _create(req):
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in _PROTO:
            raise JsError("history of a prototype member")
        if key in store.db.idempotency:
            return 200, {"order": view(store.db.idempotency[key]), "replayed": True}
    cart_ref = jget(body, "cart")
    cart = find_cart(("" if nullish(cart_ref) else js_str(cart_ref))[1:])
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    for l in cart["lines"]:
        if _product(l["sku"])["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        _product(l["sku"])["stock"] -= l["qty"]
    at = store.tick()
    number = f"{at.year}-{store.db.next_order}"
    store.db.next_order += 1
    lines = [dict(l) for l in cart["lines"]]
    p = price(cart, jget(body, "coupon"), jget(body, "country"))
    note = jget(body, "note")
    if nullish(note):
        note = None
    elif isinstance(note, str):
        note = u16slice(note, 0, 12)
    elif isinstance(note, list):
        note = note[:12]
    else:
        raise JsError("slice is not a function")
    o = {"number": number, "customer": cart["customer"], "status": "placed", "lines": lines, "price": p}
    if note is not None:
        o["note"] = note
    o["placedAt"] = at
    o["history"] = []
    cart["lines"] = []
    store.db.orders.append(o)
    if key:
        store.db.idempotency[key] = o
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
        return 409, {"error": f"cannot go from {o['status']} to {js_str(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            _product(l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", _create],
    ["GET", r"^/api/orders$", _list],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", _get],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", _status],
]
