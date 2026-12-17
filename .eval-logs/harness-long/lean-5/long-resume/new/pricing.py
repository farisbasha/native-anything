"""Unit "pricing": GET /api/carts/c{id}/price."""
from carts import find_cart
from money import UNDEF, cents, fixed, js_tostring

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# keys that exist on every JS object: VAT[key] finds them on Object.prototype
PROTO_FUNCS = {
    "constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__",
    "__lookupSetter__", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "toLocaleString",
}


def price(cart, coupon=UNDEF, country=UNDEF):
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    cp = "" if coupon is UNDEF or coupon is None else coupon
    if not isinstance(cp, str):
        raise TypeError("toUpperCase")
    c = COUPONS.get(cp.upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if (goods >= 50 or not cart["lines"]) else 4.95
    key = js_tostring(country)
    rate_out = None
    omit_rate = False
    if key in VAT:
        rate = VAT[key]
        rate_out = rate
    elif key in PROTO_FUNCS:
        rate = float("nan")
        omit_rate = True
    elif key == "__proto__":
        rate = float("nan")
        rate_out = {}
    else:
        rate = 0
        rate_out = 0
    tax = (goods + shipping) * rate
    out = {"subtotal": cents(subtotal), "discount": cents(-discount), "shipping": shipping}
    if not omit_rate:
        out["taxRate"] = rate_out
    out["tax"] = cents(tax)
    out["total"] = cents(goods + shipping + tax)
    return out


def get_price(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and COUPONS.get(coupon.upper()) is None:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country"))
    return 200, {"price": p, "display": f"{fixed(p['total'])} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", get_price]]
