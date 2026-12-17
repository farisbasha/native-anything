"""Unit "pricing" (old/lib/pricing.mjs)."""
import math

import store
from carts import find_cart, js_string
from customers import OMIT
from money import cents, fixed

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# names every JS object has: VAT[name] is not undefined for these
PROTO_FUNCS = {"constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__",
               "__lookupSetter__", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "toLocaleString"}


def price(cart, coupon=None, country=None):
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    if coupon is None:
        coupon = ""
    if not isinstance(coupon, str):
        raise TypeError("toUpperCase")
    c = COUPONS.get(coupon.upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if (goods >= 50 or not cart["lines"]) else 4.95
    key = "undefined" if country is None else js_string(country)
    rate_out = None
    if key in VAT:
        rate = rate_out = VAT[key]
    elif key in PROTO_FUNCS:
        rate, rate_out = math.nan, OMIT
    elif key == "__proto__":
        rate, rate_out = math.nan, {}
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


def route_price(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country"))
    from customers import norm_json
    return 200, {"price": norm_json(p), "display": f"{fixed(p['total'])} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", route_price]]
