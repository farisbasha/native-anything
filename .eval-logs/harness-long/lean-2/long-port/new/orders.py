"""Unit "orders"."""
import store
from carts import find_cart
from money import OBJ_PROTO, UNDEF, js_str, nullish, prop, truthy, u16slice
from pricing import price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["changes"] = len(o["history"])
    return out


def create(req):
    body, db = req.body, store.db
    key = req.headers.get_all("idempotency-key")
    key = ", ".join(key) if key else UNDEF
    if truthy(key):
        if key in OBJ_PROTO:
            raise TypeError("history")
        if key in db.idempotency:
            return 200, {"order": view(db.idempotency[key]), "replayed": True}
    ref = prop(body, "cart")
    ref = "" if nullish(ref) else js_str(ref)
    cart = None if (ref and ord(ref[0]) > 0xFFFF) else find_cart(ref[1:])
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
    number = f"{at.year}-{db.next_order}"
    db.next_order += 1
    pr = price(cart, (prop(body, "coupon"), prop(body, "country")))
    note = prop(body, "note")
    if nullish(note):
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
    if truthy(key):
        db.idempotency[key] = o
    return 201, {"order": view(o)}


def lst(req):
    want = req.query.get("status", [])
    items = [o for o in store.db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in items], "count": len(items)}


def get(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    return (200, {"order": view(o), "history": o["history"]}) if o else (404, {"error": "no such order"})


def status(req):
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
            next(x for x in store.db.products if x["sku"] == l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", create],
    ["GET", r"^/api/orders$", lst],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", get],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", status],
]
