"""Unit "pricing"."""
import carts
from money import NAN, OBJ_PROTO_KEYS, UNDEF, cents, fixed, js_str

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}


def upper(v):
    if not isinstance(v, str):
        raise TypeError("toUpperCase")
    return v.upper()


def price(cart, coupon=UNDEF, country=UNDEF):
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    c = COUPONS.get(upper("" if (coupon is None or coupon is UNDEF) else coupon))
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if (goods >= 50 or not cart["lines"]) else 4.95
    key = js_str(country)
    rate_out = UNDEF
    if key in OBJ_PROTO_KEYS:
        rate = NAN
        rate_out = {} if key == "__proto__" else UNDEF
    else:
        rate = VAT.get(key, 0)
        rate_out = rate
    tax = (goods + shipping) * rate
    return {
        "subtotal": cents(subtotal),
        "discount": cents(-discount),
        "shipping": shipping,
        "taxRate": rate_out,
        "tax": cents(tax),
        "total": cents(goods + shipping + tax),
    }


def get_price(req):
    cart = carts.find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and upper(coupon) not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country") if req.get("country") is not None else None)
    return 200, {"price": p, "display": f"{fixed(p['total'])} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", get_price]]
