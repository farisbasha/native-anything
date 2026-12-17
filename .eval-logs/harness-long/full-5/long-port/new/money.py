"""Money and the JavaScript semantics the original relies on (Number(), parseInt, String(), toFixed ...)."""
import math
import re
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "UNDEF"

    def __bool__(self):
        return False


UNDEF = _Undef()  # JS undefined: omitted from JSON objects
NAN = float("nan")
JS_WS = " \t\n\v\f\r\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WS_CLASS = "[" + JS_WS.replace("\n", "\\n").replace("\t", "\\t").replace("\r", "\\r").replace("\v", "\\v").replace("\f", "\\f") + "]"
OBJ_PROTO_KEYS = {
    "constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__",
    "__lookupSetter__", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "__proto__",
    "toLocaleString",
}


def js_round(x):
    if isinstance(x, float) and (math.isnan(x) or math.isinf(x)):
        return x
    f = math.floor(x)
    return f + 1 if x - f >= 0.5 else f


def cents(x):
    r = js_round(x * 100)
    if isinstance(r, float) and (math.isnan(r) or math.isinf(r)):
        return r
    return r / 100


def fixed(x):
    if isinstance(x, float):
        if math.isnan(x):
            return "NaN"
        if math.isinf(x):
            return "Infinity" if x > 0 else "-Infinity"
    return str(Decimal(x).quantize(Decimal("0.01"), ROUND_HALF_UP))


def js_trim(s):
    return s.strip(JS_WS)


def bget(body, key):
    """body.key in JS: a null body throws, a non-object has no such property."""
    if body is None:
        raise TypeError("null body")
    if isinstance(body, dict):
        return body.get(key, UNDEF)
    return UNDEF


def js_fmt_float(x):
    if math.isnan(x):
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if x == int(x) and abs(x) < 1e21:
        return str(int(x))
    return repr(x)


def js_str(v):
    if v is UNDEF:
        return "undefined"
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, int):
        return str(v)
    if isinstance(v, float):
        return js_fmt_float(v)
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ",".join("" if (x is None or x is UNDEF) else js_str(x) for x in v)
    return "[object Object]"


def truthy(v):
    if v is UNDEF or v is None or v is False or v == "" :
        return False
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return not (v == 0 or (isinstance(v, float) and math.isnan(v)))
    return True


_DEC = re.compile(r"^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$")


def js_number(v):
    if v is UNDEF:
        return NAN
    if v is None:
        return 0
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, list):
        v = js_str(v)
    if isinstance(v, str):
        s = js_trim(v)
        if s == "":
            return 0
        if re.match(r"^0[xX][0-9a-fA-F]+$", s):
            return int(s, 16)
        if re.match(r"^0[oO][0-7]+$", s):
            return int(s[2:], 8)
        if re.match(r"^0[bB][01]+$", s):
            return int(s[2:], 2)
        if s in ("Infinity", "+Infinity"):
            return math.inf
        if s == "-Infinity":
            return -math.inf
        if _DEC.match(s):
            return float(s)
        return NAN
    return NAN


def is_integer(n):
    if isinstance(n, int):
        return True
    return not (math.isnan(n) or math.isinf(n)) and n == int(n)


def parse_int(v):
    """parseInt(String(v), 10): int or NaN."""
    m = re.match(WS_CLASS + r"*([+-]?\d+)", js_str(v) if not isinstance(v, str) else v)
    return int(m.group(1)) if m else NAN


def parse_float(v):
    if v is None:
        return NAN
    m = re.match(WS_CLASS + r"*([+-]?(?:Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?))", v)
    if not m:
        return NAN
    t = m.group(1)
    return float(t.replace("Infinity", "inf"))


def js_slice(lst, start, end):
    n = len(lst)

    def rel(x):
        if isinstance(x, float):
            if math.isnan(x):
                return 0
            if math.isinf(x):
                return n if x > 0 else 0
        return max(n + x, 0) if x < 0 else min(x, n)

    return lst[rel(start):rel(end)]
