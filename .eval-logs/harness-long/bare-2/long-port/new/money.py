"""Money, and the JavaScript semantics the original relies on (number formatting, coercions, truthiness)."""
import math
import re
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal

import store


class _Undef:
    def __repr__(self):
        return "UNDEF"

    def __bool__(self):
        return False


UNDEF = _Undef()
NAN = float("nan")
WS = "\t\n\u000b\u000c\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
_WS_RE = re.compile("[" + WS + "]+")
OBJ_PROTO_KEYS = {
    "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
    "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__",
}


def js_trim(s):
    return re.sub("^[" + WS + "]+|[" + WS + "]+$", "", s)


def js_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def prop(obj, key):
    """obj.key in JavaScript: TypeError on null, undefined on most non-objects."""
    if isinstance(obj, dict):
        return obj.get(key, UNDEF)
    if obj is None or obj is UNDEF:
        raise TypeError("null")
    return UNDEF


def has_key(obj, key):
    """'key' in obj."""
    if isinstance(obj, dict):
        return key in obj
    if isinstance(obj, list):
        return False
    raise TypeError("in")


def truthy(v):
    if v is None or v is UNDEF or v is False or v == "" or (isinstance(v, (int, float)) and (v == 0 or v != v)):
        return False
    return True


def num_str(x):
    if isinstance(x, int):
        if abs(x) < 10**21:
            return str(x)
        x = float(x)
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    t = Decimal(repr(abs(x))).as_tuple()
    digits = "".join(map(str, t.digits))
    exp = t.exponent
    while len(digits) > 1 and digits.endswith("0"):
        digits = digits[:-1]
        exp += 1
    k = len(digits)
    n = exp + k
    if k <= n <= 21:
        r = digits + "0" * (n - k)
    elif 0 < n <= 21:
        r = digits[:n] + "." + digits[n:]
    elif -6 < n <= 0:
        r = "0." + "0" * (-n) + digits
    else:
        e = n - 1
        es = ("+" if e >= 0 else "-") + str(abs(e))
        r = digits[0] + ("." + digits[1:] if k > 1 else "") + "e" + es
    return sign + r


def js_str(v):
    if isinstance(v, str):
        return v
    if v is None:
        return "null"
    if v is UNDEF:
        return "undefined"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, (int, float)):
        return num_str(v)
    if isinstance(v, list):
        return ",".join("" if e is None or e is UNDEF else js_str(e) for e in v)
    return "[object Object]"


_DEC = re.compile(r"^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$")


def js_number(v):
    if v is None or v is False:
        return 0
    if v is True:
        return 1
    if v is UNDEF:
        return NAN
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, list):
        v = js_str(v)
    if isinstance(v, dict):
        return NAN
    s = js_trim(v)
    if s == "":
        return 0
    if re.match(r"^[+-]?Infinity$", s):
        return -math.inf if s[0] == "-" else math.inf
    for pat, base in ((r"^0[xX][0-9a-fA-F]+$", 16), (r"^0[oO][0-7]+$", 8), (r"^0[bB][01]+$", 2)):
        if re.match(pat, s):
            return int(s[2:], base)
    if _DEC.match(s):
        return float(s)
    return NAN


def js_parse_float(v):
    """parseFloat; None for NaN."""
    if v is None:
        return None
    s = js_trim(js_str(v))
    m = re.match(r"^[+-]?(Infinity|\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?)", s)
    if not m:
        return None
    t = m.group(0)
    if "Infinity" in t:
        return -math.inf if t[0] == "-" else math.inf
    return float(t)


def js_parse_int(v):
    """parseInt(v, 10); None for NaN."""
    if v is None:
        return None
    s = js_trim(js_str(v))
    m = re.match(r"^[+-]?\d+", s)
    if not m:
        return None
    n = int(m.group(0))
    if abs(n) > 2**53:
        n = int(float(n))
    return n


def js_slice(lst, a, b):
    n = len(lst)

    def norm(x):
        x = math.trunc(x)
        return max(n + x, 0) if x < 0 else min(x, n)

    return lst[norm(a):norm(b)]


def cents(x):
    x = x * 100
    if x != x or x in (math.inf, -math.inf):
        return x
    r = math.floor(x)
    if x - r >= 0.5:
        r += 1
    return r / 100


def js_round(x):
    if x != x or x in (math.inf, -math.inf):
        return x
    r = math.floor(x)
    return r + 1 if x - r >= 0.5 else r


def fixed(x):
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        x = 0.0
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def clean(v):
    """Make a value what JSON.stringify would write."""
    if isinstance(v, dict):
        return {k: clean(x) for k, x in v.items() if x is not UNDEF}
    if isinstance(v, list):
        return [None if x is UNDEF else clean(x) for x in v]
    if isinstance(v, datetime):
        return store.iso(v)
    if isinstance(v, bool) or v is None or isinstance(v, str):
        return v
    if isinstance(v, float):
        if v != v or v in (math.inf, -math.inf):
            return None
        if v == math.floor(v) and abs(v) < 1e21:
            return int(v)
    return v


def res(status, body=UNDEF, ctype=None):
    if body is UNDEF:
        return (status,)
    if ctype:
        return status, body, ctype
    return status, clean(body)
