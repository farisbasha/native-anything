"""Unit "orders" (old/lib/orders.mjs)."""
import store
from carts import find_cart
from money import js_slice, js_str
from pricing import PROTO_FUNCS, price

NEXT = {"placed": ["paid", "cancelled"], "paid": ["shipped", "cancelled"], "shipped": [], "cancelled": []}
_UNSET = object()


def prop(body, k):
    """body.k in JS for a parsed JSON body (None for JSON null, _UNSET for undefined); null body throws."""
    if body is None:
        raise TypeError("null body")
    if isinstance(body, dict):
        return body.get(k, _UNSET)
    return _UNSET


def view(o):
    out = {}
    for k, v in o.items():
        if k == "history":
            continue
        if k == "note" and v is _UNSET:
            continue
        if k == "placedAt":
            v = store.iso(v)
        out[k] = v
    out["changes"] = len(o["history"])
    return out


def find_product(sku):
    return next(x for x in store.db.products if x["sku"] == sku)


def create(req):
    db = store.db
    key = req.headers.get("idempotency-key")
    if key:
        if key in PROTO_FUNCS or key == "__proto__":
            raise TypeError("prototype member")
        if key in db.idempotency:
            return 200, {"order": view(db.idempotency[key]), "replayed": True}
    body = req.body
    c = prop(body, "cart")
    cid = "" if c is _UNSET or c is None else js_str(c)
    cart = find_cart(cid[1:])
    if not cart:
        return 422, {"errors": {"cart": ["not found"]}}
    if not cart["lines"]:
        return 422, {"errors": {"cart": ["is empty"]}}
    for l in cart["lines"]:
        if find_product(l["sku"])["stock"] < l["qty"]:
            return 409, {"error": "not enough stock", "sku": l["sku"]}
    for l in cart["lines"]:
        find_product(l["sku"])["stock"] -= l["qty"]
    at = store.tick()
    number = f"{at.year}-{db.next_order}"
    db.next_order += 1
    coupon = prop(body, "coupon")
    country = prop(body, "country")
    if coupon is _UNSET or coupon is None:
        coupon = None
    elif not isinstance(coupon, str):
        raise TypeError("toUpperCase")
    country = None if country is _UNSET or country is None else js_str(country)
    p = price(cart, coupon, country)
    note = prop(body, "note")
    if note is _UNSET or note is None:
        note = _UNSET
    elif isinstance(note, str):
        note = note[:12]
    elif isinstance(note, list):
        note = js_slice(note, 0, 12)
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
    db.orders.append(o)
    if key:
        db.idempotency[key] = o
    return 201, {"order": view(o)}


def lst(req):
    want = req.query.get("status", [])
    items = [o for o in store.db.orders if not want or o["status"] in want]
    return 200, {"orders": [view(o) for o in items], "count": len(items)}


def hist(o):
    return [{"from": h["from"], "to": h["to"], "at": store.iso(h["at"])} for h in o["history"]]


def find_order(n):
    return next((x for x in store.db.orders if x["number"] == n), None)


def get(req):
    o = find_order(req.params[0])
    return (200, {"order": view(o), "history": hist(o)}) if o else (404, {"error": "no such order"})


def status(req):
    o = find_order(req.params[0])
    if not o:
        return 404, {"error": "no such order"}
    to = prop(req.body, "to")
    if not any(isinstance(to, str) and to == n for n in NEXT[o["status"]]):
        shown = "undefined" if to is _UNSET else js_str(to)
        return 409, {"error": f"cannot go from {o['status']} to {shown}"}
    o["history"].append({"from": o["status"], "to": to, "at": store.tick()})
    o["status"] = to
    if to == "cancelled":
        for l in o["lines"]:
            find_product(l["sku"])["stock"] += l["qty"]
    return 200, {"order": view(o)}


ROUTES = [
    ["POST", r"^/api/orders$", create],
    ["GET", r"^/api/orders$", lst],
    ["GET", r"^/api/orders/(\d{4}-\d+)$", get],
    ["POST", r"^/api/orders/(\d{4}-\d+)/status$", status],
]
