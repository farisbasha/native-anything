"""Unit "orders" (old/lib/orders.mjs)."""
import carts
import pricing
import store
from money import PROTO, js_tostring, prop

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["changes"] = len(o["history"])
    return out


def _product(sku):
    return next(x for x in store.db.products if x["sku"] == sku)


def create(req):
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in PROTO:
            raise TypeError("not an order")
        if key in store.db.idempotency:
            return 200, {"order": view(store.db.idempotency[key]), "replayed": True}
    ref = prop(body, "cart")
    cart = carts.find_cart(js_tostring("" if ref is None else ref)[1:])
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
    note = prop(body, "note")
    if note is not None and not isinstance(note, (str, list)):
        raise TypeError("slice")
    o = {"number": number, "customer": cart["customer"], "status": "placed",
         "lines": [dict(l) for l in cart["lines"]],
         "price": pricing.price(cart, prop(body, "coupon"), prop(body, "country"))}
    if note is not None:
        o["note"] = _slice12(note)
    o["placedAt"] = at
    o["history"] = []
    cart["lines"] = []
    store.db.orders.append(o)
    if key:
        store.db.idempotency[key] = o
    return 201, {"order": view(o)}


def _slice12(s):
    if isinstance(s, list):
        return s[:12]
    u = s.encode("utf-16-le", "surrogatepass")[:24]
    return u.decode("utf-16-le", "surrogatepass")


def list_orders(req):
    want = req.query.get("status", [])
    lst = [o for o in store.db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in lst], "count": len(lst)}


def get_order(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    return (200, {"order": view(o), "history": o["history"]}) if o else (404, {"error": "no such order"})


def set_status(req):
    body = req.body
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = prop(body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_tostring(to) if to is not None or (isinstance(body, dict) and 'to' in body) else 'undefined'}"}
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
