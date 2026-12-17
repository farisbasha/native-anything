"""Unit "pricing" (old/lib/pricing.mjs)."""
import math

import carts
import money

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# Object.prototype members: VAT[country] finds them in JS (a function, or {} for __proto__)
_PROTO_FUNCS = {"constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString",
                "toString", "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__"}


def price(cart, coupon=None, country=None):
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    c = COUPONS.get((coupon or "").upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if goods >= 50 or not cart["lines"] else 4.95
    shown = None
    if country in VAT:
        rate = shown = VAT[country]
    elif country in _PROTO_FUNCS:
        rate, shown = math.nan, money.UNDEF
    elif country == "__proto__":
        rate, shown = math.nan, {}
    else:
        rate = shown = 0
    tax = (goods + shipping) * rate
    return {
        "subtotal": money.cents(subtotal),
        "discount": money.cents(-discount),
        "shipping": shipping,
        "taxRate": shown,
        "tax": money.cents(tax),
        "total": money.cents(goods + shipping + tax),
    }


def route(req):
    cart = carts.find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country"))
    return 200, {"price": p, "display": f"{money.fixed(p['total'])} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", route]]
