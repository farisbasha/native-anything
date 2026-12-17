"""Unit "pricing" (old/lib/pricing.mjs)."""
from carts import find_cart
from money import cents, fixed
from store import UNDEF, js_str

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# names every JS object inherits: VAT[name] is not nullish for these
_PROTO_FUNCS = {
    "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
    "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__",
}


def price(cart, coupon=UNDEF, country=UNDEF):
    """subtotal, then the coupon, then shipping (free from 50 after the coupon), then tax on goods and shipping"""
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    if coupon is UNDEF or coupon is None:
        key = ""
    elif isinstance(coupon, str):
        key = coupon.upper()
    else:
        raise TypeError("toUpperCase is not a function")
    c = COUPONS.get(key)
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if goods >= 50 or not cart["lines"] else 4.95
    ck = js_str(country)
    rate_out = UNDEF
    if ck in VAT:
        rate = rate_out = VAT[ck]
    elif ck in _PROTO_FUNCS or ck == "__proto__":
        rate = float("nan")
        rate_out = {} if ck == "__proto__" else UNDEF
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


def _price(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country"))
    return 200, {"price": p, "display": f"{fixed(p['total'])} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", _price]]
