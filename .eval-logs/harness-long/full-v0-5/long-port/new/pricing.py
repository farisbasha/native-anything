"""Unit "pricing" (old/lib/pricing.mjs)."""
import math

import carts
from money import UNDEF, cents, fixed, js_str

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# property names every JavaScript object inherits: VAT[name] is a function (or an object for __proto__)
PROTO_FUNCS = {
    "constructor", "toString", "valueOf", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable",
    "toLocaleString", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__",
}


def price(cart, coupon=None, country=None):
    """coupon and country are what the caller passed: None for null, UNDEF for missing, else a JSON value."""
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    if coupon is UNDEF or coupon is None:
        coupon = ""
    if not isinstance(coupon, str):
        raise TypeError("toUpperCase is not a function")
    c = COUPONS.get(coupon.upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if goods >= 50 or not cart["lines"] else 4.95
    key = js_str(country)
    omit_rate = False
    rate_out = None
    if key in PROTO_FUNCS:
        rate = math.nan
        omit_rate = True
    elif key == "__proto__":
        rate = math.nan
        rate_out = {}
    else:
        rate = VAT.get(key, 0)
        rate_out = rate
    tax = (goods + shipping) * rate
    out = {"subtotal": cents(subtotal), "discount": cents(-discount), "shipping": shipping}
    if not omit_rate:
        out["taxRate"] = rate_out
    out["tax"] = cents(tax)
    out["total"] = cents(goods + shipping + tax)
    return out


def get_price(req):
    cart = carts.find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and COUPONS.get(coupon.upper()) is None:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country"))
    return 200, {"price": p, "display": f"{fixed(p['total'])} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", get_price]]
