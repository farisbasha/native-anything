"""Unit "orders": mirrors old/lib/orders.mjs."""
import store
from money import UNDEF, prop, js_str
from carts import find_cart
from pricing import price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}
_OBJ_PROTO = {
    "constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__", "__lookupSetter__",
    "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "__proto__", "toLocaleString",
}


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["placedAt"] = store.iso(o["placedAt"])
    out["changes"] = len(o["history"])
    return out


def _history(o):
    return [{"from": h["from"], "to": h["to"], "at": store.iso(h["at"])} for h in o["history"]]


def _find_product(sku):
    return next(p for p in store.db.products if p["sku"] == sku)


def _create(req):
    db = store.db
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in _OBJ_PROTO:
            raise TypeError("history is undefined")
        if key in db.idempotency:
            return 200, {"order": view(db.idempotency[key]), "replayed": True}
    ref = prop(body, "cart")
    ref = "" if ref is None or ref is UNDEF else js_str(ref)
    cart = find_cart(ref[1:])
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    for l in cart["lines"]:
        if _find_product(l["sku"])["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        _find_product(l["sku"])["stock"] -= l["qty"]
    at = store.tick()
    number = "%d-%d" % (at.year, db.next_order)
    db.next_order += 1
    lines = [dict(l) for l in cart["lines"]]
    p = price(cart, prop(body, "coupon"), prop(body, "country"))
    note = prop(body, "note")
    if note is UNDEF or note is None:
        note = UNDEF
    elif isinstance(note, str):
        u = note.encode("utf-16-le", "surrogatepass")[:24]
        note = u.decode("utf-16-le", "surrogatepass")
    elif isinstance(note, list):
        note = note[:12]
    else:
        raise TypeError("note.slice is not a function")
    o = {"number": number, "customer": cart["customer"], "status": "placed", "lines": lines, "price": p}
    if note is not UNDEF:
        o["note"] = note
    o["placedAt"] = at
    o["history"] = []
    cart["lines"] = []
    db.orders.append(o)
    if key:
        db.idempotency[key] = o
    return 201, {"order": view(o)}


def _list(req):
    want = req.query.get("status", [])
    lst = [o for o in store.db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in lst], "count": len(lst)}


def _find(number):
    return next((x for x in store.db.orders if x["number"] == number), None)


def _get(req):
    o = _find(req.params[0])
    return (200, {"order": view(o), "history": _history(o)}) if o else (404, {"error": "no such order"})


def _status(req):
    o = _find(req.params[0])
    if not o:
        return 404, {"error": "no such order"}
    to = prop(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": "cannot go from %s to %s" % (o["status"], js_str(to))}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            _find_product(l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", _create],
    ["GET", r"^/api/orders$", _list],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", _get],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", _status],
]
