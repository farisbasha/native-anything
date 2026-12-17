"""Unit "pricing"."""
import math

from carts import find_cart
from money import UNDEF, cents, clean, fixed, js_string, nullish, prop

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# names every JavaScript object inherits: VAT[name] is a function (or the prototype itself), not a rate
PROTO_FUNCS = {"constructor", "toString", "valueOf", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable",
               "toLocaleString", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__"}


def price(cart, coupon=UNDEF, country=UNDEF):
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    if nullish(coupon):
        key = ""
    elif isinstance(coupon, str):
        key = coupon.upper()
    else:
        raise TypeError("toUpperCase")
    c = COUPONS.get(key)
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if goods >= 50 or not cart["lines"] else 4.95
    ck = js_string(country)
    rate_out = True
    if ck in PROTO_FUNCS:
        rate, rate_out = math.nan, False
    elif ck == "__proto__":
        rate, rate_out = math.nan, None
    else:
        rate = VAT.get(ck, 0)
    tax = (goods + shipping) * rate
    out = {"subtotal": cents(subtotal), "discount": cents(-discount), "shipping": shipping}
    if rate_out is True:
        out["taxRate"] = rate
    elif rate_out is None:
        out["taxRate"] = {}
    out["tax"] = cents(tax)
    out["total"] = cents(goods + shipping + tax)
    return out


def get(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon if coupon is not None else None, req.get("country"))
    total = p["total"]
    return 200, clean({"price": p, "display": f"{fixed(total)} EUR"})


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", get]]
