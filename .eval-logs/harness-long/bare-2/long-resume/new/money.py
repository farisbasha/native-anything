"""Money, plus the JavaScript semantics the original leans on (number formatting, coercion, truthiness)."""
import json
import math
import re
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "UNDEF"


UNDEF = _Undef()  # JavaScript's undefined (JSON null is None)
WS = "\t\n\v\f\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WS_CHARS = "\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"


def js_round(x):
    if isinstance(x, float) and (math.isnan(x) or math.isinf(x)):
        return x
    f = math.floor(x)
    return f + 1 if x - f >= 0.5 else f


def cents(x):
    r = js_round(x * 100)
    return r / 100


def fixed(x):
    if isinstance(x, float) and math.isnan(x):
        return "NaN"
    if x == 0:
        x = 0.0
    d = Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return f"{d:f}"


def numstr(x):
    """Number -> string as JavaScript does it."""
    if isinstance(x, int):
        x = float(x) if abs(x) >= 10**21 else x
        if isinstance(x, int):
            return str(x)
    if math.isnan(x):
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    _, digits, exp = Decimal(repr(abs(x))).as_tuple()
    ds = "".join(map(str, digits)).rstrip("0") or "0"
    exp += len("".join(map(str, digits))) - len(ds)
    k = len(ds)
    n = exp + k
    if k <= n <= 21:
        out = ds + "0" * (n - k)
    elif 0 < n <= 21:
        out = ds[:n] + "." + ds[n:]
    elif -6 < n <= 0:
        out = "0." + "0" * (-n) + ds
    else:
        e = n - 1
        es = ("+" if e >= 0 else "-") + str(abs(e))
        out = ds[0] + ("." + ds[1:] if k > 1 else "") + "e" + es
    return sign + out


def tostr(v):
    if v is UNDEF:
        return "undefined"
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, (int, float)):
        return numstr(v)
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ",".join("" if x is None or x is UNDEF else tostr(x) for x in v)
    return "[object Object]"


_DEC = re.compile(r"^[+-]?(?:[0-9]+\.?[0-9]*(?:[eE][+-]?[0-9]+)?|\.[0-9]+(?:[eE][+-]?[0-9]+)?)$")


def tonum(v):
    if v is UNDEF:
        return math.nan
    if v is None:
        return 0
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, list):
        return tonum(tostr(v))
    if isinstance(v, str):
        s = v.strip(WS_CHARS)
        if s == "":
            return 0
        if _DEC.match(s):
            return float(s)
        if s in ("Infinity", "+Infinity"):
            return math.inf
        if s == "-Infinity":
            return -math.inf
        m = re.match(r"^0([xXoObB])([0-9a-fA-F]+)$", s)
        if m:
            base = {"x": 16, "o": 8, "b": 2}[m.group(1).lower()]
            try:
                return int(m.group(2), base)
            except ValueError:
                return math.nan
        return math.nan
    return math.nan


def truthy(v):
    if v is UNDEF or v is None or v is False or v == "":
        return False
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return not (v == 0 or (isinstance(v, float) and math.isnan(v)))
    return True


def parse_int(v):
    """parseInt(v, 10): an int, or None for NaN."""
    m = re.match("^[" + WS + r"]*([+-]?[0-9]+)", tostr(v))
    return int(m.group(1)) if m else None


def parse_float(v):
    m = re.match("^[" + WS + r"]*([+-]?(?:Infinity|(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?))", tostr(v))
    if not m:
        return math.nan
    return float(m.group(1).replace("Infinity", "inf"))


def is_integer(x):
    return isinstance(x, int) or (math.isfinite(x) and x == math.floor(x))


def u16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def u16slice(s, a, b):
    raw = s.encode("utf-16-le", "surrogatepass")
    return raw[a * 2 : b * 2].decode("utf-16-le", "surrogatepass")


def jget(obj, key):
    """obj.key in JavaScript: null throws, non-objects have no such property."""
    if obj is None or obj is UNDEF:
        raise TypeError("cannot read properties of null")
    if isinstance(obj, dict):
        return obj.get(key, UNDEF)
    return UNDEF


def dumps(x):
    if x is None:
        return "null"
    if x is True:
        return "true"
    if x is False:
        return "false"
    if isinstance(x, int):
        return str(x)
    if isinstance(x, float):
        return "null" if (math.isnan(x) or math.isinf(x)) else numstr(x)
    if isinstance(x, str):
        return json.dumps(x, ensure_ascii=False)
    if isinstance(x, (list, tuple)):
        return "[" + ",".join("null" if i is UNDEF else dumps(i) for i in x) + "]"
    if isinstance(x, dict):
        return "{" + ",".join(json.dumps(k, ensure_ascii=False) + ":" + dumps(v) for k, v in x.items() if v is not UNDEF) + "}"
    raise TypeError(x)
