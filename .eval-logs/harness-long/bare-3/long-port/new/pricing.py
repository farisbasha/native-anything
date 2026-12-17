"""Unit "pricing"."""
import math

from carts import find_cart
from money import UNDEF, cents, fixed, js_str, nullish, route

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# names every JS object inherits: looking them up in VAT gives a function (or Object.prototype), not nothing
_PROTO_FUNCS = {
    "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
    "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__",
}


def price(cart, coupon=UNDEF, country=UNDEF):
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    if nullish(coupon):
        key = ""
    elif isinstance(coupon, str):
        key = coupon
    else:
        raise TypeError("toUpperCase is not a function")
    c = COUPONS.get(key.upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = subtotal * c["percent"] / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if goods >= 50 or not cart["lines"] else 4.95
    ck = None if nullish(country) else js_str(country)
    odd = None
    if ck in _PROTO_FUNCS:
        odd = "omit"
    elif ck == "__proto__":
        odd = "obj"
    rate = 0 if odd or ck not in VAT else VAT[ck]
    if odd:
        tax = math.nan
    else:
        tax = (goods + shipping) * rate
    out = {"subtotal": cents(subtotal), "discount": cents(-discount), "shipping": shipping}
    if odd == "obj":
        out["taxRate"] = {}
    elif not odd:
        out["taxRate"] = rate
    out["tax"] = cents(tax)
    out["total"] = cents(goods + shipping + tax)
    return out


def _price(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon if coupon is not None else None, req.get("country"))
    return 200, {"price": p, "display": f"{fixed(p['total'])} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", route(_price)]]
