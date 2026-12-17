"""Money and the small JavaScript semantics the original relies on (Number, parseInt, parseFloat, Math.round, toFixed)."""
import math
import re
from decimal import ROUND_HALF_UP, Decimal

UNDEF = object()  # JavaScript's undefined: a key holding it is left out of the JSON


def _finite(x):
    return x == x and abs(x) != math.inf


def cents(x):
    """Math.round(x * 100) / 100"""
    y = x * 100
    return math.floor(y + 0.5) / 100 if _finite(y) else y


def fixed(x):
    """x.toFixed(2)"""
    if x != x:
        return "NaN"
    if not _finite(x):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        x = 0
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def div(a, b):
    """a / b with JavaScript's results for a zero divisor."""
    if b == 0:
        return math.nan if a == 0 or a != a else math.copysign(math.inf, a) * math.copysign(1, b)
    return a / b


def js_round(x):
    return math.floor(x + 0.5) if _finite(x) else x


def prop(obj, name):
    """obj.name in JavaScript: undefined for a missing key; null/undefined obj throws."""
    if obj is None or obj is UNDEF:
        raise TypeError("cannot read property")
    if isinstance(obj, dict):
        return obj.get(name, UNDEF)
    return UNDEF


def has(obj, name):
    """'name' in obj"""
    if not isinstance(obj, (dict, list)):
        raise TypeError("cannot use in")
    return isinstance(obj, dict) and name in obj


def truthy(v):
    if v is UNDEF or v is None or v is False:
        return False
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


def norm_num(x):
    """An integral float becomes an int (JSON.stringify writes 12, not 12.0; -0 is 0)."""
    if isinstance(x, float) and x == x and abs(x) != math.inf and x == math.floor(x):
        return int(x)
    return x


_WS = " \t\n\r\x0b\x0c\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
_DEC = r"(?:Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)"


def parse_float(s):
    """parseFloat(s): float or nan. s may be None (the string 'null')."""
    s = "null" if s is None else str(s)
    m = re.match(r"[" + re.escape(_WS) + r"]*([+-]?)(" + _DEC + ")", s)
    if not m:
        return math.nan
    v = float(m.group(2).replace("Infinity", "inf"))
    return -v if m.group(1) == "-" else v


def parse_int(s):
    """parseInt(s, 10): int or nan. Accepts a str, None (the string 'null') or a JSON value."""
    if s is UNDEF:
        s = "undefined"
    elif s is None:
        s = "null"
    elif isinstance(s, bool):
        s = "true" if s else "false"
    elif isinstance(s, float):
        if s != s:
            return math.nan
        if abs(s) == math.inf:
            return math.nan
        if s != 0 and (abs(s) < 1e-6 or abs(s) >= 1e21):
            s = repr(s)
        else:
            s = str(int(s)) if s == math.floor(s) else repr(s)
    elif not isinstance(s, str):
        s = js_string(s)
    m = re.match(r"[" + re.escape(_WS) + r"]*([+-]?\d+)", s)
    return int(m.group(1)) if m else math.nan


def js_string(v):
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
    if isinstance(v, float):
        return str(norm_num(v)) if v == v and abs(v) != math.inf else ("NaN" if v != v else ("Infinity" if v > 0 else "-Infinity"))
    if isinstance(v, int):
        return str(v)
    if isinstance(v, list):
        return ",".join("" if x is None else js_string(x) for x in v)
    return "[object Object]"


def js_number(v):
    """Number(v) for a JSON value."""
    if v is UNDEF:
        return math.nan
    if v is None or v is False:
        return 0
    if v is True:
        return 1
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, str):
        s = v.strip(_WS)
        if s == "":
            return 0
        m = re.fullmatch(r"0[xX]([0-9a-fA-F]+)", s)
        if m:
            return int(m.group(1), 16)
        m = re.fullmatch(r"0[oO]([0-7]+)", s)
        if m:
            return int(m.group(1), 8)
        m = re.fullmatch(r"0[bB]([01]+)", s)
        if m:
            return int(m.group(1), 2)
        m = re.fullmatch(r"([+-]?)(" + _DEC + ")", s)
        if m:
            f = float(m.group(2).replace("Infinity", "inf"))
            return -f if m.group(1) == "-" else f
        return math.nan
    if isinstance(v, list):
        return js_number(js_string(v))
    return math.nan


def is_integer(n):
    if isinstance(n, int):
        return True
    return n == n and abs(n) != math.inf and n == math.floor(n)


def js_slice(lst, start, end):
    n = len(lst)

    def rel(i, d):
        if i is None:
            return d
        i = math.trunc(i) if i == i else 0
        return max(n + i, 0) if i < 0 else min(i, n)

    s, e = rel(start, 0), rel(end, n)
    return lst[s:e]
