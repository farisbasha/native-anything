"""Unit "pricing"."""
import math

from carts import find_cart
from money import PROTO_NAMES, UNDEF, cents, fixed, getp, jsonable, js_str, nullish

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}


def upper(coupon):
    if nullish(coupon):
        return ""
    if not isinstance(coupon, str):
        raise TypeError("toUpperCase is not a function")
    return coupon.upper()


def price(cart, opts):
    coupon = getp(opts, "coupon")
    country = getp(opts, "country")
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    c = COUPONS.get(upper(coupon))
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if goods >= 50 or not cart["lines"] else 4.95
    key = js_str(country)
    rate_out = rate = 0
    if key in VAT:
        rate_out = rate = VAT[key]
    elif key in PROTO_NAMES:
        rate = math.nan
        rate_out = {} if key == "__proto__" else UNDEF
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
    if coupon and not COUPONS.get(coupon.upper()):
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, {"coupon": coupon, "country": req.get("country")})
    return 200, jsonable({"price": p, "display": f"{fixed(p['total'])} EUR"})


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", get_price]]
