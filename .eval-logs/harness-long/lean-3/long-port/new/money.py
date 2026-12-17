"""Money and the JavaScript semantics the original relies on (numbers, strings, JSON, sort)."""
import json
import math
import re
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP

import store


class _Undef:
    def __repr__(self):
        return "UNDEF"

    def __bool__(self):
        return False


UNDEF = _Undef()
NAN = float("nan")

WS = "\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WS_CLASS = "[" + WS.replace("\\", "\\\\") + "]"
NOT_WS_CLASS = "[^" + WS + "]"


def js_trim(s):
    return s.strip(WS)


def u16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def u16key(s):
    return s.encode("utf-16-be", "surrogatepass")


def u16slice(s, a, b):
    raw = s.encode("utf-16-le", "surrogatepass")
    return raw[2 * a:2 * b].decode("utf-16-le", "surrogatepass")


def jget(obj, key):
    """obj.key in JavaScript: throws on null, undefined for anything without the property."""
    if obj is None or obj is UNDEF:
        raise TypeError("cannot read property")
    if isinstance(obj, dict):
        return obj.get(key, UNDEF)
    return UNDEF


def jhas(obj, key):
    """key in obj"""
    if isinstance(obj, dict):
        return key in obj
    if isinstance(obj, list):
        return False
    raise TypeError("cannot use 'in'")


def truthy(v):
    if v is None or v is UNDEF or v is False:
        return False
    if isinstance(v, (int, float)):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


def num_to_str(x):
    if isinstance(x, bool):
        return "true" if x else "false"
    if isinstance(x, int):
        if abs(x) <= 2**53:
            return str(x)
        x = float(x)
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    if abs(x) < 1e21 and x == math.floor(x):
        return str(int(x))
    sign = "-" if x < 0 else ""
    t = Decimal(repr(abs(x))).as_tuple()
    digits = list(t.digits)
    exp = t.exponent
    while len(digits) > 1 and digits[-1] == 0:
        digits.pop()
        exp += 1
    d = "".join(map(str, digits))
    k = len(d)
    n = k + exp
    if k <= n <= 21:
        return sign + d + "0" * (n - k)
    if 0 < n <= 21:
        return sign + d[:n] + "." + d[n:]
    if -6 < n <= 0:
        return sign + "0." + "0" * (-n) + d
    e = n - 1
    es = ("+" if e >= 0 else "-") + str(abs(e))
    if k == 1:
        return sign + d + "e" + es
    return sign + d[0] + "." + d[1:] + "e" + es


def js_string(v):
    if v is None:
        return "null"
    if v is UNDEF:
        return "undefined"
    if isinstance(v, str):
        return v
    if isinstance(v, (bool, int, float)):
        return num_to_str(v)
    if isinstance(v, list):
        return ",".join("" if (x is None or x is UNDEF) else js_string(x) for x in v)
    if isinstance(v, datetime):
        return store.iso(v)
    return "[object Object]"


_DEC = re.compile(r"^[+-]?(?:Infinity|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)$", re.ASCII)


def _str_to_float(t):
    sign = -1.0 if t.startswith("-") else 1.0
    body = t.lstrip("+-")
    if body == "Infinity":
        return sign * math.inf
    return float(t)


def string_to_number(s):
    t = js_trim(s)
    if t == "":
        return 0.0
    if re.match(r"^0[xX][0-9a-fA-F]+$", t):
        return float(int(t[2:], 16))
    if re.match(r"^0[oO][0-7]+$", t):
        return float(int(t[2:], 8))
    if re.match(r"^0[bB][01]+$", t):
        return float(int(t[2:], 2))
    if _DEC.match(t):
        return _str_to_float(t)
    return NAN


def js_number(v):
    if v is UNDEF:
        return NAN
    if v is None:
        return 0.0
    if isinstance(v, bool):
        return 1.0 if v else 0.0
    if isinstance(v, (int, float)):
        return float(v)
    if isinstance(v, str):
        return string_to_number(v)
    if isinstance(v, list):
        return string_to_number(js_string(v))
    return NAN


def js_parse_float(s):
    if s is None:
        s = "null"
    t = s.lstrip(WS)
    m = re.match(r"^[+-]?(?:Infinity|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)", t, re.ASCII)
    if not m:
        return NAN
    return _str_to_float(m.group(0))


def js_parse_int(s):
    """parseInt(s, 10); returns a float NaN or an int (a float when beyond 2**53)."""
    if s is None:
        s = "null"
    t = s.lstrip(WS)
    m = re.match(r"^[+-]?\d+", t, re.ASCII)
    if not m:
        return NAN
    n = int(m.group(0))
    if abs(n) > 2**53:
        return float(n)
    return n


def is_nan(x):
    return isinstance(x, float) and x != x


def js_round(x):
    if x != x or x in (math.inf, -math.inf):
        return x
    r = math.floor(x)
    return float(r + 1 if x - r >= 0.5 else r)


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    x = float(x)
    if x != x:
        return "NaN"
    if abs(x) >= 1e21:
        return num_to_str(x)
    if x < 0:
        return "-" + fixed(-x)
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def js_slice(seq, start, end):
    n = len(seq)

    def rel(v):
        if v != v:
            v = 0
        if v < 0:
            return int(max(n + v, 0)) if v > -math.inf else 0
        return int(min(v, n))

    a, b = rel(start), rel(end)
    return seq[a:b] if a < b else seq[0:0]


def v8_sort(a, cmp):
    """Array.prototype.sort of V8 for arrays shorter than 64 (binary insertion after the first run)."""
    n = len(a)
    if n < 2:
        return
    run = 2
    desc = cmp(a[1], a[0]) < 0
    prev = a[1]
    i = 2
    while i < n:
        cur = a[i]
        o = cmp(cur, prev)
        if desc:
            if o >= 0:
                break
        elif o < 0:
            break
        prev = cur
        run += 1
        i += 1
    if desc:
        a[0:run] = a[0:run][::-1]
    start = run
    while start < n:
        left, right = 0, start
        pivot = a[start]
        while left < right:
            mid = left + ((right - left) >> 1)
            if cmp(pivot, a[mid]) < 0:
                right = mid
            else:
                left = mid + 1
        for p in range(start, left, -1):
            a[p] = a[p - 1]
        a[left] = pivot
        start += 1


_IDX = re.compile(r"^(?:0|[1-9]\d{0,9})$", re.ASCII)


def _ordered_keys(d):
    idx = [k for k in d if _IDX.match(k) and int(k) < 2**32 - 1]
    idx.sort(key=int)
    return idx + [k for k in d if not (_IDX.match(k) and int(k) < 2**32 - 1)]


def js_dumps(v):
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        if isinstance(v, float) and (v != v or v in (math.inf, -math.inf)):
            return "null"
        return num_to_str(v)
    if isinstance(v, str):
        return json.dumps(v, ensure_ascii=False)
    if isinstance(v, datetime):
        return '"' + store.iso(v) + '"'
    if isinstance(v, list):
        return "[" + ",".join("null" if x is UNDEF else js_dumps(x) for x in v) + "]"
    if isinstance(v, dict):
        parts = []
        for k in _ordered_keys(v):
            if v[k] is UNDEF:
                continue
            parts.append(json.dumps(k, ensure_ascii=False) + ":" + js_dumps(v[k]))
        return "{" + ",".join(parts) + "}"
    return "null"
