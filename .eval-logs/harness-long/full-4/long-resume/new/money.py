"""Money and the JavaScript behaviours the original relies on (number formatting, parseInt, Number(), trim, ...)."""
import math
import re
from decimal import ROUND_HALF_UP, Decimal

INF = float("inf")
NAN = float("nan")


class _Undef:
    def __repr__(self):
        return "UNDEF"


UNDEF = _Undef()  # JavaScript undefined: dropped from objects by JSON.stringify

WS = "\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WSCLASS = "\\t\\n\\v\\f\\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"

# names a plain object inherits from Object.prototype
PROTO = {
    "constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__", "__lookupSetter__",
    "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "__proto__", "toLocaleString",
}


def norm(x):
    """A JavaScript number as the port keeps it: an int when it is a whole number that doubles hold exactly."""
    if isinstance(x, float) and x == x and x not in (INF, -INF) and x == int(x) and abs(x) < 2**53:
        return int(x)
    return x


def js_round(x):
    if x != x or x in (INF, -INF):
        return x
    f = math.floor(x)
    return f + 1 if x - f >= 0.5 else f


def cents(x):
    if x != x or x in (INF, -INF):
        return x
    return norm(js_round(x * 100) / 100)


def fixed(x):
    if x != x:
        return "NaN"
    if x in (INF, -INF):
        return "Infinity" if x > 0 else "-Infinity"
    if abs(x) >= 1e21:
        return num_str(x)
    d = Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    s = format(d, "f")
    if x < 0 and not s.startswith("-"):
        s = "-" + s
    return s


def num_str(x):
    if isinstance(x, bool):
        return "true" if x else "false"
    if isinstance(x, int):
        return str(x)
    if x != x:
        return "NaN"
    if x == INF:
        return "Infinity"
    if x == -INF:
        return "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    t = Decimal(repr(abs(x))).as_tuple()
    digits = "".join(map(str, t.digits)).rstrip("0") or "0"
    k = len(digits)
    n = t.exponent + len(t.digits)
    if k <= n <= 21:
        s = digits + "0" * (n - k)
    elif 0 < n <= 21:
        s = digits[:n] + "." + digits[n:]
    elif -6 < n <= 0:
        s = "0." + "0" * (-n) + digits
    else:
        e = n - 1
        es = ("e+" if e >= 0 else "e-") + str(abs(e))
        s = digits + es if k == 1 else digits[0] + "." + digits[1:] + es
    return sign + s


def js_str(v):
    if v is UNDEF:
        return "undefined"
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return num_str(v)
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ",".join("" if e is None or e is UNDEF else js_str(e) for e in v)
    return "[object Object]"


def js_trim(s):
    return s.strip(WS)


def js_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def u16(s):
    return s.encode("utf-16-be", "surrogatepass")


def str_slice(s, a, b=None):
    """String.prototype.slice on UTF-16 code units."""
    units = s.encode("utf-16-le", "surrogatepass")
    n = len(units) // 2
    a, b = _clamp(a, n), _clamp(n if b is None else b, n)
    return units[2 * a:2 * max(a, b)].decode("utf-16-le", "surrogatepass")


def _clamp(x, n):
    if x != x:
        return 0
    if x < 0:
        x = n + x
    return int(min(max(x, 0), n))


def js_slice(lst, a, b):
    n = len(lst)
    a, b = _clamp(a, n), _clamp(b, n)
    return lst[a:b]


def js_number(v):
    if v is UNDEF:
        return NAN
    if v is None:
        return 0
    if isinstance(v, bool):
        return 1 if v else 0
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, str):
        t = js_trim(v)
        if t == "":
            return 0
        if re.match(r"0[xX][0-9a-fA-F]+\Z", t):
            return norm(float(int(t, 16)))
        if re.match(r"0[oO][0-7]+\Z", t):
            return norm(float(int(t[2:], 8)))
        if re.match(r"0[bB][01]+\Z", t):
            return norm(float(int(t[2:], 2)))
        if re.match(r"[+-]?Infinity\Z", t):
            return -INF if t[0] == "-" else INF
        if re.match(r"[+-]?([0-9]+\.?[0-9]*|\.[0-9]+)([eE][+-]?[0-9]+)?\Z", t):
            return norm(float(t))
        return NAN
    if isinstance(v, list):
        return js_number(js_str(v))
    return NAN


def js_parse_float(v):
    s = js_str(v).lstrip(WS)
    m = re.match(r"[+-]?(Infinity|([0-9]+\.?[0-9]*|\.[0-9]+)([eE][+-]?[0-9]+)?)", s)
    if not m:
        return NAN
    t = m.group()
    if t.endswith("Infinity"):
        return -INF if t[0] == "-" else INF
    return norm(float(t))


def js_parse_int(v):
    s = js_str(v).lstrip(WS)
    m = re.match(r"[+-]?[0-9]+", s)
    if not m:
        return NAN
    n = int(m.group())
    return n if abs(n) < 2**53 else float(n)


def truthy(v):
    if v is None or v is UNDEF or v is False:
        return False
    if isinstance(v, (int, float)):
        return v == v and v != 0
    if isinstance(v, str):
        return v != ""
    return True


def prop(obj, name):
    """obj.name in JavaScript: undefined when missing, a TypeError on null."""
    if obj is None or obj is UNDEF:
        raise TypeError(name)
    if isinstance(obj, dict):
        return obj.get(name, UNDEF)
    return UNDEF


def nullish(v, default):
    return default if v is None or v is UNDEF else v


def is_integer(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool) and x == x and x not in (INF, -INF) and x == int(x)
