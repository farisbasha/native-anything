"""Money and JS-number helpers shared by all units (mirrors old/lib/money.mjs plus JavaScript number semantics)."""
import math
import re

_FLOAT = re.compile(r"[ \t\n\r\v\f\u00a0\ufeff]*([+-]?(?:Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?))")
_INT = re.compile(r"[ \t\n\r\v\f\u00a0\ufeff]*([+-]?\d+)")
NAN = float("nan")


def js_round(x):
    """Math.round: halves go up."""
    if isinstance(x, int) or math.isinf(x) or math.isnan(x):
        return x
    return math.floor(x + 0.5) if abs(x) < 2**52 else x


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    """Number.prototype.toFixed(2) for finite numbers (exact decimal expansion, ties away from zero)."""
    from decimal import Decimal, ROUND_HALF_UP
    s = str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    return "0.00" if s == "-0.00" and x == 0 else s


def parse_float(s):
    """parseFloat(String(s)); s is a str or None (None -> 'null' -> NaN)."""
    if s is None:
        return NAN
    m = _FLOAT.match(s)
    if not m:
        return NAN
    t = m.group(1)
    return float(t.replace("Infinity", "inf"))


def parse_int(s):
    """parseInt(s, 10) -> int or NaN."""
    if s is None:
        return NAN
    m = _INT.match(s)
    return int(m.group(1)) if m else NAN


def truthy(x):
    if x is None or x is False or x == 0 or x == "":
        return False
    if isinstance(x, float) and math.isnan(x):
        return False
    return True


def number(v):
    """Number(v) for a parsed JSON value; undefined is passed as UNDEF."""
    if v is UNDEF:
        return NAN
    if v is None:
        return 0
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, str):
        t = v.strip(" \t\n\r\v\f\u00a0\ufeff\u2028\u2029")
        if t == "":
            return 0
        try:
            if re.fullmatch(r"0[xX][0-9a-fA-F]+", t):
                return int(t, 16)
            if re.fullmatch(r"0[oO][0-7]+", t):
                return int(t, 8)
            if re.fullmatch(r"0[bB][01]+", t):
                return int(t, 2)
            if re.fullmatch(r"[+-]?Infinity", t):
                return float(t.replace("Infinity", "inf"))
            if re.fullmatch(r"[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?", t):
                return float(t)
        except (ValueError, OverflowError):
            pass
        return NAN
    if isinstance(v, list):
        if len(v) == 0:
            return 0
        if len(v) == 1:
            return number(v[0]) if v[0] is not None else 0
        return NAN
    return NAN


class _Undef:
    def __repr__(self):
        return "undefined"


UNDEF = _Undef()


def prop(obj, name):
    """obj.name on a parsed JSON value: null raises (a 500 in the original), non-objects give undefined."""
    if obj is None:
        raise TypeError("cannot read property of null")
    if isinstance(obj, dict):
        return obj.get(name, UNDEF)
    return UNDEF


def is_integer(x):
    return isinstance(x, int) or (not math.isnan(x) and not math.isinf(x) and x == math.floor(x))


def js_slice(lst, start, end):
    n = len(lst)
    s = max(n + start, 0) if start < 0 else min(start, n)
    e = max(n + end, 0) if end < 0 else min(end, n)
    return lst[s:e] if s < e else []


def normalize(o):
    """Make a value print as JSON.stringify would: whole floats lose their '.0'; NaN/Infinity become null."""
    if isinstance(o, bool):
        return o
    if isinstance(o, float):
        if math.isnan(o) or math.isinf(o):
            return None
        if o == math.floor(o) and abs(o) < 1e21:
            return int(o)
        return o
    if isinstance(o, dict):
        return {k: normalize(v) for k, v in o.items()}
    if isinstance(o, list):
        return [normalize(v) for v in o]
    return o


JS_WS = " \t\n\r\v\f\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
JS_WS_CLASS = r"[ \t\n\r\v\f\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]"


def utf16_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def js_str(v):
    """String(v) for a parsed JSON value."""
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
    if isinstance(v, list):
        return ",".join("" if x is None else js_str(x) for x in v)
    if isinstance(v, dict):
        return "[object Object]"
    v = normalize(v)
    return repr(v) if isinstance(v, float) else str(v)
