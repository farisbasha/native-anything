"""Unit "orders"."""
import store
from carts import find_cart
from money import UNDEF, clean, js_string, nullish, prop, u16slice
from pricing import PROTO_FUNCS, price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}
ORDER_KEYS = ("number", "customer", "status", "lines", "price", "note", "placedAt", "history")


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["placedAt"] = store.iso(out["placedAt"])
    out["changes"] = len(o["history"])
    return out


def lookup_key(key):
    """db.idempotency[key] on a plain JavaScript object, as far as it matters."""
    idem = store.db.idempotency
    if key in idem and key != "__proto__":
        return idem[key]
    if key in PROTO_FUNCS:
        raise TypeError("function has no history")
    if key == "__proto__":
        if "__proto__" in idem:
            return idem["__proto__"]
        raise TypeError("prototype has no history")
    proto = idem.get("__proto__")
    if proto is not None and key in proto and proto[key] not in (UNDEF, None, "", 0, False):
        raise TypeError("inherited value has no history")
    return None


def create(req):
    key = req.headers.get("idempotency-key")
    if key:
        prev = lookup_key(key)
        if prev:
            return 200, clean({"order": view(prev), "replayed": True})
    body = req.body
    cref = prop(body, "cart")
    cart = find_cart(u16slice(js_string("" if nullish(cref) else cref), 1))
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    prods = {p["sku"]: p for p in store.db.products}
    for l in cart["lines"]:
        if prods[l["sku"]]["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        prods[l["sku"]]["stock"] -= l["qty"]
    at = store.tick()
    number = f"{at.year}-{store.db.next_order}"
    store.db.next_order += 1
    pr = price(cart, prop(body, "coupon"), prop(body, "country"))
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
    store.db.orders.append(o)
    if key:
        store.db.idempotency[key] = o
    return 201, clean({"order": view(o)})


def lst(req):
    want = req.query.get("status", [])
    items = [o for o in store.db.orders if not want or o["status"] in want]
    return 200, clean({"orders": [view(o) for o in items], "count": len(items)})


def find(number):
    return next((x for x in store.db.orders if x["number"] == number), None)


def get(req):
    o = find(req.params[0])
    if not o:
        return 404, {"error": "no such order"}
    hist = [{"from": h["from"], "to": h["to"], "at": store.iso(h["at"])} for h in o["history"]]
    return 200, clean({"order": view(o), "history": hist})


def status(req):
    o = find(req.params[0])
    if not o:
        return 404, {"error": "no such order"}
    to = prop(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_string(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            next(p for p in store.db.products if p["sku"] == l["sku"])["stock"] += l["qty"]
    return 200, clean({"order": view(o)})


ROUTES = [
    ["POST", r"^/api/orders$", create],
    ["GET", r"^/api/orders$", lst],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", get],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", status],
]
