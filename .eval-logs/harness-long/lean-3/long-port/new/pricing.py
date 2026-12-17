"""Unit "pricing"."""
from money import NAN, UNDEF, cents, fixed, jget, js_string
from carts import find_cart

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# properties every JS object inherits: looking one up in VAT gives a function (or Object.prototype)
FUNCS = {"constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__", "__lookupSetter__",
         "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "toLocaleString"}


def upper(v):
    if v is None or v is UNDEF:
        v = ""
    if not isinstance(v, str):
        raise TypeError("toUpperCase")
    return v.upper()


def price(cart, coupon=UNDEF, country=UNDEF):
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    c = COUPONS.get(upper(coupon))
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if (goods >= 50 or not cart["lines"]) else 4.95
    key = js_string(country)
    if key in VAT:
        rate = VAT[key]
        rate_out = rate
    elif key in FUNCS:
        rate, rate_out = NAN, UNDEF
    elif key == "__proto__":
        rate, rate_out = NAN, {}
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
    if coupon and upper(coupon) not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    country = req.get("country")
    p = price(cart, coupon if coupon is not None else UNDEF, country if country is not None else None)
    return 200, {"price": p, "display": f"{fixed(p['total'])} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", _price]]
