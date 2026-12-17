"""Unit "pricing"."""
import math

import carts
from money import UNDEF, cents, fixed, jget, tostr

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}


class _Marker:
    def __init__(self, name):
        self.name = name


FUNC = _Marker("function")  # Object.prototype's methods: arithmetic gives NaN, JSON drops the key
PROTO = _Marker("object")  # VAT["__proto__"]: NaN too, JSON writes {}
PROTO_NAMES = {
    "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf",
    "toLocaleString", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__",
}


def price(cart, opts):
    coupon = jget(opts, "coupon") if opts is not None else UNDEF
    country = jget(opts, "country") if opts is not None else UNDEF
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    if coupon is None or coupon is UNDEF:
        coupon = ""
    if not isinstance(coupon, str):
        raise TypeError("toUpperCase is not a function")
    c = COUPONS.get(coupon.upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if goods >= 50 or not cart["lines"] else 4.95
    key = tostr(country)
    if key in PROTO_NAMES:
        rate = FUNC
    elif key == "__proto__":
        rate = PROTO
    else:
        rate = VAT.get(key, 0)
    numeric = rate if not isinstance(rate, _Marker) else math.nan
    tax = (goods + shipping) * numeric
    out = {
        "subtotal": cents(subtotal),
        "discount": cents(-discount),
        "shipping": shipping,
    }
    if rate is PROTO:
        out["taxRate"] = {}
    elif rate is not FUNC:
        out["taxRate"] = rate
    out["tax"] = cents(tax)
    out["total"] = cents(goods + shipping + tax)
    return out


def get_price(req):
    cart = carts.find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, {"coupon": coupon, "country": req.get("country")})
    total = p["total"]
    return 200, {"price": p, "display": f"{fixed(total)} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", get_price]]
