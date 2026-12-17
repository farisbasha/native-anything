"""Unit "orders" (old/lib/orders.mjs)."""
import carts
import pricing
import store
from money import JS_UNDEF, js_tostring

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}
# keys that already exist on a plain object ({}): db.idempotency[key] is truthy for them
_INHERITED = {
    "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
    "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__", "__proto__",
}


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["changes"] = len(o["history"])
    return out


def _get(b, k):
    return b.get(k, JS_UNDEF) if isinstance(b, dict) else JS_UNDEF


def _product(sku):
    return next(x for x in store.db.products if x["sku"] == sku)


def create(req):
    body = req.body
    vals = req.headers.get_all("idempotency-key")
    key = ", ".join(vals) if vals else None
    if key:
        if key in _INHERITED:
            raise TypeError("history is undefined")
        if store.db.idempotency.get(key):
            return 200, {"order": view(store.db.idempotency[key]), "replayed": True}
    if body is None:
        raise TypeError("null body")
    ref = _get(body, "cart")
    ref = "" if ref is JS_UNDEF or ref is None else js_tostring(ref)
    cart = carts.find_cart(ref[1:])
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    for l in cart["lines"]:
        if _product(l["sku"])["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        _product(l["sku"])["stock"] -= l["qty"]
    at = store.tick()
    number = f"{at.year}-{store.db.next_order}"
    store.db.next_order += 1
    o = {
        "number": number,
        "customer": cart["customer"],
        "status": "placed",
        "lines": [dict(l) for l in cart["lines"]],
    }
    o["price"] = pricing.price(cart, _get(body, "coupon"), _get(body, "country"))
    note = _get(body, "note")
    if note is JS_UNDEF or note is None:
        note = JS_UNDEF
    elif isinstance(note, str):
        u = note.encode("utf-16-le", "surrogatepass")[:24]
        note = u.decode("utf-16-le", "surrogatepass")
    elif isinstance(note, list):
        note = note[:12]
    else:
        raise TypeError("slice is not a function")
    o["note"] = note
    o["placedAt"] = at
    o["history"] = []
    cart["lines"] = []
    store.db.orders.append(o)
    if key:
        store.db.idempotency[key] = o
    return 201, {"order": view(o)}


def list_orders(req):
    want = req.query.get("status", [])
    lst = [o for o in store.db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in lst], "count": len(lst)}


def get_order(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if o:
        return 200, {"order": view(o), "history": o["history"]}
    return 404, {"error": "no such order"}


def set_status(req):
    body = req.body
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    if body is None:
        raise TypeError("null body")
    to = _get(body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_tostring(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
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
