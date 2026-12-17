"""Money, plus the small pieces of JavaScript behaviour the original relies on (numbers, strings, JSON, sort)."""
import json
import math
import re
from datetime import datetime
from decimal import Decimal
from fractions import Fraction

import store

UNDEF = object()  # JavaScript undefined: a missing property; left out of JSON

WS = "\t\n\u000b\u000c\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WSC = re.escape(WS)
# names every JS object inherits (a lookup of one of these in a plain object finds something)
PROTO_NAMES = {"constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__",
               "__lookupSetter__", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "__proto__",
               "toLocaleString"}


class JsError(Exception):
    """What would be a thrown TypeError in the original."""


def js_trim(s):
    return s.strip(WS)


def js_round(x):
    if x != x or x in (math.inf, -math.inf) or abs(x) >= 2 ** 52:
        return x
    r = math.floor(x)
    return float(r + 1 if x - r >= 0.5 else r)


def cents(x):
    return js_round(x * 100) / 100


def num_str(x):
    """Number -> string as JavaScript writes it."""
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
    sign = "-" if x < 0 else ""
    t = Decimal(repr(abs(x))).as_tuple()
    digits = "".join(map(str, t.digits)).rstrip("0") or "0"
    k = len(digits)
    n = len(t.digits) + t.exponent  # decimal point position relative to the start of the digits
    if k <= n <= 21:
        return sign + digits + "0" * (n - k)
    if 0 < n <= 21:
        return sign + digits[:n] + "." + digits[n:]
    if -6 < n <= 0:
        return sign + "0." + "0" * (-n) + digits
    e = n - 1
    es = ("+" if e >= 0 else "-") + str(abs(e))
    if k == 1:
        return sign + digits + "e" + es
    return sign + digits[0] + "." + digits[1:] + "e" + es


def fixed(x):
    """Number.prototype.toFixed(2)"""
    if x != x:
        return "NaN"
    if abs(x) >= 1e21:
        return num_str(x)
    neg = x < 0
    n = math.floor(Fraction(abs(x)) * 100 + Fraction(1, 2))
    s = str(n).rjust(3, "0")
    return ("-" if neg else "") + s[:-2] + "." + s[-2:]


def js_str(v):
    """String(v)"""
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
        return ",".join("" if (e is None or e is UNDEF) else js_str(e) for e in v)
    return "[object Object]"


_NUM = re.compile(r"[+-]?(?:Infinity|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\Z", re.ASCII)


def str_number(s):
    s = js_trim(s)
    if s == "":
        return 0.0
    if re.match(r"0[xX][0-9a-fA-F]+\Z", s):
        return float(int(s, 16))
    if re.match(r"0[oO][0-7]+\Z", s):
        return float(int(s[2:], 8))
    if re.match(r"0[bB][01]+\Z", s):
        return float(int(s[2:], 2))
    if _NUM.match(s):
        return float(s.replace("Infinity", "inf"))
    return math.nan


def js_number(v):
    """Number(v)"""
    if v is UNDEF:
        return math.nan
    if v is None:
        return 0.0
    if isinstance(v, bool):
        return 1.0 if v else 0.0
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, str):
        return str_number(v)
    if isinstance(v, list):
        return str_number(js_str(v))
    return math.nan


def js_truthy(v):
    if v is UNDEF or v is None or v is False:
        return False
    if isinstance(v, str):
        return v != ""
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return not (v == 0 or v != v)
    return True


def parse_float(s):
    """parseFloat(s) for a string or None."""
    m = re.match(r"[" + WSC + r"]*([+-]?(?:Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?))", js_str(s), re.ASCII)
    if not m:
        return math.nan
    return float(m.group(1).replace("Infinity", "inf"))


def parse_int(s):
    """parseInt(String(s), 10): an int (or a float when beyond exact range), or NaN."""
    m = re.match(r"[" + WSC + r"]*([+-]?\d+)", js_str(s), re.ASCII)
    if not m:
        return math.nan
    n = int(m.group(1))
    if m.group(1).startswith("-") and n == 0:
        return -0.0
    return n if abs(n) <= 2 ** 53 else float(n)


def is_integer(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool) and x == x and x not in (math.inf, -math.inf) and x == math.floor(x)


def utf16_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def utf16_slice(s, a, b):
    u = s.encode("utf-16-le", "surrogatepass")
    return u[2 * a:2 * b].decode("utf-16-le", "surrogatepass")


def utf16_key(s):
    return s.encode("utf-16-be", "surrogatepass")


def js_slice(seq, start, end):
    n = len(seq)

    def rel(v):
        if v != v:
            return 0
        if v < 0:
            return max(n + v, 0) if v != -math.inf else 0
        return min(v, n) if v != math.inf else n

    a, b = int(rel(start)), int(rel(end))
    return seq[a:b]


def prop(obj, key):
    """obj[key] for a parsed JSON value (a missing key is UNDEF); null and undefined throw."""
    if obj is None or obj is UNDEF:
        raise JsError("cannot read properties of null")
    if isinstance(obj, dict):
        return obj.get(key, UNDEF)
    return UNDEF


def lower(v):
    if not isinstance(v, str):
        raise JsError("toLowerCase is not a function")
    return v.lower()


def upper(v):
    if not isinstance(v, str):
        raise JsError("toUpperCase is not a function")
    return v.upper()


def v8_sort(items, cmp):
    """Array.prototype.sort for fewer than 64 elements as V8 does it (run detection + binary insertion), so that an
    inconsistent comparator gives the same order."""
    a = list(items)
    n = len(a)
    if n < 2:
        return a
    if n >= 64:
        import functools
        return sorted(a, key=functools.cmp_to_key(cmp))
    # count and make run
    run = 2
    if cmp(a[1], a[0]) < 0:
        desc = True
        for i in range(2, n):
            if cmp(a[i], a[i - 1]) >= 0:
                break
            run += 1
        a[:run] = a[:run][::-1]
    else:
        for i in range(2, n):
            if cmp(a[i], a[i - 1]) < 0:
                break
            run += 1
    # binary insertion of the rest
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


# ---- JSON.stringify ----

def _key_order(d):
    ints, rest = [], []
    for k in d:
        if re.fullmatch(r"0|[1-9]\d{0,9}", k) and int(k) < 4294967295:
            ints.append(k)
        else:
            rest.append(k)
    ints.sort(key=int)
    return ints + rest


def dumps(v):
    out = _dump(v)
    return "null" if out is None else out


def _dump(v):
    if v is None:
        return "null"
    if v is UNDEF:
        return None
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, str):
        return json.dumps(v, ensure_ascii=False)
    if isinstance(v, (int, float)):
        if isinstance(v, float) and (v != v or v in (math.inf, -math.inf)):
            return "null"
        return num_str(v)
    if isinstance(v, datetime):
        return '"' + store.iso(v) + '"'
    if isinstance(v, list):
        return "[" + ",".join("null" if (s := _dump(e)) is None else s for e in v) + "]"
    if isinstance(v, dict):
        parts = []
        for k in _key_order(v):
            s = _dump(v[k])
            if s is not None:
                parts.append(json.dumps(k, ensure_ascii=False) + ":" + s)
        return "{" + ",".join(parts) + "}"
    return None  # functions and the like
