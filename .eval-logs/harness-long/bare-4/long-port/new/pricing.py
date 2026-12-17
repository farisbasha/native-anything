from carts import find_cart
from js import UNDEF, cents, fixed, jsstr, nullish, prop, route

VAT = {"DE": 0.19, "FR": 0.2, "CH": 0.081, "IN": 0.18}
# names every JS object has: VAT[name] is then a function (or the prototype), not undefined
FUNCS = {"constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toString", "toLocaleString",
         "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__"}
COUPONS = {"TEN": {"percent": 10}, "FIVER": {"off": 5}, "HALF": {"percent": 50, "min": 60}}


def price(cart, coupon=UNDEF, country=UNDEF):
    subtotal = 0
    for l in cart["lines"]:
        subtotal = subtotal + l["price"] * l["qty"]
    key = "" if nullish(coupon) else coupon
    if not isinstance(key, str):
        raise TypeError("toUpperCase")
    c = COUPONS.get(key.upper())
    discount = 0
    if c and subtotal >= c.get("min", 0):
        discount = subtotal * c["percent"] / 100 if c.get("percent") else min(c["off"], subtotal)
    goods = subtotal - discount
    shipping = 0 if goods >= 50 or not cart["lines"] else 4.95
    k = jsstr(country)
    rate, shown = 0, True
    if k in VAT:
        rate = VAT[k]
    elif k in FUNCS:
        rate, shown = float("nan"), False
    elif k == "__proto__":
        rate, shown = float("nan"), {}
    tax = (goods + shipping) * rate
    p = {"subtotal": cents(subtotal), "discount": cents(-discount), "shipping": shipping}
    if shown is True:
        p["taxRate"] = rate
    elif shown == {}:
        p["taxRate"] = {}
    p["tax"] = cents(tax)
    p["total"] = cents(goods + shipping + tax)
    return p


def do_price(req):
    cart = find_cart(req.params[0])
    if not cart:
        return 404, {"error": "no such cart"}
    coupon = req.get("coupon")
    if coupon and COUPONS.get(coupon.upper()) is None:
        return 422, {"errors": {"coupon": ["is not valid"]}}
    p = price(cart, coupon, req.get("country"))
    return 200, {"price": p, "display": f"{fixed(p['total'])} EUR"}


ROUTES = [route("GET", r"^/api/carts/c(\d+)/price$", do_price)]
