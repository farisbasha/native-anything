"""Unit "orders": port of old/lib/orders.mjs."""
import re

import store
from carts import find_cart
from money import UNDEF, first_unit, get, js_str, js_str_slice, js_len
from pricing import price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}
# db.idempotency is a plain JS object: Object.prototype members are "found" and then crash in view()
_PROTO = {"constructor", "toString", "toLocaleString", "valueOf", "hasOwnProperty", "isPrototypeOf",
          "propertyIsEnumerable", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__",
          "__proto__"}


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["changes"] = len(o["history"])
    return out


def _product(sku):
    return next(x for x in store.db.products if x["sku"] == sku)


def create(req):
    db = store.db
    body = req.body
    hs = req.headers.get_all("idempotency-key")
    key = ", ".join(hs) if hs else None
    if key:
        if key in _PROTO:
            raise TypeError("history is undefined")
        if key in db.idempotency:
            return 200, {"order": view(db.idempotency[key]), "replayed": True}
    cart_ref = get(body, "cart")
    s = js_str("" if (cart_ref is None or cart_ref is UNDEF) else cart_ref)
    cart = None
    if s and not (0xD800 <= ord(s[0]) <= 0xDFFF or ord(s[0]) > 0xFFFF):
        cart = find_cart(s[1:])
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
    number = f"{at.year}-{db.next_order}"
    db.next_order += 1
    customer = cart["customer"]
    lines = [dict(l) for l in cart["lines"]]
    pr = price(cart, get(body, "coupon"), get(body, "country"))
    note = get(body, "note")
    if note is None or note is UNDEF:
        note = UNDEF
    elif isinstance(note, str):
        note = js_str_slice(note, 0, 12)
    elif isinstance(note, list):
        note = note[:12]
    else:
        raise TypeError("note.slice is not a function")
    o = {
        "number": number,
        "customer": customer,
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
    return 201, {"order": view(o)}


def list_orders(req):
    want = req.query.get("status", [])
    lst = [o for o in store.db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in lst], "count": len(lst)}


def get_order(req):
    for o in store.db.orders:
        if o["number"] == req.params[0]:
            return 200, {"order": view(o), "history": o["history"]}
    return 404, {"error": "no such order"}


def set_status(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = get(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_str(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            _product(l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", create],
    ["GET", r"^/api/orders$", list_orders],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", get_order],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", set_status],
]
