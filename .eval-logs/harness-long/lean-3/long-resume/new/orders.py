"""Unit "orders"."""
import store
from carts import find_cart
from money import PROTO_NAMES, UNDEF, getp, jsonable, js_slice_str, js_str, nullish, js_slice
from pricing import price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def view(o):
    out = {k: v for k, v in o.items() if k != "history"}
    out["changes"] = len(o["history"])
    return out


def create(req):
    body = req.body
    key = req.headers.get("idempotency-key")
    if key:
        if key in PROTO_NAMES:
            raise TypeError("history is undefined")
        if key in store.db.idempotency:
            return 200, jsonable({"order": view(store.db.idempotency[key]), "replayed": True})
    cart_ref = getp(body, "cart")
    cart = find_cart(js_slice_str("" if nullish(cart_ref) else js_str(cart_ref), 1, 10**9))
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    for l in cart["lines"]:
        p = next(x for x in store.db.products if x["sku"] == l["sku"])
        if p["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        next(x for x in store.db.products if x["sku"] == l["sku"])["stock"] -= l["qty"]
    at = store.tick()
    number = f"{at.year}-{store.db.next_order}"
    store.db.next_order += 1
    lines = [dict(l) for l in cart["lines"]]
    pr = price(cart, body)
    note = getp(body, "note")
    if nullish(note):
        note = UNDEF
    elif isinstance(note, str):
        note = js_slice_str(note, 0, 12)
    elif isinstance(note, list):
        note = js_slice(note, 0, 12)
    else:
        raise TypeError("slice is not a function")
    o = {"number": number, "customer": cart["customer"], "status": "placed", "lines": lines, "price": pr,
         "note": note, "placedAt": at, "history": []}
    cart["lines"] = []
    store.db.orders.append(o)
    if key:
        store.db.idempotency[key] = o
    return 201, jsonable({"order": view(o)})


def list_orders(req):
    want = req.query.get("status", [])
    lst = [o for o in store.db.orders if not want or o["status"] in want]
    return 200, jsonable({"orders": [view(o) for o in lst], "count": len(lst)})


def get_order(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    return (200, jsonable({"order": view(o), "history": o["history"]})) if o else (404, {"error": "no such order"})


def set_status(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    to = getp(req.body, "to")
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {js_str(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            next(x for x in store.db.products if x["sku"] == l["sku"])["stock"] += l["qty"]
    return 200, jsonable({"order": view(o)})


ROUTES = [
    ["POST", r"^/api/orders$", create],
    ["GET", r"^/api/orders$", list_orders],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", get_order],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", set_status],
]
