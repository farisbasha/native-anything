"""Money, plus small emulations of the JavaScript semantics the original relies on."""
import math
import re
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "UNDEF"


UNDEF = _Undef()  # JavaScript undefined

WS = " \t\n\x0b\x0c\r\xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
_WSCHARS = " \t\n\x0b\x0c\r\xa0\u1680\u2028\u2029\u202f\u205f\u3000\ufeff" + "".join(chr(c) for c in range(0x2000, 0x200B))
NAN = float("nan")


def js_trim(s):
    return s.strip(_WSCHARS)


def js_round(x):
    if math.isnan(x) or math.isinf(x):
        return x
    r = math.floor(x)
    return r + 1 if x - r >= 0.5 else r


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    if isinstance(x, float) and (math.isnan(x) or math.isinf(x)):
        return "NaN" if math.isnan(x) else ("Infinity" if x > 0 else "-Infinity")
    if x == 0:
        return "0.00"
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def prop(obj, key):
    """obj.key in JavaScript (null/undefined objects throw)."""
    if obj is None or obj is UNDEF:
        raise TypeError("cannot read property")
    if isinstance(obj, dict):
        return obj.get(key, UNDEF)
    return UNDEF


def num_str(x):
    if isinstance(x, int):
        return str(x)
    if math.isnan(x):
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    t = Decimal(repr(abs(x))).normalize().as_tuple()
    digits = "".join(map(str, t.digits))
    k = len(digits)
    n = t.exponent + k
    if k <= n <= 21:
        out = digits + "0" * (n - k)
    elif 0 < n <= 21:
        out = digits[:n] + "." + digits[n:]
    elif -6 < n <= 0:
        out = "0." + "0" * (-n) + digits
    else:
        e = n - 1
        es = ("+" if e >= 0 else "-") + str(abs(e))
        out = digits[0] + ("." + digits[1:] if k > 1 else "") + "e" + es
    return sign + out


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
    if isinstance(v, (int, float)):
        return num_str(v)
    if isinstance(v, list):
        return ",".join("" if (x is None or x is UNDEF) else js_str(x) for x in v)
    return "[object Object]"


_NUM = re.compile(r"[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\Z", re.ASCII)


def js_number(v):
    if v is None:
        return 0
    if v is UNDEF:
        return NAN
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, list):
        return js_number(js_str(v))
    if isinstance(v, str):
        s = js_trim(v)
        if s == "":
            return 0
        m = re.match(r"0([xXoObB])([0-9a-zA-Z]+)\Z", s, re.ASCII)
        if m:
            try:
                return int(m.group(2), {"x": 16, "o": 8, "b": 2}[m.group(1).lower()])
            except ValueError:
                return NAN
        if s in ("Infinity", "+Infinity"):
            return math.inf
        if s == "-Infinity":
            return -math.inf
        if _NUM.match(s):
            return float(s)
        return NAN
    return NAN


def js_truthy(v):
    if v is UNDEF or v is None or v is False or v == "":
        return False
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return not (v == 0 or v != v)
    return True


def parse_int(v):
    s = js_trim(js_str(v))
    m = re.match(r"[+-]?\d+", s, re.ASCII)
    return int(m.group(0)) if m else NAN


def parse_float(v):
    s = js_trim(js_str(v))
    m = re.match(r"([+-]?)(Infinity|(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?)", s, re.ASCII)
    if not m:
        return NAN
    if m.group(2) == "Infinity":
        return -math.inf if m.group(1) == "-" else math.inf
    return float(m.group(0))


def js_slice(lst, start, end):
    n = len(lst)

    def norm(i):
        return max(n + i, 0) if i < 0 else min(i, n)

    s, e = norm(start), norm(end)
    return lst[s:e]


def u16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2
