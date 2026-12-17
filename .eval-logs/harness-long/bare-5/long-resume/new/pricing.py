"""Unit "pricing"."""
import math

from carts import find_cart
from money import PROTO_FUNCS, UNDEF, bget, cents, fixed, js_tostring

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}


def price(cart, coupon=None, country=UNDEF):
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
    shipping = 0 if goods >= 50 or not cart["lines"] else 4.95
    key = js_tostring(country)
    rate_out = rate = 0
    if country is None:
        key = "null"
    if key in VAT:
        rate_out = rate = VAT[key]
    elif key in PROTO_FUNCS:
        rate, rate_out = math.nan, UNDEF
    elif key == "__proto__":
        rate, rate_out = math.nan, {}
    tax = (goods + shipping) * rate
    return {
        "subtotal": cents(subtotal),
        "discount": cents(-discount),
        "shipping": shipping,
        "taxRate": rate_out,
        "tax": cents(tax),
        "total": cents(goods + shipping + tax),
    }


def route(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country") if req.get("country") is not None else None)
    return 200, {"price": p, "display": f"{fixed(p['total'])} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", route]]
