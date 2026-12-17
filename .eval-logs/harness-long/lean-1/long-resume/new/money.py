"""Money helpers (old/lib/money.mjs) and the JavaScript semantics the original relies on."""
import math
import re
from decimal import ROUND_HALF_UP, Decimal

WS = "\t\n\v\f\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"  # regex class body
_WS_CHARS = "\t\n\v\f\r \u00a0\u1680\u2028\u2029\u202f\u205f\u3000\ufeff" + "".join(chr(c) for c in range(0x2000, 0x200B))


class _Undef:
    def __repr__(self):
        return "undefined"


UNDEF = _Undef()
NAN = float("nan")
PROTO_NAMES = {"constructor", "__proto__", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__",
               "__lookupSetter__", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "toLocaleString"}


def g(body, key):
    """body.key"""
    if isinstance(body, dict):
        return body.get(key, UNDEF)
    if body is None:
        raise TypeError("null body")
    return UNDEF


def has(body, key):
    return isinstance(body, dict) and key in body


def js_round(y):
    if math.isnan(y) or math.isinf(y):
        return y
    r = math.floor(y)
    return r + 1 if y - r >= 0.5 else r


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    if isinstance(x, float) and (math.isnan(x) or math.isinf(x)):
        return "NaN" if math.isnan(x) else ("Infinity" if x > 0 else "-Infinity")
    if x == 0:
        return "0.00"
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def js_trim(s):
    return s.strip(_WS_CHARS)


def js_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def utf16_slice(s, a, b):
    raw = s.encode("utf-16-le", "surrogatepass")
    return raw[2 * a:2 * b].decode("utf-16-le", "surrogatepass")


def js_slice(lst, start, end):
    n = len(lst)
    s = max(n + start, 0) if start < 0 else min(start, n)
    e = max(n + end, 0) if end < 0 else min(end, n)
    return lst[s:e]


def js_truthy(v):
    if v is UNDEF or v is None or v is False:
        return False
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


def _num_str(x):
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    if x < 0:
        return "-" + _num_str(-x)
    t = Decimal(repr(float(x))).as_tuple()
    digits = "".join(map(str, t.digits)).rstrip("0") or "0"
    exp = t.exponent + (len("".join(map(str, t.digits))) - len(digits))
    k = len(digits)
    n = k + exp
    if k <= n <= 21:
        return digits + "0" * (n - k)
    if 0 < n <= 21:
        return digits[:n] + "." + digits[n:]
    if -6 < n <= 0:
        return "0." + "0" * (-n) + digits
    e = n - 1
    mant = digits[0] + ("." + digits[1:] if k > 1 else "")
    return f"{mant}e{'+' if e >= 0 else '-'}{abs(e)}"


def js_str(v):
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
        return _num_str(v)
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ",".join("" if (x is None or x is UNDEF) else js_str(x) for x in v)
    return "[object Object]"


_DEC = r"(?:[0-9]+\.?[0-9]*(?:[eE][+-]?[0-9]+)?|\.[0-9]+(?:[eE][+-]?[0-9]+)?)"


def js_number(v):
    if v is UNDEF:
        return NAN
    if v is None:
        return 0
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, dict):
        return NAN
    s = js_trim(js_str(v))
    if s == "":
        return 0
    if re.fullmatch(r"[+-]?" + _DEC, s):
        return float(s)
    if re.fullmatch(r"[+-]?Infinity", s):
        return -math.inf if s[0] == "-" else math.inf
    m = re.fullmatch(r"0([xXoObB])([0-9a-fA-F]+)", s)
    if m:
        try:
            return int(m.group(2), {"x": 16, "o": 8, "b": 2}[m.group(1).lower()])
        except ValueError:
            return NAN
    return NAN


def parse_int(v):
    m = re.match("[" + WS + r"]*([+-]?[0-9]+)", js_str(v))
    return int(m.group(1)) if m else NAN


def parse_float(v):
    m = re.match("[" + WS + r"]*([+-]?(?:Infinity|" + _DEC + "))", js_str(v))
    if not m:
        return NAN
    t = m.group(1)
    return float(t.replace("Infinity", "inf"))


def is_integer(x):
    if isinstance(x, int):
        return True
    return x == x and x not in (math.inf, -math.inf) and x == math.floor(x)
