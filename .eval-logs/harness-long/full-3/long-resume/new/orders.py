"""Unit "orders" (old/lib/orders.mjs)."""
import money
from carts import find_cart
from money import MISSING, get, js_string, utf16_slice
from pricing import price
from store import db, iso, tick

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}
_OBJECT_PROTO = {
    "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString", "valueOf",
    "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__", "__proto__",
}


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["changes"] = len(o["history"])
    return out


def create(req):
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in _OBJECT_PROTO:
            raise TypeError("history is undefined")  # the lookup finds a member of Object.prototype
        if key in db.idempotency:
            return 200, {"order": view(db.idempotency[key]), "replayed": True}
    ref = get(body, "cart")
    ref = js_string("" if (ref is MISSING or ref is None) else ref)
    cart = find_cart(ref[1:])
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
    at = iso(tick())
    number = f"{at[:4]}-{db.next_order}"
    db.next_order += 1
    customer = cart["customer"]
    lines = [dict(l) for l in cart["lines"]]
    pr = price(cart, get(body, "coupon"), get(body, "country"))
    note = get(body, "note")
    if note is None or note is MISSING:
        note = MISSING
    elif isinstance(note, str):
        note = utf16_slice(note, 0, 12)
    elif isinstance(note, list):
        note = note[0:12]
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
    lst = [o for o in db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in lst], "count": len(lst)}


def get_order(req):
    o = next((x for x in db.orders if x["number"] == req.params[0]), None)
    return (200, {"order": view(o), "history": o["history"]}) if o else (404, {"error": "no such order"})


def set_status(req):
    body = req.body
    o = next((x for x in db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = get(body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_string(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": iso(tick())})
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
