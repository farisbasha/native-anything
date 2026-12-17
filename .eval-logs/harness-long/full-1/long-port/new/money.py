"""Money and the JavaScript semantics the original relies on (numbers, strings, JSON.stringify, sort)."""
import json
import math
import re
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "UNDEF"


UNDEF = _Undef()  # JavaScript undefined: dropped from JSON objects

WS = "\t\n\x0b\x0c\r \xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WS_STRIP = "\t\n\x0b\x0c\r \xa0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WS_RE = "[" + WS + "]"
NOT_WS_RE = "[^" + WS + "]"


def js_trim(s):
    return s.strip(WS_STRIP)


def js_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def js_str_slice(s, a, b):
    u = s.encode("utf-16-le", "surrogatepass")
    return u[2 * a : 2 * b].decode("utf-16-le", "surrogatepass")


def first_unit(s):
    return js_str_slice(s, 0, 1)


# ---- numbers ----------------------------------------------------------------------------------------------------
def js_num_str(v):
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, int):
        return str(v)
    if v != v:
        return "NaN"
    if v == math.inf:
        return "Infinity"
    if v == -math.inf:
        return "-Infinity"
    if v == 0:
        return "0"
    sign = "-" if v < 0 else ""
    t = Decimal(repr(abs(v))).as_tuple()
    digits = "".join(map(str, t.digits)).rstrip("0") or "0"
    k = len(digits)
    n = len("".join(map(str, t.digits))) + t.exponent  # value = 0.DIGITS * 10**n
    if k <= n <= 21:
        out = digits + "0" * (n - k)
    elif 0 < n <= 21:
        out = digits[:n] + "." + digits[n:]
    elif -6 < n <= 0:
        out = "0." + "0" * (-n) + digits
    else:
        e = n - 1
        es = ("+" if e >= 0 else "-") + str(abs(e))
        out = digits[0] + ("." + digits[1:] if k > 1 else "") + "e" + es
    return sign + out


def js_str(v):
    """String(v) / template literal."""
    if v is UNDEF:
        return "undefined"
    if v is None:
        return "null"
    if isinstance(v, str):
        return v
    if isinstance(v, (bool, int, float)):
        return js_num_str(v)
    if isinstance(v, list):
        return ",".join("" if (x is None or x is UNDEF) else js_str(x) for x in v)
    return "[object Object]"


_NUM_RE = re.compile(r"[+-]?(?:Infinity|(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?)\Z")
_RADIX_RE = re.compile(r"0(?:[xX]([0-9a-fA-F]+)|[oO]([0-7]+)|[bB]([01]+))\Z")


def _int_to_float(n):
    try:
        return float(n)
    except OverflowError:
        return math.inf


def js_tonumber(v):
    if v is UNDEF:
        return math.nan
    if v is None:
        return 0
    if isinstance(v, bool):
        return 1 if v else 0
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, list):
        v = js_str(v)
    if not isinstance(v, str):
        return math.nan
    s = js_trim(v)
    if s == "":
        return 0
    if _NUM_RE.match(s):
        if s.endswith("Infinity"):
            return -math.inf if s[0] == "-" else math.inf
        return float(s)
    m = _RADIX_RE.match(s)
    if m:
        if m.group(1):
            return _int_to_float(int(m.group(1), 16))
        if m.group(2):
            return _int_to_float(int(m.group(2), 8))
        return _int_to_float(int(m.group(3), 2))
    return math.nan


def js_truthy(v):
    if v is UNDEF or v is None or v is False:
        return False
    if isinstance(v, (int, float)):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


_PF_RE = re.compile(r"[+-]?(?:Infinity|(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?)")
_PI_RE = re.compile(r"[+-]?[0-9]+")


def parse_float(v):
    s = js_trim(js_str(v))
    m = _PF_RE.match(s)
    if not m:
        return math.nan
    t = m.group(0)
    if t.endswith("Infinity"):
        return -math.inf if t[0] == "-" else math.inf
    return float(t)


def parse_int(v):
    """parseInt(v, 10)"""
    s = js_trim(js_str(v))
    m = _PI_RE.match(s)
    if not m:
        return math.nan
    n = int(m.group(0))
    if abs(n) > 2**53:
        return _int_to_float(n)
    return n


def is_integer(x):
    if isinstance(x, int):
        return True
    return x == x and x not in (math.inf, -math.inf) and x == math.floor(x)


def round_js(x):
    """Math.round"""
    if isinstance(x, int):
        return x
    if x != x or x in (math.inf, -math.inf):
        return x
    fl = math.floor(x)
    return fl + 1 if x - fl >= 0.5 else fl


def cents(x):
    r = round_js(x * 100)
    return _int_to_float(r) / 100 if isinstance(r, int) else r


def div(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        if a == 0 or a != a:
            return math.nan
        return math.inf if (a > 0) == (math.copysign(1, b) > 0) else -math.inf


def fixed(x):
    """x.toFixed(2)"""
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if abs(x) >= 1e21:
        return js_num_str(x)
    if x == 0:
        x = 0.0
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def js_slice(lst, start, end):
    n = len(lst)

    def ti(x):
        if isinstance(x, float):
            if x != x:
                return 0
            if x in (math.inf, -math.inf):
                return x
            return math.trunc(x)
        return x

    def rel(i):
        i = ti(i)
        if i < 0:
            return 0 if i == -math.inf else max(n + i, 0)
        return n if i == math.inf else min(i, n)

    a, b = rel(start), rel(end)
    return list(lst[a:b]) if a < b else []


# ---- objects ----------------------------------------------------------------------------------------------------
def get(body, key):
    """body.key"""
    if body is None:
        raise TypeError("cannot read properties of null")
    if isinstance(body, dict):
        return body.get(key, UNDEF)
    return UNDEF


def has(body, key):
    """key in body"""
    if isinstance(body, dict):
        return key in body
    if isinstance(body, list):
        return False
    raise TypeError("cannot use 'in'")


# ---- JSON.stringify ---------------------------------------------------------------------------------------------
_SURR = re.compile("[\ud800-\udfff]")
_INDEX = re.compile(r"(?:0|[1-9][0-9]*)\Z")


def _s(s):
    return _SURR.sub(lambda m: "\\u%04x" % ord(m.group(0)), json.dumps(s, ensure_ascii=False))


def _iso(d):
    return d.strftime("%Y-%m-%dT%H:%M:%S.") + f"{d.microsecond // 1000:03d}Z"


def dumps(v):
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, int):
        return str(v)
    if isinstance(v, float):
        return "null" if (v != v or v in (math.inf, -math.inf)) else js_num_str(v)
    if isinstance(v, str):
        return _s(v)
    if isinstance(v, datetime):
        return '"' + _iso(v) + '"'
    if isinstance(v, (list, tuple)):
        return "[" + ",".join("null" if x is UNDEF else dumps(x) for x in v) + "]"
    if isinstance(v, dict):
        keys = list(v.keys())
        idx = sorted((k for k in keys if _INDEX.match(k) and int(k) < 2**32 - 1), key=int)
        keys = idx + [k for k in keys if not (_INDEX.match(k) and int(k) < 2**32 - 1)]
        return "{" + ",".join(_s(k) + ":" + dumps(v[k]) for k in keys if v[k] is not UNDEF) + "}"
    raise TypeError("cannot serialise")


# ---- Array.prototype.sort (V8 TimSort, arrays shorter than 64: binary insertion) ---------------------------------
def v8_sort(a, cmp):
    n = len(a)
    if n < 2:
        return a
    run = 2
    desc = cmp(a[1], a[0]) < 0
    if desc:
        while run < n and cmp(a[run], a[run - 1]) < 0:
            run += 1
        a[:run] = a[:run][::-1]
    else:
        while run < n and cmp(a[run], a[run - 1]) >= 0:
            run += 1
    for start in range(run, n):
        left, right, pivot = 0, start, a[start]
        while left < right:
            mid = left + ((right - left) >> 1)
            if cmp(pivot, a[mid]) < 0:
                right = mid
            else:
                left = mid + 1
        a[left + 1 : start + 1] = a[left:start]
        a[left] = pivot
    return a
