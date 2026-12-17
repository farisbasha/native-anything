import store
from carts import find_cart
from money import PROTO_NAMES, UNDEF, clean, nullish, prop, jsslice, jslen, to_str
from pricing import price

db = store.db
NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["changes"] = len(o["history"])
    return out


def create(req):
    key = req.headers.get("idempotency-key")
    if key:
        if key in PROTO_NAMES:
            raise TypeError("history")
        if key in db.idempotency:
            return 200, clean({"order": view(db.idempotency[key]), "replayed": True})
    body = req.body
    cart = find_cart(jsslice(to_str(prop(body, "cart")) if not nullish(prop(body, "cart")) else "", 1, 1 << 30))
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
    pr = price(cart, prop(body, "coupon"), prop(body, "country"))
    note = prop(body, "note")
    if nullish(note):
        note = UNDEF
    elif isinstance(note, str):
        note = jsslice(note, 0, 12)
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
    if key:
        db.idempotency[key] = o
    return 201, clean({"order": view(o)})


def list_(req):
    want = req.query.get("status", [])
    lst = [o for o in db.orders if not want or o["status"] in want]
    return 200, clean({"orders": [view(o) for o in lst], "count": len(lst)})


def get(req):
    o = next((x for x in db.orders if x["number"] == req.params[0]), None)
    return (200, clean({"order": view(o), "history": o["history"]})) if o else (404, {"error": "no such order"})


def status(req):
    o = next((x for x in db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = prop(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {to_str(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            next(x for x in db.products if x["sku"] == l["sku"])["stock"] += l["qty"]
    return 200, clean({"order": view(o)})


ROUTES = [
    ["POST", r"^/api/orders$", create],
    ["GET", r"^/api/orders$", list_],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", get],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", status],
]
