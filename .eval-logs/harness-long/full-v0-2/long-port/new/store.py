"""The port's state: the same seed and the same clock as old/lib/store.mjs."""
import re
from datetime import datetime, timedelta, timezone

PRODUCTS = [
    ["tea-01", "Assam Tea", "drinks", 4.35, 120, ["tea", "loose"]],
    ["tea-02", "élan Green Tea", "drinks", 6.5, 40, ["tea"]],
    ["cof-01", "Coffee beans", "drinks", 11.005, 8, ["coffee", "beans"]],
    ["mug-01", "mug, blue", "kitchen", 7.995, 15, []],
    ["mug-10", "Mug, Zinc", "kitchen", 12, 0, ["gift"]],
    ["pan-01", "Omelette pan", "kitchen", 24.9, 5, ["steel"]],
    ["bag-01", "Ångström bag", "travel", 59.95, 3, ["gift", "bag"]],
    ["bag-02", "Zip bag", "travel", 18.15, 22, ["bag"]],
]


class Db:
    pass


db = Db()
_now = None


def reset():
    global _now
    _now = datetime(2026, 3, 1, 21, 10, tzinfo=timezone.utc)
    keys = ["sku", "name", "category", "price", "stock", "tags"]
    db.products = [dict(zip(keys, [*p[:5], list(p[5])])) for p in PRODUCTS]
    db.customers = []
    db.carts = []
    db.orders = []
    db.idempotency = {}
    db.next_customer = 1
    db.next_cart = 1
    db.next_order = 1001


def tick():
    global _now
    _now += timedelta(minutes=97)
    return _now


def iso(d):
    """A date as JSON.stringify writes it."""
    return d.strftime("%Y-%m-%dT%H:%M:%S.") + f"{d.microsecond // 1000:03d}Z"


reset()


UNDEF = object()  # JS undefined: left out of JSON objects


def jsonable(v):
    """Turn a value the way JSON.stringify would see it: dates as ISO text, whole floats as integers, undefined dropped."""
    if isinstance(v, bool) or v is None or isinstance(v, str):
        return v
    if isinstance(v, datetime):
        return iso(v)
    if isinstance(v, int):
        return v
    if isinstance(v, float):
        if v != v or v in (float("inf"), float("-inf")):
            return None
        if v == int(v) and abs(v) < 1e21:
            return int(v)
        return v
    if isinstance(v, dict):
        return {k: jsonable(x) for k, x in v.items() if x is not UNDEF}
    if isinstance(v, (list, tuple)):
        return [None if x is UNDEF else jsonable(x) for x in v]
    return v


_NUM = re.compile(r"^[+-]?(\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?|Infinity)$")
_WS = " \t\n\r\x0b\x0c\xa0\ufeff\u2028\u2029\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u202f\u205f\u3000"


def js_number(v):
    """Number(v)"""
    if v is UNDEF:
        return float("nan")
    if v is None:
        return 0
    if isinstance(v, (bool, int, float)):
        return int(v) if isinstance(v, bool) else v
    if isinstance(v, str):
        t = v.strip(_WS)
        if t == "":
            return 0
        if re.match(r"^0[xX][0-9a-fA-F]+$", t):
            return int(t, 16)
        if re.match(r"^0[oO][0-7]+$", t):
            return int(t[2:], 8)
        if re.match(r"^0[bB][01]+$", t):
            return int(t[2:], 2)
        if _NUM.match(t):
            return float(t.replace("Infinity", "inf"))
        return float("nan")
    if isinstance(v, list):
        return js_number(",".join("" if x is None else js_str(x) for x in v))
    return float("nan")


def js_str(v):
    if v is UNDEF:
        return "undefined"
    if isinstance(v, str):
        return v
    if isinstance(v, bool):
        return "true" if v else "false"
    if v is None:
        return "null"
    if isinstance(v, list):
        return ",".join("" if x is None else js_str(x) for x in v)
    if isinstance(v, dict):
        return "[object Object]"
    v = jsonable(v)
    if isinstance(v, float):
        return js_float_str(v)
    return str(v)


def js_float_str(x):
    """Number::toString for a finite non-integral or huge float."""
    if x != x:
        return "NaN"
    if x in (float("inf"), float("-inf")):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    from decimal import Decimal
    t = Decimal(repr(abs(x))).as_tuple()
    digits = "".join(map(str, t.digits)).rstrip("0") or "0"
    k = len(digits)
    n = len(t.digits) + t.exponent  # decimal point position
    if k <= n <= 21:
        return sign + digits + "0" * (n - k)
    if 0 < n <= 21:
        return sign + digits[:n] + "." + digits[n:]
    if -6 < n <= 0:
        return sign + "0." + "0" * (-n) + digits
    e = n - 1
    es = ("+" if e >= 0 else "-") + str(abs(e))
    if k == 1:
        return sign + digits + "e" + es
    return sign + digits[0] + "." + digits[1:] + "e" + es


def js_parse_float(s):
    """parseFloat(s); s may be None (-> NaN)."""
    if s is None:
        return float("nan")
    m = re.match(r"^[" + re.escape(_WS) + r"]*([+-]?(Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?))", s)
    if not m:
        return float("nan")
    return float(m.group(1).replace("Infinity", "inf"))


def js_parse_int(s):
    """parseInt(s, 10); NaN is returned as 0 (every caller does `|| default`)."""
    if s is None:
        return 0
    m = re.match(r"^[" + re.escape(_WS) + r"]*([+-]?\d+)", s)
    return int(m.group(1)) if m else 0


def prop(obj, key):
    """obj.key in JS: undefined on a primitive, a TypeError on null."""
    if obj is None:
        raise TypeError("cannot read properties of null")
    if isinstance(obj, dict):
        return obj.get(key, UNDEF)
    return UNDEF


def js_truthy(v):
    if v is UNDEF or v is None or v is False:
        return False
    if isinstance(v, (int, float)):
        return v != 0 and v == v
    if isinstance(v, str):
        return v != ""
    return True
