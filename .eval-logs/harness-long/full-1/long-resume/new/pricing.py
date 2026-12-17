"""Unit "pricing": GET /api/carts/c{id}/price."""
import math

import money
from carts import find_cart
from customers import norm

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# Properties every JS object inherits: VAT[country] finds these for such a country.
_PROTO_FUNCS = {"constructor", "toString", "toLocaleString", "valueOf", "hasOwnProperty", "isPrototypeOf",
                "propertyIsEnumerable", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__"}


def price(cart, coupon, country):
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    c = COUPONS.get((coupon if coupon is not None else "").upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = subtotal * c["percent"] / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if (goods >= 50 or not cart["lines"]) else 4.95
    omit_rate = False
    if country in VAT:
        rate = VAT[country]
    elif country in _PROTO_FUNCS:
        rate, omit_rate = math.nan, True
    elif country == "__proto__":
        rate = math.nan
    else:
        rate = 0
    tax = (goods + shipping) * rate
    out = {"subtotal": money.cents(subtotal), "discount": money.cents(-discount), "shipping": shipping}
    if not omit_rate:
        out["taxRate"] = {} if country == "__proto__" else rate
    out["tax"] = money.cents(tax)
    out["total"] = money.cents(goods + shipping + tax)
    return out


def _clean(v):
    return None if isinstance(v, float) and not math.isfinite(v) else norm(v)


def get_price(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    country = req.get("country")
    p = price(cart, coupon, country)
    display = f"{money.fixed(p['total'])} EUR"
    return 200, {"price": {k: _clean(v) for k, v in p.items()}, "display": display}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", get_price]]
