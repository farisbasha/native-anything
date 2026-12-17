"""Money and the JavaScript semantics the original relies on (numbers, strings, truthiness, sort)."""
import math
import re
from decimal import ROUND_HALF_UP, Decimal

UNDEF = object()  # JS undefined (a missing property)
WS = "\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WS_CLASS = "[" + WS + "]"
PROTO_NAMES = {"constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__",
               "__lookupSetter__", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "__proto__",
               "toLocaleString"}


def prop(obj, name):
    """obj.name in JS: raises for null, UNDEF for anything without the property."""
    if obj is None or obj is UNDEF:
        raise TypeError("cannot read property of null")
    if isinstance(obj, dict):
        return obj.get(name, UNDEF)
    return UNDEF


def nullish(v):
    return v is None or v is UNDEF


def js_trim(s):
    return s.strip(WS)


def u16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def u16slice(s, a, b):
    raw = s.encode("utf-16-le", "surrogatepass")
    return raw[a * 2:b * 2].decode("utf-16-le", "surrogatepass")


def num_to_str(x):
    if isinstance(x, bool):
        return "true" if x else "false"
    if isinstance(x, int):
        return str(x)
    if x != x:
        return "NaN"
    if x == math.inf:
        return "Infinity"
    if x == -math.inf:
        return "-Infinity"
    if x == 0:
        return "0"
    if x < 0:
        return "-" + num_to_str(-x)
    r = repr(float(x))
    mant, _, exp = r.partition("e")
    e = int(exp) if exp else 0
    ip, _, fp = mant.partition(".")
    if fp == "0":
        fp = ""
    digits = ip + fp
    n = len(ip) + e
    stripped = digits.lstrip("0")
    n -= len(digits) - len(stripped)
    digits = stripped.rstrip("0") or "0"
    k = len(digits)
    if k <= n <= 21:
        return digits + "0" * (n - k)
    if 0 < n <= 21:
        return digits[:n] + "." + digits[n:]
    if -6 < n <= 0:
        return "0." + "0" * (-n) + digits
    en = n - 1
    sign = "+" if en >= 0 else "-"
    if k == 1:
        return f"{digits}e{sign}{abs(en)}"
    return f"{digits[0]}.{digits[1:]}e{sign}{abs(en)}"


def js_str(v):
    """String(v) / a template literal."""
    if v is UNDEF:
        return "undefined"
    if v is None:
        return "null"
    if isinstance(v, str):
        return v
    if isinstance(v, (bool, int, float)):
        return num_to_str(v)
    if isinstance(v, list):
        return ",".join("" if nullish(x) else js_str(x) for x in v)
    return "[object Object]"


_DEC = re.compile(r"[+-]?(\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?)\Z", re.ASCII)


def to_number(v):
    """Number(v)."""
    if v is UNDEF or isinstance(v, dict):
        return math.nan
    if v is None:
        return 0
    if isinstance(v, bool):
        return 1 if v else 0
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, list):
        v = js_str(v)
    s = js_trim(v)
    if s == "":
        return 0
    if re.match(r"0[xX][0-9a-fA-F]+\Z", s):
        return float(int(s[2:], 16))
    if re.match(r"0[oO][0-7]+\Z", s):
        return float(int(s[2:], 8))
    if re.match(r"0[bB][01]+\Z", s):
        return float(int(s[2:], 2))
    if s in ("Infinity", "+Infinity"):
        return math.inf
    if s == "-Infinity":
        return -math.inf
    if _DEC.match(s):
        return float(s)
    return math.nan


def is_integer(x):
    if isinstance(x, int):
        return True
    return math.isfinite(x) and x == math.floor(x)


def truthy(v):
    if v is None or v is UNDEF or v is False:
        return False
    if isinstance(v, str):
        return v != ""
    if isinstance(v, (int, float)):
        return not (v == 0 or v != v)
    return True


def parse_int(v):
    """parseInt(String(v), 10); nan when there is no number."""
    s = js_str(v).lstrip(WS)
    m = re.match(r"[+-]?\d+", s, re.ASCII)
    if not m:
        return math.nan
    n = int(m.group(0))
    return n if abs(n) < 2 ** 53 else float(n)


def parse_float(v):
    s = js_str(v).lstrip(WS)
    m = re.match(r"[+-]?(Infinity|\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?)", s, re.ASCII)
    if not m:
        return math.nan
    t = m.group(0)
    if t.endswith("Infinity"):
        return -math.inf if t[0] == "-" else math.inf
    return float(t)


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
    if x == 0:
        return "0.00"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if abs(x) >= 1e21:
        return num_to_str(x)
    d = Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return format(d, "f")


def js_slice(lst, start, end):
    n = len(lst)

    def rel(v):
        if isinstance(v, float) and v != v:
            v = 0
        if v == math.inf:
            return n
        if v == -math.inf:
            return 0
        v = int(v)
        return max(n + v, 0) if v < 0 else min(v, n)
    a, b = rel(start), rel(end)
    return lst[a:b]


def v8_sort(items, cmp):
    """Array.prototype.sort as V8 does it for fewer than 64 elements (run detection + binary insertion)."""
    a = list(items)
    n = len(a)
    if n < 2:
        return a
    run = 2
    desc = cmp(a[1], a[0]) < 0
    for i in range(2, n):
        order = cmp(a[i], a[i - 1])
        if desc:
            if order >= 0:
                break
        elif order < 0:
            break
        run += 1
    if desc:
        a[:run] = a[:run][::-1]
    for start in range(run, n):
        pivot = a[start]
        left, right = 0, start
        while left < right:
            mid = left + ((right - left) >> 1)
            if cmp(pivot, a[mid]) < 0:
                right = mid
            else:
                left = mid + 1
        a[left + 1:start + 1] = a[left:start]
        a[left] = pivot
    return a
