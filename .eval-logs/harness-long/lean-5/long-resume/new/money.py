"""Money and JavaScript-number helpers shared by all units."""
import math
import re
from decimal import ROUND_HALF_UP, Decimal

UNDEF = object()  # JS undefined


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
    if x == 0:
        return "0.00"
    if abs(x) >= 1e21 or x in (math.inf, -math.inf):
        return js_str(x)
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def js_str(x):
    """String(number)."""
    if isinstance(x, bool):
        return "true" if x else "false"
    if isinstance(x, float):
        if x != x:
            return "NaN"
        if x == math.inf:
            return "Infinity"
        if x == -math.inf:
            return "-Infinity"
        if x == int(x) and abs(x) < 1e21:
            return str(int(x))
        r = repr(x)
        m = re.match(r"^(-?[\d.]+)e([+-])0*(\d+)$", r)
        if m:
            mant = m.group(1)
            if mant.endswith(".0"):
                mant = mant[:-2]
            return f"{mant}e{m.group(2)}{m.group(3)}"
        return r
    return str(x)


def prop(obj, name):
    """obj.name in JS: TypeError (-> 500) on null, undefined on other non-objects."""
    if obj is None:
        raise TypeError("null")
    if isinstance(obj, dict):
        return obj.get(name, UNDEF)
    return UNDEF


def has(obj, name):
    """name in obj: TypeError on anything that is not an object or array."""
    if not isinstance(obj, (dict, list)):
        raise TypeError("in")
    return isinstance(obj, dict) and name in obj


_NUM = re.compile(r"^[+-]?(Infinity|\d+\.?\d*(e[+-]?\d+)?|\.\d+(e[+-]?\d+)?)", re.I)
_WS = " \t\n\r\v\f\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WS_CLASS = "".join(_WS)


def parse_float(s):
    """parseFloat(s); s may be None (-> NaN)."""
    if s is None:
        return math.nan
    s = s.lstrip(_WS)
    m = re.match(r"^[+-]?(Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)", s)
    if not m:
        return math.nan
    t = m.group(0)
    return float(t.replace("Infinity", "inf"))


def parse_int(s):
    """parseInt(s, 10); returns int or NaN."""
    if s is None:
        return math.nan
    m = re.match(r"^[+-]?\d+", s.lstrip(_WS))
    return int(m.group(0)) if m else math.nan


def truthy(v):
    if v is UNDEF or v is None:
        return False
    if isinstance(v, bool):
        return v
    if isinstance(v, (int, float)):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


def js_number(v):
    """Number(v) for a JSON value."""
    if v is UNDEF:
        return math.nan
    if v is None:
        return 0
    if isinstance(v, bool):
        return 1 if v else 0
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, str):
        s = v.strip(_WS)
        if s == "":
            return 0
        if re.match(r"^0[xX][0-9a-fA-F]+$", s):
            return int(s, 16)
        if re.match(r"^0[oO][0-7]+$", s):
            return int(s[2:], 8)
        if re.match(r"^0[bB][01]+$", s):
            return int(s[2:], 2)
        if re.match(r"^[+-]?(Infinity|\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?)$", s):
            return float(s.replace("Infinity", "inf"))
        return math.nan
    if isinstance(v, list):
        if len(v) == 0:
            return 0
        if len(v) == 1 and not isinstance(v[0], (list, dict)):
            return js_number(js_str_val(v[0]))
        return math.nan if len(v) > 1 or isinstance(v[0], (list, dict)) else 0
    return math.nan


def js_str_val(v):
    if v is None:
        return ""
    if isinstance(v, str):
        return v
    if isinstance(v, (int, float)):
        return js_str(v)
    return str(v)


def is_integer(x):
    if isinstance(x, bool):
        return False
    if isinstance(x, int):
        return True
    return x == x and x not in (math.inf, -math.inf) and x == int(x)


def js_slice(lst, start, end):
    n = len(lst)

    def fix(i):
        return max(n + i, 0) if i < 0 else min(i, n)

    return lst[fix(start) : max(fix(end), fix(start))]


def js_tostring(v):
    """String(v) for a JSON value."""
    if v is None:
        return "null"
    if v is UNDEF:
        return "undefined"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return js_str(v)
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ",".join("" if x is None else js_tostring(x) for x in v)
    return "[object Object]"


def js_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def js_trim(s):
    return s.strip(_WS)
