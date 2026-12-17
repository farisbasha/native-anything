"""Unit "orders" (old/lib/orders.mjs)."""
from carts import find_cart
from money import PROTO_NAMES, UNDEF, JsError, js_str, prop, utf16_slice, utf16_len
from pricing import price
from store import db, tick

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["changes"] = len(o["history"])
    return out


def _product(sku):
    return next(p for p in db.products if p["sku"] == sku)


def create(req):
    body = req.body
    key = (req.headers.get("idempotency-key") or "").strip()
    if key:
        if key in PROTO_NAMES:
            raise JsError("inherited property found")  # view() of a function: history.length throws
        if key in db.idempotency:
            return 200, {"order": view(db.idempotency[key]), "replayed": True}
    cref = prop(body, "cart")
    cart = find_cart(js_str("" if (cref is None or cref is UNDEF) else cref)[1:])
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    for l in cart["lines"]:
        if _product(l["sku"])["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        _product(l["sku"])["stock"] -= l["qty"]
    at = tick()
    number = f"{at.year}-{db.next_order}"
    db.next_order += 1
    customer = cart["customer"]
    lines = [dict(l) for l in cart["lines"]]
    pr = price(cart, prop(body, "coupon"), prop(body, "country"))
    note = prop(body, "note")
    if note is None or note is UNDEF:
        note = UNDEF
    elif isinstance(note, str):
        note = utf16_slice(note, 0, min(12, utf16_len(note)))
    elif isinstance(note, list):
        note = note[:12]
    else:
        raise JsError("slice is not a function")
    o = {"number": number, "customer": customer, "status": "placed", "lines": lines, "price": pr, "note": note,
         "placedAt": at, "history": []}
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
    if not o:
        return 404, {"error": "no such order"}
    return 200, {"order": view(o), "history": o["history"]}


def set_status(req):
    o = next((x for x in db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = prop(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_str(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": tick()})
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
