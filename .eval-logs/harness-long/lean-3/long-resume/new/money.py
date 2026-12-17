"""Money and the JavaScript behaviours the original relies on (Number(), String(), JSON.stringify, toFixed...)."""
import math
import re
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal

import store


class _Undef:
    def __repr__(self):
        return "undefined"


UNDEF = _Undef()

WS = "\t\n\x0b\x0c\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
_WS_RE = re.compile("[" + WS + "]+")
_STRIP_RE = re.compile("^[" + WS + "]+|[" + WS + "]+$")
PROTO_NAMES = {
    "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
    "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__", "__proto__",
}


def js_trim(s):
    return _STRIP_RE.sub("", s)


def getp(o, k):
    """o.k in JavaScript: null throws, non-objects give undefined."""
    if o is None:
        raise TypeError("cannot read properties of null")
    if isinstance(o, dict):
        return o.get(k, UNDEF)
    return UNDEF


def nullish(v):
    return v is None or v is UNDEF


def js_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def js_slice_str(s, a, b):
    u = s.encode("utf-16-le", "surrogatepass")
    return u[2 * a:2 * b].decode("utf-16-le", "surrogatepass")


def js_slice(lst, start, end):
    n = len(lst)
    s = max(n + start, 0) if start < 0 else min(start, n)
    e = max(n + end, 0) if end < 0 else min(end, n)
    return lst[s:e]


def numstr(x):
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    t = Decimal(repr(float(abs(x)))).as_tuple()
    d = "".join(map(str, t.digits)).rstrip("0") or "0"
    n = t.exponent + len(t.digits)
    k = len(d)
    if k <= n <= 21:
        r = d + "0" * (n - k)
    elif 0 < n <= 21:
        r = d[:n] + "." + d[n:]
    elif -6 < n <= 0:
        r = "0." + "0" * (-n) + d
    else:
        e = n - 1
        es = ("+" if e >= 0 else "-") + str(abs(e))
        r = d + "e" + es if k == 1 else d[0] + "." + d[1:] + "e" + es
    return sign + r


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
        return numstr(float(v)) if abs(v) >= 2**53 else str(v)
    if isinstance(v, float):
        return numstr(v)
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ",".join("" if nullish(x) else js_str(x) for x in v)
    if isinstance(v, datetime):
        return store.iso(v)
    return "[object Object]"


_DEC = re.compile(r"^[+-]?(?:\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)$")


def str_to_number(s):
    s = js_trim(s)
    if s == "":
        return 0
    if _DEC.match(s):
        return float(s)
    if re.match(r"^[+-]?Infinity$", s):
        return -math.inf if s[0] == "-" else math.inf
    for pat, base in ((r"^0[xX][0-9a-fA-F]+$", 16), (r"^0[oO][0-7]+$", 8), (r"^0[bB][01]+$", 2)):
        if re.match(pat, s):
            return float(int(s[2:], base))
    return math.nan


def to_number(v):
    if v is UNDEF:
        return math.nan
    if v is None:
        return 0
    if isinstance(v, bool):
        return 1 if v else 0
    if isinstance(v, int):
        return float(v) if abs(v) > 2**53 else v
    if isinstance(v, float):
        return v
    if isinstance(v, str):
        return str_to_number(v)
    return str_to_number(js_str(v))


def is_integer(x):
    return not isinstance(x, bool) and (isinstance(x, int) or (math.isfinite(x) and x == math.floor(x)))


def whole(x):
    """An integral number as an int when that is exact."""
    if isinstance(x, float) and abs(x) <= 2**53:
        return int(x)
    return x


def truthy(v):
    if v is UNDEF or v is None or v is False:
        return False
    if isinstance(v, (int, float)):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


def parse_int(v):
    """parseInt(String(v), 10); None for NaN."""
    m = re.match(r"^[" + WS + r"]*([+-]?\d+)", js_str(v), re.ASCII)
    return int(m.group(1)) if m else None


def parse_float(v):
    m = re.match(r"^[" + WS + r"]*([+-]?(?:Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?))", js_str(v), re.ASCII)
    if not m:
        return math.nan
    t = m.group(1)
    return float(t.replace("Infinity", "inf"))


def js_round(x):
    if not math.isfinite(x):
        return x
    r = math.floor(x)
    return r + 1 if x - r >= 0.5 else r


def cents(x):
    if not math.isfinite(x):
        return x
    return js_round(x * 100) / 100


def fixed(x):
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    q = Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    s = format(q, "f")
    if s.startswith("-") and float(q) == 0:
        s = s[1:] if x == 0 else s
    return s


def jsonable(v):
    """What JSON.stringify would see: dates as ISO text, undefined keys dropped, NaN as null."""
    if isinstance(v, dict):
        return {k: jsonable(x) for k, x in v.items() if x is not UNDEF}
    if isinstance(v, list):
        return [None if x is UNDEF else jsonable(x) for x in v]
    if isinstance(v, datetime):
        return store.iso(v)
    if isinstance(v, bool):
        return v
    if isinstance(v, float):
        if not math.isfinite(v):
            return None
        if v == math.floor(v) and abs(v) < 1e21:
            return int(v)
    return v
