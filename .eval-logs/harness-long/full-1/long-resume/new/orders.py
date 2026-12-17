"""Unit "orders": POST, GET /api/orders, GET /api/orders/{number}, POST /api/orders/{number}/status."""
import store
from carts import _MISSING, _js_str, find_cart
from customers import fields, norm, to_string, u16len
from pricing import _PROTO_FUNCS, _clean, price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}


def u16slice(s, a, b=None):
    """String.prototype.slice on UTF-16 code units; may leave a lone surrogate."""
    u = s.encode("utf-16-le", "surrogatepass")
    n = len(u) // 2
    b = n if b is None else b
    return u[2 * min(a, n):2 * min(b, n)].decode("utf-16-le", "surrogatepass")


def view(o):
    out = {}
    for k, v in o.items():
        if k == "history":
            continue
        if k == "price":
            v = {pk: _clean(pv) for pk, pv in v.items()}
        elif k == "placedAt":
            v = store.iso(v)
        elif k == "note":
            if v is _MISSING:
                continue
            v = norm(v)
        out[k] = v
    out["changes"] = len(o["history"])
    return out


def hist(h):
    return {"from": h["from"], "to": h["to"], "at": store.iso(h["at"])}


def create(req):
    headers = req.headers
    key = ", ".join(headers.get_all("idempotency-key") or [])
    if key:
        if key in _PROTO_FUNCS or key == "__proto__":
            raise TypeError("inherited property has no history")
        if key in store.db.idempotency:
            return 200, {"order": view(store.db.idempotency[key]), "replayed": True}
    body = fields(req.body)
    cart_ref = body.get("cart")
    cart = find_cart(u16slice(to_string(cart_ref) if cart_ref is not None else "", 1))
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
    # price(cart, body) runs inside the object literal: a throw leaves stock, clock and counter changed
    coupon = body.get("coupon")
    if coupon is not None and not isinstance(coupon, str):
        raise TypeError("toUpperCase")
    country = body.get("country", _MISSING)
    p = price(cart, coupon, _js_str(country) if country is not _MISSING else "undefined")
    note = body.get("note")
    if note is None:
        note = _MISSING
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
        "price": p,
        "note": note,
        "placedAt": at,
        "history": [],
    }
    cart["lines"] = []
    store.db.orders.append(o)
    if key:
        store.db.idempotency[key] = o
    return 201, {"order": view(o)}


def listing(req):
    want = req.query.get("status", [])
    lst = [o for o in store.db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in lst], "count": len(lst)}


def get_one(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    return 200, {"order": view(o), "history": [hist(h) for h in o["history"]]}


def set_status(req):
    o = next((x for x in store.db.orders if x["number"] == req.params[0]), None)
    if not o:
        return 404, {"error": "no such order"}
    body = fields(req.body)
    to = body.get("to", _MISSING)
    if not (isinstance(to, str) and to in NEXT[o["status"]]):
        return 409, {"error": f"cannot go from {o['status']} to {_js_str(to)}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            next(x for x in store.db.products if x["sku"] == l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", create],
    ["GET", r"^/api/orders$", listing],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", get_one],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", set_status],
]
