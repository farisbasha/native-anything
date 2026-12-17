"""Money, plus the JavaScript semantics the original leans on (Number(), parseInt, String(), Math.round, toFixed, JSON)."""
import math
import re
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "undefined"

    def __bool__(self):
        return False


UNDEF = _Undef()
NAN = float("nan")
WS = " \t\n\v\f\r\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WSCHARS = re.sub(r"-", "", WS.replace("\u2000-\u200a", "")) + "".join(chr(c) for c in range(0x2000, 0x200B))
PROTO_KEYS = {"constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__",
              "__lookupSetter__", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "__proto__",
              "toLocaleString"}


def js_trim(s):
    return s.strip(WSCHARS)


def g(body, key):
    """body[key] as JS reads it: undefined if absent; reading a property of null throws."""
    if body is None:
        raise TypeError("null")
    if isinstance(body, dict):
        return body.get(key, UNDEF)
    return UNDEF


def truthy(v):
    if v is UNDEF or v is None:
        return False
    if isinstance(v, float):
        return not (v == 0 or math.isnan(v))
    if isinstance(v, (bool, int, str)):
        return bool(v)
    return True


def num_str(f):
    if isinstance(f, int):
        return str(f)
    if math.isnan(f):
        return "NaN"
    if math.isinf(f):
        return "Infinity" if f > 0 else "-Infinity"
    if f == 0:
        return "0"
    if f < 0:
        return "-" + num_str(-f)
    if f == int(f) and f < 1e21:
        return str(int(f))
    t = Decimal(repr(f)).as_tuple()
    digits = "".join(map(str, t.digits)).rstrip("0") or "0"
    n = len(t.digits) + t.exponent
    k = len(digits)
    if k <= n <= 21:
        return digits + "0" * (n - k)
    if 0 < n <= 21:
        return digits[:n] + "." + digits[n:]
    if -6 < n <= 0:
        return "0." + "0" * (-n) + digits
    e = n - 1
    sign = "+" if e >= 0 else "-"
    mant = digits[0] + ("." + digits[1:] if k > 1 else "")
    return f"{mant}e{sign}{abs(e)}"


def js_str(v):
    if v is UNDEF:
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
        return ",".join("" if (x is None or x is UNDEF) else js_str(x) for x in v)
    return "[object Object]"


def str_to_number(s):
    s = js_trim(s)
    if s == "":
        return 0
    if re.fullmatch(r"[+-]?Infinity", s):
        return -math.inf if s[0] == "-" else math.inf
    m = re.fullmatch(r"0([xXoObB])([0-9a-fA-F]+)", s)
    if m:
        try:
            return int(m.group(2), {"x": 16, "o": 8, "b": 2}[m.group(1).lower()])
        except ValueError:
            return NAN
    if re.fullmatch(r"[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?", s):
        return float(s)
    return NAN


def js_number(v):
    if v is UNDEF:
        return NAN
    if v is None:
        return 0
    if isinstance(v, (bool, int, float)):
        return int(v) if isinstance(v, bool) else v
    if isinstance(v, str):
        return str_to_number(v)
    if isinstance(v, list):
        return str_to_number(js_str(v))
    return NAN


def parse_int(v):
    m = re.match("[" + WSCHARS + r"]*([+-]?\d+)", js_str(v), re.ASCII)
    return int(m.group(1)) if m else NAN


def parse_float(v):
    m = re.match("[" + WSCHARS + r"]*([+-]?(?:Infinity|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?))", js_str(v), re.ASCII)
    if not m:
        return NAN
    t = m.group(1)
    return float(t.replace("Infinity", "inf"))


def is_integer(x):
    if isinstance(x, int):
        return True
    return math.isfinite(x) and x == int(x)


def js_round(x):
    if isinstance(x, int) or not math.isfinite(x):
        return x
    r = math.floor(x)
    return r + 1 if x - r >= 0.5 else r


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    if isinstance(x, float):
        if math.isnan(x):
            return "NaN"
        if math.isinf(x):
            return "Infinity" if x > 0 else "-Infinity"
        if x == 0:
            x = 0.0
    d = Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return format(d, "f")


def iso(d):
    return d.strftime("%Y-%m-%dT%H:%M:%S.") + f"{d.microsecond // 1000:03d}Z"


def js(v):
    """Make a value serialise as JSON.stringify would."""
    if isinstance(v, datetime):
        return iso(v)
    if isinstance(v, bool) or v is None or isinstance(v, (str, int)):
        return v
    if isinstance(v, float):
        if not math.isfinite(v):
            return None
        return int(v) if v == int(v) and abs(v) < 1e21 else v
    if isinstance(v, (list, tuple)):
        return [None if x is UNDEF else js(x) for x in v]
    if isinstance(v, dict):
        return {k: js(x) for k, x in v.items() if x is not UNDEF}
    return v


def u16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def u16slice(s, a, b):
    raw = s.encode("utf-16-le", "surrogatepass")
    return raw[2 * a:2 * b].decode("utf-16-le", "surrogatepass")


def js_decode(s):
    """decodeURIComponent: throws on malformed input."""
    if re.search(r"%(?![0-9a-fA-F]{2})", s):
        raise ValueError("URI malformed")
    from urllib.parse import unquote
    return unquote(s, errors="strict")
