"""Money, plus the small JavaScript semantics the original relies on (number printing, coercions, JSON output)."""
import json
import math
import re
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "UNDEF"


UNDEF = _Undef()  # JavaScript undefined: omitted from JSON objects

WS = "\t\n\u000b\u000c\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
_WS_CHARS = re.compile("[" + WS + "]")
PROTO_FUNCS = {
    "constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__",
    "__lookupSetter__", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "toLocaleString",
}


def js_trim(s):
    return re.sub("^[" + WS + "]+|[" + WS + "]+$", "", s)


def u16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def u16slice(s, a, b):
    raw = s.encode("utf-16-le", "surrogatepass")
    return raw[2 * a:2 * b].decode("utf-16-le", "surrogatepass")


def u16key(s):
    return s.encode("utf-16-be", "surrogatepass")


def norm(x):
    """A float that is a whole number below 2**53 becomes an int."""
    if isinstance(x, float) and math.isfinite(x) and x == math.floor(x) and abs(x) < 2 ** 53:
        return int(x)
    return x


def cents(x):
    return norm(js_round(x * 100) / 100)


def js_round(x):
    if not math.isfinite(x):
        return x
    r = math.floor(x)
    return float(r + 1 if x - r >= 0.5 else r)


def div(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        if a == 0 or a != a:
            return math.nan
        return math.inf if (a > 0) == (math.copysign(1, b) > 0) else -math.inf


def fixed(x):
    if isinstance(x, float) and not math.isfinite(x):
        return "NaN" if x != x else ("Infinity" if x > 0 else "-Infinity")
    if x == 0:
        return "0.00"
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def numstr(x):
    if isinstance(x, int):
        if abs(x) < 10 ** 21:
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
    digits = "".join(map(str, t.digits)).rstrip("0") or "0"
    n = len("".join(map(str, t.digits))) + t.exponent
    k = len(digits)
    if k <= n <= 21:
        out = digits + "0" * (n - k)
    elif 0 < n <= 21:
        out = digits[:n] + "." + digits[n:]
    elif -6 < n <= 0:
        out = "0." + "0" * (-n) + digits
    else:
        e = n - 1
        es = ("+" if e >= 0 else "-") + str(abs(e))
        out = digits + "e" + es if k == 1 else digits[0] + "." + digits[1:] + "e" + es
    return sign + out


def js_str(v):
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
        return numstr(v)
    if isinstance(v, list):
        return ",".join("" if e is None or e is UNDEF else js_str(e) for e in v)
    return "[object Object]"


_DEC = re.compile(r"^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$")


def _str_to_num(s):
    t = js_trim(s)
    if t == "":
        return 0
    try:
        if re.match(r"^0[xX][0-9a-fA-F]+$", t):
            return norm(float(int(t, 16)))
        if re.match(r"^0[oO][0-7]+$", t):
            return norm(float(int(t[2:], 8)))
        if re.match(r"^0[bB][01]+$", t):
            return norm(float(int(t[2:], 2)))
    except OverflowError:
        return math.inf
    if re.match(r"^[+-]?Infinity$", t):
        return -math.inf if t[0] == "-" else math.inf
    if _DEC.match(t):
        return norm(float(t))
    return math.nan


def js_number(v):
    if v is UNDEF:
        return math.nan
    if v is None:
        return 0
    if isinstance(v, bool):
        return 1 if v else 0
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, str):
        return _str_to_num(v)
    if isinstance(v, list):
        return _str_to_num(js_str(v))
    return math.nan


def truthy(v):
    if v is UNDEF or v is None or v is False:
        return False
    if isinstance(v, (int, float)):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


def parse_int(s):
    """parseInt(s, 10) for a string; NaN when there are no digits."""
    m = re.match("^[" + WS + r"]*([+-]?)([0-9]+)", s)
    if not m:
        return math.nan
    d = m.group(2)
    if len(d) < 16:
        n = int(d)
        return -n if m.group(1) == "-" else n
    f = float(d)
    return norm(-f if m.group(1) == "-" else f)


def parse_float(s):
    m = re.match("^[" + WS + r"]*([+-]?)(Infinity|(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?)", s)
    if not m:
        return math.nan
    f = math.inf if m.group(2) == "Infinity" else float(m.group(2))
    return -f if m.group(1) == "-" else f


def gv(b, k):
    """body.k in JavaScript: throws on null, undefined for things without that property."""
    if b is None or b is UNDEF:
        raise TypeError("cannot read property")
    if isinstance(b, dict):
        return b.get(k, UNDEF)
    return UNDEF


def has(b, k):
    """k in body"""
    if isinstance(b, dict):
        return k in b
    if isinstance(b, list):
        return False
    raise TypeError("cannot use 'in'")


def js_slice(lst, start, end):
    n = len(lst)

    def rel(v):
        if v != v:
            v = 0
        if v < 0:
            v = max(n + v, 0)
        else:
            v = min(v, n)
        return int(v)

    return lst[rel(start):rel(end)]


def v8_sort(arr, cmp):
    """Array.prototype.sort as V8 runs it for fewer than 64 elements (one run, then binary insertion)."""
    a = list(arr)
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
        a[:run] = a[:run][::-1]
    for start in range(run, n):
        left, right = 0, start
        pivot = a[start]
        while left < right:
            mid = left + ((right - left) >> 1)
            if cmp(pivot, a[mid]) < 0:
                right = mid
            else:
                left = mid + 1
        a[left + 1:start + 1] = a[left:start]
        a[left] = pivot
    return a


_SURR = re.compile("[\ud800-\udfff]")


def _qstr(s):
    return _SURR.sub(lambda m: "\\u%04x" % ord(m.group()), json.dumps(s, ensure_ascii=False))


def _iso(d):
    return d.strftime("%Y-%m-%dT%H:%M:%S.") + f"{d.microsecond // 1000:03d}Z"


def dumps(v):
    """JSON.stringify"""
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, str):
        return _qstr(v)
    if isinstance(v, (int, float)):
        if isinstance(v, float) and not math.isfinite(v):
            return "null"
        return numstr(v)
    if isinstance(v, datetime):
        return '"' + _iso(v) + '"'
    if isinstance(v, (list, tuple)):
        return "[" + ",".join("null" if e is UNDEF else dumps(e) for e in v) + "]"
    if isinstance(v, dict):
        return "{" + ",".join(_qstr(k) + ":" + dumps(e) for k, e in v.items() if e is not UNDEF) + "}"
    return "null"


def to_utf8(s):
    return _SURR.sub("\ufffd", s).encode("utf-8")
