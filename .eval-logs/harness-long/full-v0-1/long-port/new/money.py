"""Money and JavaScript number helpers shared by the units."""
import math
import re
from decimal import Decimal, ROUND_HALF_UP


def num(x):
    """A float that is a whole number prints as an integer, as JSON.stringify does."""
    if isinstance(x, float) and math.isfinite(x) and x == int(x) and abs(x) < 1e21:
        return int(x)
    return x


def parse_float(s):
    """JavaScript parseFloat: longest numeric prefix, else NaN."""
    if s is None:
        return math.nan
    m = re.match(r"[ \t\n\r\v\f\u00a0\ufeff]*([+-]?(?:Infinity|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?))", s)
    if not m:
        return math.nan
    t = m.group(1)
    if t.endswith("Infinity"):
        return -math.inf if t[0] == "-" else math.inf
    return float(t)


def parse_int(s):
    """JavaScript parseInt(s, 10): integer prefix, else NaN."""
    if s is None:
        return math.nan
    m = re.match(r"[ \t\n\r\v\f\u00a0\ufeff]*([+-]?\d+)", s)
    if not m:
        return math.nan
    return int(m.group(1))


def to_number(v):
    """JavaScript Number(v) for a JSON value (None for undefined is passed as the string-free sentinel UNDEFINED)."""
    if v is UNDEFINED:
        return math.nan
    if v is None:
        return 0
    if isinstance(v, bool):
        return 1 if v else 0
    if isinstance(v, (int, float)):
        return num(v)
    if isinstance(v, str):
        t = v.strip(" \t\n\r\v\f\u00a0\ufeff\u2028\u2029")
        if t == "":
            return 0
        if re.fullmatch(r"0[xX][0-9a-fA-F]+", t):
            return int(t, 16)
        if re.fullmatch(r"0[oO][0-7]+", t):
            return int(t[2:], 8)
        if re.fullmatch(r"0[bB][01]+", t):
            return int(t[2:], 2)
        if re.fullmatch(r"[+-]?Infinity", t):
            return -math.inf if t[0] == "-" else math.inf
        if re.fullmatch(r"[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?", t):
            return num(float(t))
        return math.nan
    if isinstance(v, list):
        if len(v) == 0:
            return 0
        if len(v) == 1:
            return to_number(v[0]) if v[0] is not None else 0
        return math.nan
    return math.nan


class _Undef:
    pass


UNDEFINED = _Undef()


def is_integer(x):
    return isinstance(x, int) or (isinstance(x, float) and math.isfinite(x) and x == int(x))


def cents(x):
    """Math.round(x * 100) / 100 (a float; NaN stays NaN)"""
    if not math.isfinite(x):
        return x
    return math.floor(x * 100 + 0.5) / 100


def fixed(x):
    """x.toFixed(2)"""
    if isinstance(x, float) and not math.isfinite(x):
        return "NaN" if math.isnan(x) else ("Infinity" if x > 0 else "-Infinity")
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def js_slice(lst, start, end):
    n = len(lst)
    s = max(n + start, 0) if start < 0 else min(start, n)
    e = max(n + end, 0) if end < 0 else min(end, n)
    return lst[s:e]


WS = " \t\n\r\v\f\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"


def js_trim(s):
    return s.strip(WS)


def truthy(v):
    if v is None or v is UNDEFINED or v is False:
        return False
    if isinstance(v, (int, float)):
        return not (v == 0 or (isinstance(v, float) and math.isnan(v)))
    if isinstance(v, str):
        return v != ""
    return True


def num_str(x):
    """Number.prototype.toString for a finite or special number."""
    if isinstance(x, int):
        return str(x)
    if math.isnan(x):
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    d = Decimal(repr(abs(x)))
    digits = "".join(str(t) for t in d.as_tuple().digits).rstrip("0") or "0"
    k = len(digits)
    n = d.adjusted() + 1  # decimal point position
    if k <= n <= 21:
        s = digits + "0" * (n - k)
    elif 0 < n <= 21:
        s = digits[:n] + "." + digits[n:]
    elif -6 < n <= 0:
        s = "0." + "0" * (-n) + digits
    else:
        e = n - 1
        es = ("+" if e >= 0 else "-") + str(abs(e))
        s = digits[0] + ("." + digits[1:] if k > 1 else "") + "e" + es
    return sign + s


def js_str(v):
    """String(v) for a JSON value."""
    if v is UNDEFINED:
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
        return ",".join("" if e is None else js_str(e) for e in v)
    return "[object Object]"


def get(body, key):
    """body[key] of a JSON value: UNDEFINED when absent; a null body throws like JavaScript."""
    if body is None:
        raise TypeError("cannot read properties of null")
    if isinstance(body, dict):
        return body.get(key, UNDEFINED)
    return UNDEFINED


class _Omit:
    pass


OMIT = _Omit()


def norm(v):
    """What JSON.stringify writes for a value: whole floats as integers, NaN/Infinity as null, undefined dropped."""
    if isinstance(v, float):
        return num(v) if math.isfinite(v) else None
    if isinstance(v, list):
        return [norm(e) for e in v]
    if isinstance(v, dict):
        return {k: norm(e) for k, e in v.items() if e is not OMIT and e is not UNDEFINED}
    return v
