"""Unit "orders"."""
import store
from carts import find_cart
from money import UNDEF, jget, js_str, nullish, route, slice16
from pricing import price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}
_PROTO = {
    "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
    "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__", "__proto__",
}


def view(o):
    r = {k: v for k, v in o.items() if k != "history"}
    r["changes"] = len(o["history"])
    return r


def _create(req):
    db = store.db
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in _PROTO:
            raise TypeError("history is undefined")
        if key in db.idempotency:
            return 200, {"order": view(db.idempotency[key]), "replayed": True}
    cid = js_str("" if nullish(jget(body, "cart")) else jget(body, "cart"))[1:]
    cart = find_cart(cid)
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    prods = {p["sku"]: p for p in db.products}
    for l in cart["lines"]:
        if prods[l["sku"]]["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        prods[l["sku"]]["stock"] -= l["qty"]
    at = store.tick()
    number = f"{at.year}-{db.next_order}"
    db.next_order += 1
    pr = price(cart, jget(body, "coupon"), jget(body, "country"))
    note = jget(body, "note")
    if nullish(note):
        note = UNDEF
    elif isinstance(note, str):
        note = slice16(note, 0, 12)
    elif isinstance(note, list):
        note = note[:12]
    else:
        raise TypeError("slice is not a function")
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
    return 201, {"order": view(o)}


def _list(req):
    want = req.query.get("status", [])
    lst = [o for o in store.db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in lst], "count": len(lst)}


def _get(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    return (200, {"order": view(o), "history": o["history"]}) if o else (404, {"error": "no such order"})


def _status(req):
    db = store.db
    o = next((x for x in db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = jget(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_str(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            next(p for p in db.products if p["sku"] == l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", route(_create)],
    ["GET", r"^/api/orders$", route(_list)],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", route(_get)],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", route(_status)],
]
