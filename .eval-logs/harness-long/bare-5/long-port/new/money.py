"""Money and the JavaScript semantics the original relies on (coercions, rounding, number printing)."""
import math
import re
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal

import store


class _Undef:
    def __repr__(self):
        return "undefined"


UNDEF = _Undef()
NAN = float("nan")
WS = "\t\n\x0b\x0c\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
_WSCHARS = "\t\n\x0b\x0c\r \u00a0\u1680" + "".join(chr(c) for c in range(0x2000, 0x200B)) + "\u2028\u2029\u202f\u205f\u3000\ufeff"
PROTO_NAMES = {
    "constructor", "toString", "toLocaleString", "valueOf", "hasOwnProperty", "isPrototypeOf",
    "propertyIsEnumerable", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__",
    "__proto__",
}


def js_trim(s):
    return s.strip(_WSCHARS)


def jslen(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def jsslice(s, a, b):
    u = s.encode("utf-16-le", "surrogatepass")
    return u[2 * a:2 * b].decode("utf-16-le", "surrogatepass")


def prop(o, k):
    if o is None or o is UNDEF:
        raise TypeError("cannot read property")
    if isinstance(o, dict):
        return o.get(k, UNDEF)
    return UNDEF


def has(o, k):
    if isinstance(o, dict):
        return k in o
    if isinstance(o, list):
        return False
    raise TypeError("cannot use in")


def nullish(v):
    return v is None or v is UNDEF


def truthy(v):
    if v is None or v is UNDEF or v is False:
        return False
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


def num_str(x):
    if isinstance(x, int):
        return str(x)
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if x == math.floor(x) and abs(x) < 1e21:
        return str(int(x))
    r = repr(x)
    if "e" in r and 1e-7 <= abs(x) < 1e21:
        return format(Decimal(r), "f")
    return r.replace("e-0", "e-").replace("e+0", "e+")


def to_str(v):
    if v is UNDEF:
        return "undefined"
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, str):
        return v
    if isinstance(v, (int, float)):
        return num_str(v)
    if isinstance(v, list):
        return ",".join("" if nullish(x) else to_str(x) for x in v)
    return "[object Object]"


_DEC = re.compile(r"[+-]?(Infinity|\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?)\Z", re.ASCII)


def to_number(v):
    if v is None:
        return 0
    if v is UNDEF:
        return NAN
    if isinstance(v, bool):
        return 1 if v else 0
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, dict):
        return NAN
    if isinstance(v, list):
        v = to_str(v)
    s = js_trim(v)
    if s == "":
        return 0
    m = re.match(r"0([xXoObB])([0-9a-zA-Z]+)\Z", s)
    if m:
        base = {"x": 16, "o": 8, "b": 2}[m.group(1).lower()]
        try:
            return int(m.group(2), base)
        except ValueError:
            return NAN
    if _DEC.match(s):
        return float(s.replace("Infinity", "inf"))
    return NAN


def is_int(x):
    return isinstance(x, int) or (x == x and x not in (math.inf, -math.inf) and x == math.floor(x))


def parse_int(v):
    s = to_str(v).lstrip(_WSCHARS)
    m = re.match(r"([+-]?)(\d+)", s, re.ASCII)
    if not m:
        return NAN
    n = int(m.group(2))
    return -n if m.group(1) == "-" else n


def parse_float(v):
    s = to_str(v).lstrip(_WSCHARS)
    m = re.match(r"[+-]?(Infinity|\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?)", s, re.ASCII)
    if not m:
        return NAN
    return float(m.group(0).replace("Infinity", "inf"))


def js_round(x):
    if x != x or x in (math.inf, -math.inf):
        return x
    r = math.floor(x)
    return r + 1 if x - r >= 0.5 else r


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if abs(x) >= 1e21:
        return num_str(x)
    s = str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    return s[1:] if s == "-0.00" and False else s


def js_sort(a, cmp):
    """V8's TimSort for short arrays (binary insertion), so inconsistent comparators give the same order."""
    n = len(a)
    if n < 2:
        return a
    run = 2
    desc = cmp(a[1], a[0]) < 0
    prev = a[1]
    for i in range(2, n):
        o = cmp(a[i], prev)
        if desc:
            if o >= 0:
                break
        elif o < 0:
            break
        prev = a[i]
        run += 1
    if desc:
        a[0:run] = a[0:run][::-1]
    for start in range(run, n):
        left, right, pivot = 0, start, a[start]
        while left < right:
            mid = left + ((right - left) >> 1)
            if cmp(pivot, a[mid]) < 0:
                right = mid
            else:
                left = mid + 1
        a[left + 1:start + 1] = a[left:start]
        a[left] = pivot
    return a


def clean(x):
    """Shape a value the way JSON.stringify would write it."""
    if isinstance(x, dict):
        return {k: clean(v) for k, v in x.items() if v is not UNDEF}
    if isinstance(x, list):
        return [None if v is UNDEF else clean(v) for v in x]
    if isinstance(x, datetime):
        return store.iso(x)
    if isinstance(x, bool) or x is None or isinstance(x, (str, int)):
        return x
    if isinstance(x, float):
        if x != x or x in (math.inf, -math.inf):
            return None
        if x == math.floor(x) and abs(x) < 1e21:
            return int(x)
    return x
