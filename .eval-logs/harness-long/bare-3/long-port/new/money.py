"""Money and the JavaScript semantics the original leans on (number formatting, coercions, truthiness)."""
import math
import re
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "UNDEF"

    def __bool__(self):
        return False


UNDEF = _Undef()

WS = "\t\n\x0b\x0c\r \xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
_WS_CHARS = "\t\n\x0b\x0c\r \xa0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"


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
        return js_str(x)
    s = format(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP), "f")
    if s.startswith("-") and float(s) == 0 and not (x < 0):
        s = s[1:]
    if s.startswith("-") and float(s) == 0:
        # JS: (-0.001).toFixed(2) is "-0.00"; (-0).toFixed(2) is "0.00"
        return s if x < 0 else s[1:]
    return s


def js_num_str(x):
    if x != x:
        return "NaN"
    if x == math.inf:
        return "Infinity"
    if x == -math.inf:
        return "-Infinity"
    if x == 0:
        return "0"
    if x < 0:
        return "-" + js_num_str(-x)
    t = Decimal(repr(float(x))).as_tuple()
    digits = "".join(map(str, t.digits)).rstrip("0") or "0"
    k = len(digits)
    n = len("".join(map(str, t.digits))) + t.exponent
    if k <= n <= 21:
        return digits + "0" * (n - k)
    if 0 < n <= 21:
        return digits[:n] + "." + digits[n:]
    if -6 < n <= 0:
        return "0." + "0" * (-n) + digits
    e = n - 1
    sign = "+" if e >= 0 else "-"
    if k == 1:
        return f"{digits}e{sign}{abs(e)}"
    return f"{digits[0]}.{digits[1:]}e{sign}{abs(e)}"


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
    if isinstance(v, int):
        return str(v) if abs(v) <= 2**53 else js_num_str(float(v))
    if isinstance(v, float):
        return js_num_str(v)
    if isinstance(v, list):
        return ",".join("" if e is None or e is UNDEF else js_str(e) for e in v)
    return "[object Object]"


def js_trim(s):
    return s.strip(_WS_CHARS)


def len16(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def slice16(s, a, b):
    u = s.encode("utf-16-le", "surrogatepass")
    return u[2 * a : 2 * b].decode("utf-16-le", "surrogatepass")


_DEC = re.compile(r"[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?\Z")


def js_to_number(v):
    if v is UNDEF:
        return math.nan
    if v is None or v is False:
        return 0
    if v is True:
        return 1
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, list):
        return js_to_number(js_str(v))
    if not isinstance(v, str):
        return math.nan
    s = js_trim(v)
    if s == "":
        return 0
    m = re.match(r"0([xXoObB])([0-9a-zA-Z]+)\Z", s)
    if m:
        base = {"x": 16, "o": 8, "b": 2}[m.group(1).lower()]
        try:
            return int(m.group(2), base)
        except ValueError:
            return math.nan
    if s in ("Infinity", "+Infinity"):
        return math.inf
    if s == "-Infinity":
        return -math.inf
    if _DEC.match(s):
        return float(s)
    return math.nan


def js_parse_float(v):
    if v is None or v is UNDEF:
        return math.nan
    s = js_str(v).lstrip(_WS_CHARS)
    m = re.match(r"[+-]?(?:Infinity|(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?)", s)
    if not m:
        return math.nan
    t = m.group(0)
    if t.endswith("Infinity"):
        return -math.inf if t[0] == "-" else math.inf
    return float(t)


def js_parse_int(v):
    if v is None or v is UNDEF:
        return math.nan
    s = js_str(v).lstrip(_WS_CHARS)
    m = re.match(r"[+-]?[0-9]+", s)
    return int(m.group(0)) if m else math.nan


def js_truthy(v):
    if v is UNDEF or v is None or v is False:
        return False
    if isinstance(v, (int, float)):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


def nullish(v):
    return v is None or v is UNDEF


def jget(obj, key):
    """obj.key: TypeError on null, undefined on anything that has no such property."""
    if obj is None or obj is UNDEF:
        raise TypeError("cannot read property of null")
    if isinstance(obj, dict):
        return obj.get(key, UNDEF)
    return UNDEF


def is_integer(x):
    if isinstance(x, bool):
        return False
    if isinstance(x, int):
        return True
    return isinstance(x, float) and math.isfinite(x) and x == math.floor(x)


def norm(v):
    """A value as JSON.stringify would write it (numbers, dates, undefined, NaN)."""
    from store import iso

    if isinstance(v, bool) or v is None:
        return v
    if isinstance(v, datetime):
        return iso(v)
    if isinstance(v, int):
        if abs(v) > 2**53:
            try:
                return norm(float(v))
            except OverflowError:
                return None
        return v
    if isinstance(v, float):
        if v != v or v in (math.inf, -math.inf):
            return None
        if v == math.floor(v) and abs(v) < 1e21:
            return int(Decimal(repr(v)))
        return v
    if isinstance(v, dict):
        return {k: norm(x) for k, x in v.items() if x is not UNDEF}
    if isinstance(v, list):
        return [None if x is UNDEF else norm(x) for x in v]
    if v is UNDEF:
        return None
    return v


def route(handler):
    def wrapped(req):
        r = handler(req)
        if len(r) > 1 and not isinstance(r[1], str):
            r = (r[0], norm(r[1]), *r[2:])
        return r

    return wrapped
