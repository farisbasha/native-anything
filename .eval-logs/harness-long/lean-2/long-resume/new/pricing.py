"""Unit "pricing" (old/lib/pricing.mjs)."""
import math

from carts import find_cart
from money import UNDEF, cents, fixed, js_str

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# properties every JS object inherits: VAT[country] finds them
PROTO_FUNCS = {
    "constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__",
    "__lookupSetter__", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "toLocaleString",
}


def price(cart, coupon, country):
    """coupon and country are whatever the caller had: None/UNDEF, or any JSON value."""
    subtotal = 0.0
    for l in cart["lines"]:
        subtotal = subtotal + float(l["price"]) * float(l["qty"])
    if coupon is None or coupon is UNDEF:
        coupon = ""
    if not isinstance(coupon, str):
        raise TypeError("toUpperCase")
    c = COUPONS.get(coupon.upper())
    discount = 0.0
    if c and subtotal >= c.get("min", 0):
        discount = subtotal * c["percent"] / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if (goods >= 50 or not cart["lines"]) else 4.95
    key = js_str(country)
    shown = None
    if key in VAT:
        rate = shown = VAT[key]
    elif key in PROTO_FUNCS:
        rate, shown = math.nan, UNDEF  # a function: NaN in arithmetic, left out of the JSON
    elif key == "__proto__":
        rate, shown = math.nan, {}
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
