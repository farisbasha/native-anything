"""Money and the JavaScript semantics the original relies on (Number(), parseInt, String(), JSON.stringify, sort)."""
import json
import math
import re
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "undefined"

    def __bool__(self):
        return False


UNDEF = _Undef()
NAN = float("nan")
INF = float("inf")
WS = "\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WSC = "[" + WS + "]"
OBJECT_PROTO_NAMES = {
    "constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__", "__lookupSetter__",
    "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "__proto__", "toLocaleString",
}


def trim(s):
    return s.strip(WS)


def u16(s):
    return s.encode("utf-16-be", "surrogatepass")


def u16len(s):
    return len(u16(s)) // 2


def u16slice(s, a, b):
    return u16(s)[2 * a:2 * b].decode("utf-16-be", "surrogatepass")


def get(obj, key):
    """obj.key"""
    if obj is None or obj is UNDEF:
        raise TypeError("cannot read property")
    if isinstance(obj, dict):
        return obj.get(key, UNDEF)
    return UNDEF


def js_in(key, obj):
    if isinstance(obj, dict):
        return key in obj
    if isinstance(obj, list):
        return False
    raise TypeError("in on non-object")


def truthy(v):
    if v is UNDEF or v is None or v is False:
        return False
    if isinstance(v, (int, float)):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


def num_str(x):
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
    n = len(t.digits) + t.exponent
    s = "".join(map(str, t.digits)).rstrip("0")
    k = len(s)
    if k <= n <= 21:
        out = s + "0" * (n - k)
    elif 0 < n <= 21:
        out = s[:n] + "." + s[n:]
    elif -6 < n <= 0:
        out = "0." + "0" * (-n) + s
    else:
        e = n - 1
        es = ("+" if e >= 0 else "-") + str(abs(e))
        out = (s if k == 1 else s[0] + "." + s[1:]) + "e" + es
    return sign + out


def to_str(v):
    """String(v)"""
    if v is UNDEF:
        return "undefined"
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, (int, float)):
        return num_str(v)
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ",".join("" if (e is None or e is UNDEF) else to_str(e) for e in v)
    return "[object Object]"


_DEC = re.compile(r"[+-]?(Infinity|(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?)", re.ASCII)


def _to_float(s):
    if s.lstrip("+-") == "Infinity":
        return -INF if s[0] == "-" else INF
    return float(s)


def number(v):
    """Number(v)"""
    if v is UNDEF:
        return NAN
    if v is None or v is False:
        return 0.0
    if v is True:
        return 1.0
    if isinstance(v, (int, float)):
        return float(v)
    if isinstance(v, (list, dict)):
        return number(to_str(v))
    s = trim(v)
    if s == "":
        return 0.0
    m = re.fullmatch(r"0([xXoObB])([0-9a-fA-F]+)", s)
    if m:
        base = {"x": 16, "o": 8, "b": 2}[m.group(1).lower()]
        try:
            return float(int(m.group(2), base))
        except (ValueError, OverflowError):
            return NAN
    if _DEC.fullmatch(s):
        return _to_float(s)
    return NAN


def parse_int(s):
    """parseInt(s, 10), s already a string"""
    s = trim(s)
    m = re.match(r"[+-]?\d+", s, re.ASCII)
    if not m:
        return NAN
    n = int(m.group(0))
    try:
        r = float(n)
    except OverflowError:
        r = INF if n > 0 else -INF
    if n == 0 and m.group(0)[0] == "-":
        return -0.0
    return n if abs(r) < 2**53 else r


def parse_float(s):
    s = trim(s)
    m = _DEC.match(s)
    return _to_float(m.group(0)) if m else NAN


def is_integer(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x) and math.floor(x) == x


def js_round(x):
    if not math.isfinite(x):
        return x
    r = math.floor(x)
    return r + 1 if x - r >= 0.5 else r


def div(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        if a == 0 or a != a:
            return NAN
        neg = (a < 0) != (math.copysign(1, b) < 0)
        return -INF if neg else INF


def cents(x):
    if not math.isfinite(x):
        return x
    return js_round(x * 100) / 100


def fixed(x):
    if x != x:
        return "NaN"
    if x == INF:
        return "Infinity"
    if x == -INF:
        return "-Infinity"
    if x == 0:
        return "0.00"
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def iso(d):
    return d.strftime("%Y-%m-%dT%H:%M:%S.") + f"{d.microsecond // 1000:03d}Z"


_IDX = re.compile(r"(0|[1-9][0-9]*)", re.ASCII)


def dumps(v):
    """JSON.stringify"""
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, (int, float)):
        if isinstance(v, float) and not math.isfinite(v):
            return "null"
        return num_str(v)
    if isinstance(v, str):
        return json.dumps(v, ensure_ascii=False)
    if isinstance(v, datetime):
        return '"' + iso(v) + '"'
    if isinstance(v, list):
        return "[" + ",".join("null" if e is UNDEF else dumps(e) for e in v) + "]"
    keys = [k for k in v if _IDX.fullmatch(k) and int(k) < 2**32 - 1]
    keys.sort(key=int)
    keys += [k for k in v if not (_IDX.fullmatch(k) and int(k) < 2**32 - 1)]
    return "{" + ",".join(json.dumps(k, ensure_ascii=False) + ":" + dumps(v[k]) for k in keys if v[k] is not UNDEF) + "}"


def v8_sort(items, cmp):
    """Array.prototype.sort for short arrays (V8: run detection + binary insertion), exact for inconsistent comparators."""
    a = list(items)
    n = len(a)
    if n < 2:
        return a
    run = 2
    desc = cmp(a[1], a[0]) < 0
    prev = a[1]
    for i in range(2, n):
        cur = a[i]
        o = cmp(cur, prev)
        if (desc and o >= 0) or (not desc and o < 0):
            break
        prev = cur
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


def js_slice(lst, start, end):
    n = len(lst)

    def rel(x):
        if x != x:
            return 0
        x = math.trunc(x) if math.isfinite(x) else x
        x = max(n + x, 0) if x < 0 else min(x, n)
        return int(x)

    return lst[rel(start):rel(end)]
