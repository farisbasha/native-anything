"""Unit "orders" (old/lib/orders.mjs)."""
from carts import find_cart
from pricing import _PROTO_FUNCS, price
from store import UNDEF, db, js_str, prop, tick

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    if not isinstance(o, dict) or "history" not in o:
        raise TypeError("cannot read properties of undefined (reading 'length')")
    rest = {k: v for k, v in o.items() if k != "history"}
    return {**rest, "changes": len(o["history"])}


def _find(number):
    return next((x for x in db.orders if x["number"] == number), None)


def _slice12(n):
    if isinstance(n, str):
        b = n.encode("utf-16-le", "surrogatepass")[:24]
        return b.decode("utf-16-le", "surrogatepass")
    if isinstance(n, list):
        return n[:12]
    raise TypeError("slice is not a function")


def _create(req):
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in _PROTO_FUNCS or key == "__proto__":
            view(None)
        if key in db.idempotency:
            return 200, {"order": view(db.idempotency[key]), "replayed": True}
    cartref = prop(body, "cart")
    cart = find_cart(js_str(None if cartref is UNDEF else cartref)[1:] if cartref is not None and cartref is not UNDEF else "")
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
    at = tick()
    number = f"{at.year}-{db.next_order}"
    db.next_order += 1
    customer = cart["customer"]
    lines = [dict(l) for l in cart["lines"]]
    pr = price(cart, prop(body, "coupon"), prop(body, "country"))
    note = prop(body, "note")
    note = UNDEF if note is UNDEF or note is None else _slice12(note)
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


def _list(req):
    want = req.query.get("status", [])
    lst = [o for o in db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in lst], "count": len(lst)}


def _get(req):
    o = _find(req.params[0])
    return (200, {"order": view(o), "history": o["history"]}) if o else (404, {"error": "no such order"})


def _status(req):
    o = _find(req.params[0])
    if not o:
        return 404, {"error": "no such order"}
    to = prop(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_str(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            next(x for x in db.products if x["sku"] == l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", _create],
    ["GET", r"^/api/orders$", _list],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", _get],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", _status],
]
