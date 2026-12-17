"""Unit "pricing" (old/lib/pricing.mjs)."""
import carts
from money import JS_UNDEF, cents, fixed, js_tostring

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# names an object literal inherits from Object.prototype: VAT[name] is not undefined
_PROTO_FUNCS = {
    "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
    "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__",
}


def price(cart, coupon=JS_UNDEF, country=JS_UNDEF):
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    if coupon is JS_UNDEF or coupon is None:
        coupon = ""
    if not isinstance(coupon, str):
        raise TypeError("toUpperCase is not a function")
    c = COUPONS.get(coupon.upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if (goods >= 50 or not cart["lines"]) else 4.95
    key = country if isinstance(country, str) else js_tostring(country)
    nan = float("nan")
    if key in VAT:
        rate = VAT[key]
        tax = (goods + shipping) * rate
    elif key in _PROTO_FUNCS:
        rate, tax = JS_UNDEF, nan
    elif key == "__proto__":
        rate, tax = {}, nan
    else:
        rate = 0
        tax = (goods + shipping) * rate
    return {
        "subtotal": cents(subtotal),
        "discount": cents(-discount),
        "shipping": shipping,
        "taxRate": rate,
        "tax": cents(tax),
        "total": cents(goods + shipping + tax),
    }


def get_price(req):
    cart = carts.find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country"))
    return 200, {"price": p, "display": f"{fixed(p['total'])} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", get_price]]
