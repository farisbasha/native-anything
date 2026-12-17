"""Unit "pricing": port of old/lib/pricing.mjs."""
import math

from carts import find_cart
from money import UNDEF, cents, fixed, js_str

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# VAT is a plain JS object: these keys of Object.prototype are found on it (functions, or the prototype itself)
_FUNCS = {"constructor", "toString", "toLocaleString", "valueOf", "hasOwnProperty", "isPrototypeOf",
          "propertyIsEnumerable", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__"}


def price(cart, coupon=UNDEF, country=UNDEF):
    subtotal = 0.0
    for l in cart["lines"]:
        subtotal = subtotal + float(l["price"]) * l["qty"]
    cp = "" if (coupon is None or coupon is UNDEF) else coupon
    if not isinstance(cp, str):
        raise TypeError("toUpperCase is not a function")
    c = COUPONS.get(cp.upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if goods >= 50 or not cart["lines"] else 4.95
    key = js_str(country)
    if key in VAT:
        rate = VAT[key]
        rate_out = rate
    elif key in _FUNCS:
        rate, rate_out = math.nan, UNDEF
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


def price_route(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country"))
    return 200, {"price": p, "display": f"{fixed(p['total'])} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", price_route]]
