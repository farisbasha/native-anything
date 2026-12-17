"""Unit "pricing" (old/lib/pricing.mjs)."""
import math

from carts import find_cart
from customers import UNDEF
from money import PROTO_FUNCS, cents, fixed, norm, to_string

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}


def price(cart, coupon=None, country=None):
    """coupon/country as JS would see them: None or UNDEF are nullish."""
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    if coupon is None or coupon is UNDEF:
        coupon = ""
    if not isinstance(coupon, str):
        raise TypeError("toUpperCase")
    c = COUPONS.get(coupon.upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if (goods >= 50 or not cart["lines"]) else 4.95
    key = "undefined" if country is UNDEF else to_string(country)
    omit = False
    if key in PROTO_FUNCS:
        rate, omit = math.nan, True
    elif key == "__proto__":
        rate = {}
    else:
        rate = VAT.get(key, 0)
    nan = isinstance(rate, dict)
    tax = math.nan if nan else (goods + shipping) * rate
    out = {"subtotal": cents(subtotal), "discount": cents(-discount), "shipping": shipping}
    if not omit:
        out["taxRate"] = rate
    out["tax"] = cents(tax)
    out["total"] = cents(goods + shipping + tax)
    return out


def get_price(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country"))
    return 200, norm({"price": p, "display": f"{fixed(p['total'])} EUR"})


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", get_price]]
