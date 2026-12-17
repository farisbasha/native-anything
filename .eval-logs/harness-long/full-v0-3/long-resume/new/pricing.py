"""Unit "pricing": port of old/lib/pricing.mjs."""
from money import NAN, UNDEF, OBJECT_PROTO_NAMES, cents, fixed, get, to_str
from carts import find_cart

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}


def price(cart, opts):
    coupon = get(opts, "coupon")
    country = get(opts, "country")
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    if coupon is None or coupon is UNDEF:
        coupon = ""
    if not isinstance(coupon, str):
        raise TypeError("toUpperCase is not a function")
    c = COUPONS.get(coupon.upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = subtotal * c["percent"] / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if (goods >= 50 or not cart["lines"]) else 4.95
    key = to_str(country)
    shown = None  # what taxRate looks like in JSON
    if key in VAT:
        rate = shown = VAT[key]
    elif key in OBJECT_PROTO_NAMES:
        rate = NAN  # a function or Object.prototype: the product is NaN
        shown = {} if key == "__proto__" else UNDEF
    else:
        rate = shown = 0
    tax = (goods + shipping) * rate
    return {
        "subtotal": cents(subtotal),
        "discount": cents(-discount),
        "shipping": shipping,
        "taxRate": shown,
        "tax": cents(tax),
        "total": cents(goods + shipping + tax),
    }


def price_route(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and COUPONS.get(coupon.upper()) is None:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, {"coupon": coupon, "country": req.get("country")})
    return 200, {"price": p, "display": f"{fixed(p['total'])} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", price_route]]
