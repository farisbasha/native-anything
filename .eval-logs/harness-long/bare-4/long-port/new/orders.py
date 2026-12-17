from carts import find_cart
from js import UNDEF, jsstr, nullish, prop, route
from pricing import price
from store import db, tick

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}
PROTO = {"constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toString", "toLocaleString",
         "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__", "__proto__"}


def view(o):
    r = {k: v for k, v in o.items() if k != "history"}
    r["changes"] = len(o["history"])
    return r


def do_create(req):
    key = req.headers.get("idempotency-key")
    if key:
        if key in PROTO:
            raise TypeError("history")
        if key in db.idempotency:
            return 200, {"order": view(db.idempotency[key]), "replayed": True}
    body = req.body
    cref = prop(body, "cart")
    cart = find_cart(jsstr("" if nullish(cref) else cref)[1:])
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
    pr = price(cart, prop(body, "coupon"), prop(body, "country"))
    note = prop(body, "note")
    if nullish(note):
        note = UNDEF
    elif isinstance(note, str):
        note = note.encode("utf-16-le", "surrogatepass")[:24].decode("utf-16-le", "surrogatepass")
    elif isinstance(note, list):
        note = note[:12]
    else:
        raise TypeError("slice")
    o = {"number": number, "customer": cart["customer"], "status": "placed", "lines": [dict(l) for l in cart["lines"]],
         "price": pr}
    if note is not UNDEF:
        o["note"] = note
    o["placedAt"] = at
    o["history"] = []
    cart["lines"] = []
    db.orders.append(o)
    if key:
        db.idempotency[key] = o
    return 201, {"order": view(o)}


def do_list(req):
    want = req.query.get("status", [])
    lst = [o for o in db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in lst], "count": len(lst)}


def do_get(req):
    o = next((x for x in db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    return 200, {"order": view(o), "history": o["history"]}


def do_status(req):
    o = next((x for x in db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = prop(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {jsstr(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            next(x for x in db.products if x["sku"] == l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    route("POST", r"^/api/orders$", do_create),
    route("GET", r"^/api/orders$", do_list),
    route("GET", r"^/api/orders/(\d{4}-\d+)$", do_get),
    route("POST", r"^/api/orders/(\d{4}-\d+)/status$", do_status),
]
