"""Unit "pricing": mirrors old/lib/pricing.mjs."""
import math

from money import NAN, UNDEF, cents, fixed, js_str

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}

# VAT[country] reaches Object.prototype in the original: functions give NaN tax and vanish from the JSON, __proto__ gives {}.
_PROTO_FUNCS = {
    "constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__",
    "__lookupSetter__", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "toLocaleString",
}
_OMIT = object()


def safe_fixed(x):
    if isinstance(x, float) and math.isnan(x):
        return "NaN"
    return fixed(x)


def coupon_key(coupon):
    if coupon is None or coupon is UNDEF:
        coupon = ""
    if not isinstance(coupon, str):
        raise TypeError("toUpperCase is not a function")
    return coupon.upper()


def price(cart, coupon=None, country=UNDEF):
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    c = COUPONS.get(coupon_key(coupon))
    discount = 0
    if c and subtotal >= c.get("min", 0):
        if c.get("percent"):
            discount = (subtotal * c["percent"]) / 100
        else:
            discount = min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if goods >= 50 or not cart["lines"] else 4.95
    key = js_str(country)
    shown = None
    if key in _PROTO_FUNCS:
        rate, shown = NAN, _OMIT
    elif key == "__proto__":
        rate, shown = NAN, {}
    else:
        rate = VAT.get(key, 0)
    tax = (goods + shipping) * rate
    out = {"subtotal": cents(subtotal), "discount": cents(-discount), "shipping": shipping}
    if shown is None:
        out["taxRate"] = rate
    elif shown is not _OMIT:
        out["taxRate"] = shown
    out["tax"] = cents(tax)
    out["total"] = cents(goods + shipping + tax)
    return out


def _price(req):
    cart = _find(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country"))
    return 200, {"price": p, "display": safe_fixed(p["total"]) + " EUR"}


def _find(i):
    from carts import find_cart
    return find_cart(i)


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", _price]]
