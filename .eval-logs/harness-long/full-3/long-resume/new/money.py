"""Money helpers (old/lib/money.mjs) plus the JavaScript value semantics the port needs (shared by all units)."""
import math
import re
from decimal import ROUND_HALF_UP, Decimal


class _Missing:
    def __repr__(self):
        return "undefined"


MISSING = _Missing()  # JS undefined
NAN = float("nan")
WS = "\t\n\v\f\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
_WSCHARS = "\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"


def js_trim(s):
    return s.strip(_WSCHARS)


def js_round(x):
    if x != x or x in (math.inf, -math.inf):
        return x
    return float(math.floor(x + 0.5))


def cents(x):
    return js_round(x * 100) / 100


def num_str(x):
    """Number.prototype.toString for a double."""
    if isinstance(x, bool):
        return "true" if x else "false"
    if isinstance(x, int):
        x = float(x)
    if x != x:
        return "NaN"
    if x == math.inf:
        return "Infinity"
    if x == -math.inf:
        return "-Infinity"
    if x == 0:
        return "0"
    if x < 0:
        return "-" + num_str(-x)
    if x == int(x) and x < 1e21:
        return str(int(x))
    t = Decimal(repr(x)).as_tuple()
    digits = "".join(map(str, t.digits)).rstrip("0")
    k = len(digits)
    n = len(t.digits) + t.exponent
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


def fixed(x):
    """Number.prototype.toFixed(2)."""
    x = float(x)
    if x != x:
        return "NaN"
    if abs(x) >= 1e21:
        return num_str(x)
    if x in (math.inf, -math.inf):
        return num_str(x)
    d = Decimal(abs(x)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    s = format(d, "f")
    return ("-" + s) if x < 0 else s


def js_string(v):
    if v is MISSING:
        return "undefined"
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return num_str(v)
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ",".join("" if (e is None or e is MISSING) else js_string(e) for e in v)
    return "[object Object]"


_NUM = re.compile(r"[+-]?(?:\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)\Z", re.ASCII)


def js_number(v):
    """Number(v)."""
    if v is MISSING:
        return NAN
    if v is None:
        return 0.0
    if isinstance(v, bool):
        return 1.0 if v else 0.0
    if isinstance(v, (int, float)):
        return float(v)
    if isinstance(v, list):
        v = js_string(v)
    if isinstance(v, str):
        s = js_trim(v)
        if s == "":
            return 0.0
        if s in ("Infinity", "+Infinity"):
            return math.inf
        if s == "-Infinity":
            return -math.inf
        m = re.match(r"0([xXoObB])([0-9a-zA-Z]+)\Z", s)
        if m:
            base = {"x": 16, "o": 8, "b": 2}[m.group(1).lower()]
            try:
                return float(int(m.group(2), base))
            except ValueError:
                return NAN
        if _NUM.match(s):
            return float(s)
        return NAN
    return NAN


def js_truthy(v):
    if v is MISSING or v is None:
        return False
    if isinstance(v, (int, float)):
        return v == v and v != 0
    if isinstance(v, str):
        return v != ""
    return True


def parse_int(v):
    """parseInt(v, 10)."""
    m = re.match(r"[+-]?\d+", js_string(v).lstrip(_WSCHARS), re.ASCII)
    return int(m.group(0)) if m else NAN


def parse_float(v):
    m = re.match(r"[+-]?(?:Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)", js_string(v).lstrip(_WSCHARS), re.ASCII)
    return float(m.group(0).replace("Infinity", "inf")) if m else NAN


def get(obj, key):
    """obj.key on a parsed JSON value: undefined for a missing key, TypeError for null."""
    if obj is None or obj is MISSING:
        raise TypeError("cannot read properties of null")
    if isinstance(obj, dict):
        return obj.get(key, MISSING)
    return MISSING


def has(obj, key):
    """'key' in obj"""
    if isinstance(obj, dict):
        return key in obj
    if isinstance(obj, list):
        return False
    raise TypeError("cannot use 'in'")


def utf16_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def utf16_slice(s, a, b=None):
    u = s.encode("utf-16-le", "surrogatepass")
    return u[2 * a : None if b is None else 2 * b].decode("utf-16-le", "surrogatepass")
