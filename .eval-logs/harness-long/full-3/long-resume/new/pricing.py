"""Unit "pricing" (old/lib/pricing.mjs)."""
import math

from carts import find_cart
from money import MISSING, cents, fixed, js_string, NAN
from store import db  # noqa: F401

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}


def _fn():
    pass


# Object.prototype members a plain-object lookup finds: functions, and __proto__ (an object)
_PROTO_FUNCS = {
    "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString", "valueOf",
    "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__",
}


def price(cart, coupon=MISSING, country=MISSING):
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    if coupon is MISSING or coupon is None:
        coupon = ""
    if not isinstance(coupon, str):
        raise TypeError("toUpperCase is not a function")
    c = COUPONS.get(coupon.upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if (goods >= 50 or not cart["lines"]) else 4.95
    key = js_string(country)
    if key in _PROTO_FUNCS:
        rate = _fn
        tax = NAN
    elif key == "__proto__":
        rate = {}
        tax = NAN
    else:
        rate = VAT.get(key, 0)
        tax = (goods + shipping) * rate
    return {
        "subtotal": cents(subtotal),
        "discount": cents(-discount),
        "shipping": shipping,
        "taxRate": rate,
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
