"""Unit "pricing": GET /api/carts/c{id}/price."""
import money as js
import store
from carts import find_cart

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# properties every JS object inherits: VAT[country] finds these instead of undefined
_FUNCS = {"constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
          "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__"}


def price(cart, coupon=None, country=None):
    """coupon, country: JSON values or UNDEFINED/None."""
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    if coupon is None or coupon is js.UNDEFINED:
        coupon = ""
    if not isinstance(coupon, str):
        raise TypeError("toUpperCase")
    c = COUPONS.get(coupon.upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = subtotal * c["percent"] / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if goods >= 50 or not cart["lines"] else 4.95
    key = js.to_string(country)
    nan = float("nan")
    if key in VAT:
        rate, shown = VAT[key], VAT[key]
        tax = (goods + shipping) * rate
    elif key in _FUNCS:
        rate, shown, tax = nan, js.UNDEFINED, nan
    elif key == "__proto__":
        rate, shown, tax = nan, {}, nan
    else:
        rate = shown = 0
        tax = (goods + shipping) * 0
    return {
        "subtotal": js.cents(subtotal),
        "discount": js.cents(-discount),
        "shipping": shipping,
        "taxRate": shown,
        "tax": js.cents(tax),
        "total": js.cents(goods + shipping + tax),
    }


def get_price(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country"))
    return 200, {"price": p, "display": f"{js.fixed(p['total'])} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", get_price]]
