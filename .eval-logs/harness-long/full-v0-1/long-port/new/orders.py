"""Unit "orders"."""
import carts
import pricing
import store
from money import UNDEFINED, get, js_str, norm

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}
_PROTO = {"constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__",
          "__lookupSetter__", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "__proto__",
          "toLocaleString"}


def view(o):
    rest = {k: v for k, v in o.items() if k != "history"}
    rest["placedAt"] = store.iso(o["placedAt"])
    return norm({**rest, "changes": len(o["history"])})


def product(sku):
    return next(x for x in store.db.products if x["sku"] == sku)


def js_slice12(v):
    if v is None or v is UNDEFINED:
        return UNDEFINED
    if isinstance(v, str):
        b = v.encode("utf-16-le", "surrogatepass")[:24]
        return b.decode("utf-16-le", "surrogatepass")
    if isinstance(v, list):
        return v[:12]
    raise TypeError("slice is not a function")


def create(req):
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in _PROTO:
            raise TypeError("history is undefined")
        if key in store.db.idempotency:
            return 200, {"order": view(store.db.idempotency[key]), "replayed": True}
    cart_ref = get(body, "cart")
    cart_ref = "" if cart_ref is None or cart_ref is UNDEFINED else js_str(cart_ref)
    cart = carts.find_cart(cart_ref[1:])
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    for l in cart["lines"]:
        if product(l["sku"])["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        product(l["sku"])["stock"] -= l["qty"]
    at = store.tick()
    number = f"{at.year}-{store.db.next_order}"
    store.db.next_order += 1
    o = {
        "number": number,
        "customer": cart["customer"],
        "status": "placed",
        "lines": [dict(l) for l in cart["lines"]],
        "price": pricing.price(cart, get(body, "coupon"), get(body, "country")),
    }
    note = js_slice12(get(body, "note"))
    if note is not UNDEFINED:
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


def find(number):
    return next((x for x in store.db.orders if x["number"] == number), None)


def get_order(req):
    o = find(req.params[0])
    if not o:
        return 404, {"error": "no such order"}
    return 200, {"order": view(o), "history": [{**h, "at": store.iso(h["at"])} for h in o["history"]]}


def set_status(req):
    o = find(req.params[0])
    if not o:
        return 404, {"error": "no such order"}
    to = get(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_str(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            product(l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", create],
    ["GET", r"^/api/orders$", list_orders],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", get_order],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", set_status],
]
