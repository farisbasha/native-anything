"""Unit "orders": POST, GET /api/orders, GET /api/orders/{number}, POST /api/orders/{number}/status."""
import money as js
import store
from carts import find_cart
from pricing import price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}
_OBJ_NAMES = {"constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
              "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__"}


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["placedAt"] = store.iso(o["placedAt"])
    out["changes"] = len(o["history"])
    return out


def _history(o):
    return [{"from": h["from"], "to": h["to"], "at": store.iso(h["at"])} for h in o["history"]]


def _idem(key):
    """db.idempotency[key] on a plain JS object: the order, None, or a TypeError where view() would fail."""
    d = store.db.idempotency
    if key == "__proto__":
        if key in d:
            return d[key]
        raise TypeError("view")
    if key in d:
        return d[key]
    if "__proto__" in d and key in d["__proto__"]:
        if js.truthy(d["__proto__"][key]):
            raise TypeError("view")
        return None
    if key in _OBJ_NAMES:
        raise TypeError("view")
    return None


def _product(sku):
    return next(x for x in store.db.products if x["sku"] == sku)


def create(req):
    key = ", ".join(req.headers.get_all("idempotency-key") or [])
    if key:
        o = _idem(key)
        if o and js.truthy(o):
            return 200, {"order": view(o), "replayed": True}
    body = req.body
    ref = js.prop(body, "cart")
    ref = "" if ref is None or ref is js.UNDEFINED else js.to_string(ref)
    cart = None
    if ref and ord(ref[0]) <= 0xFFFF:
        cart = find_cart(ref[1:])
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
    customer = cart["customer"]
    lines = [dict(l) for l in cart["lines"]]
    p = price(cart, js.prop(body, "coupon"), js.prop(body, "country"))
    note = js.prop(body, "note")
    if note is None or note is js.UNDEFINED:
        note = js.UNDEFINED
    elif isinstance(note, str):
        note = js.slice16(note, 0, 12)
    elif isinstance(note, list):
        note = note[:12]
    else:
        raise TypeError("slice")
    o = {"number": number, "customer": customer, "status": "placed", "lines": lines, "price": p, "note": note,
         "placedAt": at, "history": []}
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
    return (200, {"order": view(o), "history": _history(o)}) if o else (404, {"error": "no such order"})


def set_status(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = js.prop(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js.to_string(to)}"}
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
