"""Unit "orders": POST, GET /api/orders, GET /api/orders/{number}, POST /api/orders/{number}/status."""
from carts import find_cart
from pricing import price
from store import db, iso, tick

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def product(sku):
    return next(x for x in db.products if x["sku"] == sku)


def view(o):
    v = {k: x for k, x in o.items() if k != "history"}
    v["placedAt"] = iso(o["placedAt"])
    v["changes"] = len(o["history"])
    return v


def create(req):
    b = req.body
    key = req.headers.get("idempotency-key")
    if key and key in db.idempotency:
        return 200, {"order": view(db.idempotency[key]), "replayed": True}
    cart = find_cart(str(b.get("cart") or "")[1:])
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    for l in cart["lines"]:
        if product(l["sku"])["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        product(l["sku"])["stock"] -= l["qty"]
    at = tick()
    o = {
        "number": f"{at.year}-{db.next_order}",
        "customer": cart["customer"],
        "status": "placed",
        "lines": [dict(l) for l in cart["lines"]],
        "price": price(cart, b.get("coupon"), b.get("country")),
        "placedAt": at,
        "history": [],
    }
    if b.get("note") is not None:
        o["note"] = b["note"].encode("utf-16-le")[:24].decode("utf-16-le", "replace")
    db.next_order += 1
    cart["lines"] = []
    db.orders.append(o)
    if key:
        db.idempotency[key] = o
    return 201, {"order": view(o)}


def listing(req):
    want = req.query.get("status", [])
    xs = [o for o in db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in xs], "count": len(xs)}


def find(number):
    return next((o for o in db.orders if o["number"] == number), None)


def get(req):
    o = find(req.params[0])
    if not o:
        return 404, {"error": "no such order"}
    return 200, {"order": view(o), "history": [{**h, "at": iso(h["at"])} for h in o["history"]]}


def move(req):
    o = find(req.params[0])
    if not o:
        return 404, {"error": "no such order"}
    to = req.body.get("to", "undefined") if "to" in req.body else "undefined"
    if to not in NEXT[o["status"]]:
        shown = "null" if to is None else to
        return 409, {"error": f"cannot go from {o['status']} to {shown}"}
    o["history"].append({"from": o["status"], "to": to, "at": tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            product(l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", create],
    ["GET", r"^/api/orders$", listing],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", get],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", move],
]
