"""Unit "pricing": port of old/lib/pricing.mjs."""
import math

from carts import find_cart
from money import PROTO_NAMES, UNDEF, cents, fixed, js_str, nullish, prop

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}


def coupon_for(coupon):
    if nullish(coupon):
        coupon = ""
    if not isinstance(coupon, str):
        raise TypeError("toUpperCase")
    return COUPONS.get(coupon.upper())


def price(cart, coupon=UNDEF, country=UNDEF):
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    c = coupon_for(coupon)
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if goods >= 50 or not cart["lines"] else 4.95
    key = js_str(country)
    rate_out = UNDEF
    if key in VAT:
        rate = rate_out = VAT[key]
    elif key in PROTO_NAMES:
        # VAT[key] is a function (or Object.prototype): arithmetic gives NaN, and a function is not written as JSON
        rate = math.nan
        rate_out = {} if key == "__proto__" else (lambda: None)
    else:
        rate = rate_out = 0
    tax = (goods + shipping) * rate
    return {
        "subtotal": cents(subtotal),
        "discount": cents(-discount),
        "shipping": shipping,
        "taxRate": rate_out,
        "tax": cents(tax),
        "total": cents(goods + shipping + tax),
    }


def get_price(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country"))
    return 200, {"price": p, "display": f"{fixed(p['total'])} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", get_price]]
