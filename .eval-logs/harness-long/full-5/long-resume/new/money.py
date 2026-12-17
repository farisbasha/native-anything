"""Money and JS-number helpers (old/lib/money.mjs)."""
import math
import re

_WS = " \t\n\r\x0b\x0c\u00a0\u1680\u2028\u2029\u202f\u205f\u3000\ufeff" + "".join(chr(c) for c in range(0x2000, 0x200b))
_DEC = re.compile(r"[+-]?(?:Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)")


def jsnum(x):
    """A float that is a whole number prints as an integer, as JSON.stringify does."""
    if isinstance(x, float) and math.isfinite(x) and x == int(x) and abs(x) < 1e21:
        return int(x)
    if isinstance(x, float) and not math.isfinite(x):
        return None
    return x


def parse_float(s):
    """JS parseFloat of a string (None -> NaN)."""
    if s is None:
        return math.nan
    s = s.lstrip(_WS)
    m = _DEC.match(s)
    if not m:
        return math.nan
    return float(m.group(0).replace("Infinity", "inf"))


def parse_int(s):
    """JS parseInt(s, 10); NaN for no digits."""
    if s is None:
        return math.nan
    m = re.match(r"[+-]?\d+", s.lstrip(_WS), re.ASCII)
    return int(m.group(0)) if m else math.nan


def to_string(v):
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ",".join("" if e is None else to_string(e) for e in v)
    if isinstance(v, dict):
        return "[object Object]"
    return str(jsnum(float(v)))


def to_number(v):
    """JS Number(v) for a parsed JSON value."""
    if v is None:
        return 0.0
    if isinstance(v, bool):
        return 1.0 if v else 0.0
    if isinstance(v, (int, float)):
        try:
            return float(v)
        except OverflowError:
            return math.inf if v > 0 else -math.inf
    if isinstance(v, (list, dict)):
        v = to_string(v)
    s = v.strip(_WS)
    if s == "":
        return 0.0
    m = re.fullmatch(r"0[xX][0-9a-fA-F]+|0[oO][0-7]+|0[bB][01]+", s)
    if m:
        return float(int(s[2:], {"x": 16, "o": 8, "b": 2}[s[1].lower()]))
    if _DEC.fullmatch(s):
        return float(s.replace("Infinity", "inf"))
    return math.nan


def cents(x):
    """Math.round(x * 100) / 100 (a float; NaN stays NaN until norm() prints it as null)."""
    y = x * 100
    if not math.isfinite(y):
        return y
    return math.floor(y + 0.5) / 100


def fixed(x):
    """x.toFixed(2)"""
    from decimal import Decimal, ROUND_HALF_UP

    if isinstance(x, float) and math.isnan(x):
        return "NaN"
    if isinstance(x, float) and math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    d = Decimal(x)
    neg = d < 0
    q = abs(d).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return ("-" if neg and q != 0 else "") + str(q)


# names on Object.prototype: a plain-object lookup with one of these finds something
PROTO_FUNCS = {"constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
               "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__"}


def truthy(v):
    """JS truthiness of a parsed JSON value."""
    if v is None or v is False:
        return False
    if isinstance(v, (int, float)):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


def norm(v):
    """Make a parsed JSON value print as JSON.stringify would."""
    if isinstance(v, bool):
        return v
    if isinstance(v, int):
        return jsnum(float(v)) if abs(v) > 2**53 else v
    if isinstance(v, float):
        return jsnum(v)
    if isinstance(v, list):
        return [norm(e) for e in v]
    if isinstance(v, dict):
        return {k: norm(e) for k, e in v.items()}
    return v


def js_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


JS_SPACE = re.escape(_WS)
