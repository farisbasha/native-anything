"""Unit "orders"."""
import store
from carts import find_cart
from money import UNDEF, js_str, prop
from pricing import price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}
_PROTO = {"constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
          "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__", "__proto__"}


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["changes"] = len(o["history"])
    return out


def _find_product(sku):
    return next(x for x in store.db.products if x["sku"] == sku)


def _create(req):
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in _PROTO:
            raise TypeError("history")
        if key in store.db.idempotency:
            return 200, {"order": view(store.db.idempotency[key]), "replayed": True}
    cref = prop(body, "cart")
    cart = find_cart(js_str("" if cref is UNDEF or cref is None else cref)[1:])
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
    number = f"{at.year}-{store.db.next_order}"
    store.db.next_order += 1
    customer = cart["customer"]
    lines = [dict(l) for l in cart["lines"]]
    pr = price(cart, prop(body, "coupon"), prop(body, "country"))
    note = prop(body, "note")
    o = {"number": number, "customer": customer, "status": "placed", "lines": lines, "price": pr}
    if note is not UNDEF and note is not None:
        if isinstance(note, (str, list)):
            o["note"] = note[:12]
        else:
            raise TypeError("slice")
    o["placedAt"] = at
    o["history"] = []
    cart["lines"] = []
    store.db.orders.append(o)
    if key:
        store.db.idempotency[key] = o
    return 201, {"order": view(o)}


def _list(req):
    want = req.query.get("status", [])
    lst = [o for o in store.db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in lst], "count": len(lst)}


def _get(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    return (200, {"order": view(o), "history": o["history"]}) if o else (404, {"error": "no such order"})


def _status(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = prop(req.body, "to")
    if not any(isinstance(n, str) and isinstance(to, str) and n == to for n in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_str(to)}"}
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
