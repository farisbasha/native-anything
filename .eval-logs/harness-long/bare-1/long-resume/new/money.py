"""Money, plus helpers that reproduce the JavaScript semantics the original relies on."""
import math
import re
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "UNDEF"


UNDEF = _Undef()
WS = "\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WSC = "[" + re.escape(WS) + "]"
NAN = float("nan")


def js_trim(s):
    return s.strip(WS)


def u16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def u16slice(s, a, b=None):
    raw = s.encode("utf-16-le", "surrogatepass")
    n = len(raw) // 2
    a, b = _idx(a, n), _idx(b, n) if b is not None else n
    return raw[2 * a : 2 * max(a, b)].decode("utf-16-le", "surrogatepass")


def _idx(i, n):
    if i < 0:
        return max(0, n + i)
    return min(i, n)


def js_slice(lst, a, b):
    n = len(lst)
    a, b = _idx(a, n), _idx(b, n)
    return lst[a:b]


def js_round(x):
    if not math.isfinite(x):
        return x
    r = math.floor(x)
    return float(r + 1 if x - r >= 0.5 else r)


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    if isinstance(x, float) and math.isnan(x):
        return "NaN"
    if x == 0:
        return "0.00"
    if isinstance(x, float) and math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    return str(Decimal(x).quantize(Decimal("0.01"), ROUND_HALF_UP))


def js_float_str(x):
    if math.isnan(x):
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    t = Decimal(repr(abs(x))).as_tuple()
    digits = "".join(map(str, t.digits)).rstrip("0") or "0"
    # value = 0.digits * 10^n
    n = len("".join(map(str, t.digits))) + t.exponent
    k = len(digits)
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


def js_string(v):
    if v is UNDEF:
        return "undefined"
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, int):
        return str(v)
    if isinstance(v, float):
        return js_float_str(v)
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ",".join("" if x is None or x is UNDEF else js_string(x) for x in v)
    return "[object Object]"


_DEC = re.compile(r"^[+-]?(\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?)$")


def js_number(v):
    if v is UNDEF:
        return NAN
    if v is None:
        return 0
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, list):
        return js_number(js_string(v))
    if isinstance(v, dict):
        return NAN
    s = js_trim(v)
    if s == "":
        return 0
    if re.match(r"^0[xX][0-9a-fA-F]+$", s):
        return int(s[2:], 16)
    if re.match(r"^0[oO][0-7]+$", s):
        return int(s[2:], 8)
    if re.match(r"^0[bB][01]+$", s):
        return int(s[2:], 2)
    if s in ("Infinity", "+Infinity"):
        return float("inf")
    if s == "-Infinity":
        return float("-inf")
    if _DEC.match(s):
        return float(s)
    return NAN


def is_nan(x):
    return isinstance(x, float) and math.isnan(x)


def js_truthy(v):
    if v is UNDEF or v is None or v is False:
        return False
    if isinstance(v, (int, float)):
        return not (v == 0 or is_nan(v))
    if isinstance(v, str):
        return v != ""
    return True


def nullish(v):
    return v is UNDEF or v is None


def parse_float(s):
    s = js_string(s).lstrip(WS)
    m = re.match(r"^[+-]?(Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)", s)
    if not m:
        return NAN
    return float(m.group(0).replace("Infinity", "inf"))


def parse_int(s):
    s = js_string(s).lstrip(WS)
    m = re.match(r"^[+-]?\d+", s)
    return int(m.group(0)) if m else NAN


def prop(b, k):
    """b.k in JavaScript."""
    if b is None:
        raise TypeError("null")
    if isinstance(b, dict):
        return b.get(k, UNDEF)
    return UNDEF


def has(b, k):
    """k in b"""
    if isinstance(b, dict):
        return k in b
    if isinstance(b, list):
        return False
    raise TypeError("in")


def clean(v):
    """Make a value print as JSON.stringify would."""
    if isinstance(v, dict):
        return {k: clean(x) for k, x in v.items() if x is not UNDEF}
    if isinstance(v, list):
        return [clean(x) for x in v]
    if isinstance(v, float):
        if not math.isfinite(v):
            return None
        if v == int(v) and abs(v) < 1e21:
            return int(v)
    return v
