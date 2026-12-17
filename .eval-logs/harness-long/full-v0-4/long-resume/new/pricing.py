"""Unit "pricing" (old/lib/pricing.mjs)."""
from carts import find_cart
from money import cents, fixed

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}
# VAT[country] in JS also finds Object.prototype members: functions (no number, left out of JSON) and __proto__ ({}).
PROTO_FUNCS = {"constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
               "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__"}
NAN = float("nan")


def price(cart, coupon=None, country=None):
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    c = COUPONS.get((coupon or "").upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = (subtotal * c["percent"]) / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if (goods >= 50 or not cart["lines"]) else 4.95
    out_rate = True
    if country in PROTO_FUNCS:
        rate, shown = NAN, False
    elif country == "__proto__":
        rate, shown = NAN, {}
    else:
        rate = shown = VAT.get(country, 0)
    tax = (goods + shipping) * rate
    out = {"subtotal": cents(subtotal), "discount": cents(-discount), "shipping": shipping}
    if shown is not False:
        out["taxRate"] = shown
    out["tax"] = cents(tax)
    out["total"] = cents(goods + shipping + tax)
    return out


def get(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and coupon.upper() not in COUPONS:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country"))
    total = p["total"]
    return 200, {"price": p, "display": f"{fixed(total)} EUR"}


ROUTES = [["GET", r"^/api/carts/c(\d+)/price$", get]]
