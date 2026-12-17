"""Unit "pricing"."""
import math

import carts
import store
from money import OMIT, UNDEFINED, cents, fixed, js_str, norm

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# names every JavaScript object has: VAT[country] finds a function (or the prototype) for these
_FUNCS = {"constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__",
          "__lookupSetter__", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "toLocaleString"}


def upper(coupon):
    if coupon is None or coupon is UNDEFINED:
        return ""
    if not isinstance(coupon, str):
        raise TypeError("toUpperCase is not a function")
    return coupon.upper()


def price(cart, coupon=UNDEFINED, country=UNDEFINED):
    """The raw price (floats, NaN, OMIT); norm() turns it into what a client sees."""
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    c = COUPONS.get(upper(coupon))
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if (goods >= 50 or not cart["lines"]) else 4.95
    key = js_str(country)
    tax_rate_out = None
    if key in VAT:
        rate = VAT[key]
        tax_rate_out = rate
    elif key in _FUNCS:
        rate = math.nan
        tax_rate_out = OMIT
    elif key == "__proto__":
        rate = math.nan
        tax_rate_out = {}
    else:
        rate = 0
        tax_rate_out = 0
    tax = (goods + shipping) * rate
    return {
        "subtotal": cents(subtotal),
        "discount": cents(-discount),
        "shipping": shipping,
        "taxRate": tax_rate_out,
        "tax": cents(tax),
        "total": cents(goods + shipping + tax),
    }


def price_route(req):
    cart = carts.find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and upper(coupon) not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country"))
    return 200, norm({"price": p, "display": f"{fixed(p['total'])} EUR"})


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", price_route]]
