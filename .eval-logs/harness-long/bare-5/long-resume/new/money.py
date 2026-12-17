"""Money and the JavaScript semantics the original leans on (number formatting, coercions, JSON)."""
import json
import math
import re
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "UNDEF"


UNDEF = _Undef()  # JavaScript's undefined (omitted from JSON objects)

WS = "\t\n\x0b\x0c\r \xa0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
PROTO_FUNCS = {"constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
               "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__"}


def js_round(x):
    if isinstance(x, float) and (math.isnan(x) or math.isinf(x)):
        return x
    r = math.floor(x)
    return r + 1 if x - r >= 0.5 else r


def cents(x):
    if isinstance(x, float) and (math.isnan(x) or math.isinf(x)):
        return x
    return js_round(x * 100) / 100


def fixed(x):
    if isinstance(x, float):
        if math.isnan(x):
            return "NaN"
        if math.isinf(x):
            return "Infinity" if x > 0 else "-Infinity"
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)) if x != 0 else "0.00"


def numstr(x):
    if isinstance(x, int):
        return str(x)
    if math.isnan(x):
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    t = Decimal(repr(abs(x))).normalize().as_tuple()
    d = "".join(map(str, t.digits))
    k = len(d)
    n = t.exponent + k
    if k <= n <= 21:
        s = d + "0" * (n - k)
    elif 0 < n <= 21:
        s = d[:n] + "." + d[n:]
    elif -6 < n <= 0:
        s = "0." + "0" * (-n) + d
    else:
        e = n - 1
        es = ("+" if e >= 0 else "-") + str(abs(e))
        s = d + "e" + es if k == 1 else d[0] + "." + d[1:] + "e" + es
    return sign + s


def js_tostring(v):
    if v is UNDEF:
        return "undefined"
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, (int, float)):
        return numstr(v)
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ",".join("" if x is None or x is UNDEF else js_tostring(x) for x in v)
    return "[object Object]"


_NUM = re.compile(r"[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?")


def js_number(v):
    if v is UNDEF:
        return math.nan
    if v is None or v is False:
        return 0
    if v is True:
        return 1
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, (list, dict)):
        v = js_tostring(v)
    s = v.strip(WS)
    if s == "":
        return 0
    if re.fullmatch(r"[+-]?Infinity", s):
        return -math.inf if s[0] == "-" else math.inf
    m = re.fullmatch(r"0([xXoObB])([0-9a-fA-F]+)", s)
    if m:
        try:
            return int(m.group(2), {"x": 16, "o": 8, "b": 2}[m.group(1).lower()])
        except ValueError:
            return math.nan
    if _NUM.fullmatch(s):
        f = float(s)
        return int(f) if f == int(f) and abs(f) < 2**53 else f if not math.isinf(f) else f
    return math.nan


def truthy(v):
    if v is None or v is UNDEF or v is False or v == "":
        return False
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return not (v == 0 or v != v)
    return True


def js_parse_int(s):
    m = re.match("[" + WS + "]*([+-]?[0-9]+)", s)
    if not m:
        return None  # None is NaN
    n = int(m.group(1))
    return n if abs(n) < 2**53 else float(n)


def js_parse_float(s):
    if s is None:
        return math.nan
    m = re.match("[" + WS + r"]*([+-]?(?:Infinity|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?))", s)
    return float(m.group(1)) if m else math.nan


def js_slice(lst, start, end):
    n = len(lst)
    s = max(n + start, 0) if start < 0 else min(start, n)
    e = max(n + end, 0) if end < 0 else min(end, n)
    return lst[s:e] if s < e else []


def u16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def u16slice(s, a, b):
    u = s.encode("utf-16-le", "surrogatepass")
    return u[2 * a:2 * b].decode("utf-16-le", "surrogatepass")


def bget(body, key):
    """body.key: throws on null, undefined for anything that lacks it."""
    if body is None:
        raise TypeError("null body")
    if isinstance(body, dict):
        return body.get(key, UNDEF)
    return UNDEF


_LONE = re.compile("[\ud800-\udfff]")


def _str(s):
    return _LONE.sub(lambda m: "\\u%04x" % ord(m.group()), json.dumps(s, ensure_ascii=False))


def dumps(v):
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, (int, float)):
        if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
            return "null"
        return numstr(v)
    if isinstance(v, str):
        return _str(v)
    if isinstance(v, (list, tuple)):
        return "[" + ",".join("null" if x is UNDEF else dumps(x) for x in v) + "]"
    return "{" + ",".join(_str(k) + ":" + dumps(x) for k, x in v.items() if x is not UNDEF) + "}"
