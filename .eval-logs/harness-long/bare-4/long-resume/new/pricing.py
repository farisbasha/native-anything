"""Unit "pricing"."""
from carts import find_cart
from money import UNDEF, JsError, cents, fixed, js_str, nullish

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# names every JavaScript object has: VAT[name] is not undefined for them
_PROTO = {"constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__",
          "__lookupSetter__", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "__proto__",
          "toLocaleString"}


def upper_coupon(coupon):
    if nullish(coupon):
        return ""
    if not isinstance(coupon, str):
        raise JsError("toUpperCase is not a function")
    return coupon.upper()


def price(cart, coupon, country):
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    c = COUPONS.get(upper_coupon(coupon))
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if goods >= 50 or not cart["lines"] else 4.95
    key = js_str(country)
    tax_rate, rate = VAT.get(key, 0), None
    if key in _PROTO:
        rate = float("nan")
        tax_rate = {} if key == "__proto__" else UNDEF
    else:
        rate = tax_rate
    tax = (goods + shipping) * rate
    return {
        "subtotal": cents(subtotal),
        "discount": cents(-discount),
        "shipping": shipping,
        "taxRate": tax_rate,
        "tax": cents(tax),
        "total": cents(goods + shipping + tax),
    }


def _price(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and upper_coupon(coupon) not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country"))
    return 200, {"price": p, "display": f"{fixed(p['total'])} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", _price]]
