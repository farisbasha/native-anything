"""Unit "pricing"."""
import math

from carts import find_cart
from money import UNDEF, cents, fixed, g, js_str, out
import store

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# names that exist on every JS object: VAT[name] is a function (or Object.prototype), never undefined
_PROTO_FN = {
    "constructor", "toString", "valueOf", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable",
    "toLocaleString", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__",
}


def price(cart, body):
    coupon = g(body, "coupon") if body is not None else UNDEF
    country = g(body, "country") if body is not None else UNDEF
    return price_of(cart, coupon, country)


def price_of(cart, coupon, country):
    subtotal = 0
    for l in cart["lines"]:
        subtotal += l["price"] * l["qty"]
    if coupon is UNDEF or coupon is None:
        coupon = ""
    if not isinstance(coupon, str):
        raise TypeError("toUpperCase")
    c = COUPONS.get(coupon.upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if (goods >= 50 or not cart["lines"]) else 4.95
    key = js_str(country)
    special = None
    if key in _PROTO_FN:
        rate, special = float("nan"), "fn"
    elif key == "__proto__":
        rate, special = float("nan"), "obj"
    else:
        rate = VAT.get(key, 0)
    tax = (goods + shipping) * rate
    res = {"subtotal": cents(subtotal), "discount": cents(-discount), "shipping": shipping}
    if special is None:
        res["taxRate"] = rate
    elif special == "obj":
        res["taxRate"] = {}
    res["tax"] = cents(tax)
    res["total"] = cents(goods + shipping + tax)
    return res


def get_price(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price_of(cart, coupon, req.get("country"))
    total = p["total"]
    return out(200, {"price": p, "display": f"{fixed(total)} EUR"})


ROUTES = [["GET", r"^/api/carts/c(\d+)/price\Z", get_price]]
