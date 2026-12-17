"""Money helpers (old/lib/money.mjs) plus JavaScript number semantics the port needs everywhere."""
import math
import re

_DEC = re.compile(r"^[+-]?(?:Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)$")
_WS = " \t\n\r\v\f\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"


def _tofloat(s):
    try:
        return float(s.replace("Infinity", "inf"))
    except (ValueError, OverflowError):
        return math.nan


def js_round(x):
    """Math.round: halves go up."""
    if isinstance(x, int) or math.isnan(x) or math.isinf(x):
        return x
    if abs(x) >= 2**52:
        return x
    r = math.floor(x)
    return r + 1 if x - r >= 0.5 else r


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    """Number.prototype.toFixed(2)."""
    from decimal import ROUND_HALF_UP, Decimal
    if isinstance(x, float):
        if math.isnan(x):
            return "NaN"
        if math.isinf(x):
            return "Infinity" if x > 0 else "-Infinity"
    if abs(x) >= 1e21:
        return js_num_str(x)
    neg = x < 0
    d = Decimal(abs(x)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return ("-" if neg else "") + format(d, "f")


def jdiv(a, b):
    """a / b with JavaScript's results for a zero divisor."""
    if b == 0:
        if a == 0 or (isinstance(a, float) and math.isnan(a)):
            return math.nan
        neg = (a < 0) != (math.copysign(1, b) < 0)
        return -math.inf if neg else math.inf
    return a / b


def js_number(v):
    """Number(v) for a JSON value (None stands for both undefined and null: pass undef=True via JS_UNDEF)."""
    if v is JS_UNDEF:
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
        m = re.match(r"^0([xXoObB])([0-9a-fA-F]+)$", s)
        if m:
            base = {"x": 16, "o": 8, "b": 2}[m.group(1).lower()]
            try:
                return int(m.group(2), base)
            except ValueError:
                return math.nan
        if _DEC.match(s):
            return _tofloat(s)
        return math.nan
    if isinstance(v, list):
        if len(v) == 0:
            return 0
        if len(v) == 1:
            return js_number(js_tostring_item(v[0]))
        return math.nan
    return math.nan


def js_tostring_item(v):
    if v is None:
        return ""
    if isinstance(v, str):
        return v
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return js_num_str(v)
    if isinstance(v, list):
        return ",".join(js_tostring_item(x) for x in v)
    return "[object Object]"


class _Undef:
    def __repr__(self):
        return "undefined"


JS_UNDEF = _Undef()


def is_integer(x):
    if isinstance(x, int):
        return True
    return math.isfinite(x) and x == math.floor(x)


def js_num_str(x):
    """Number -> string as JavaScript prints it."""
    if isinstance(x, bool):
        return "true" if x else "false"
    if isinstance(x, int):
        x = float(x) if abs(x) >= 2**53 else x
        if isinstance(x, int):
            return str(x)
    if math.isnan(x):
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    r = repr(x)
    sign = "-" if r.startswith("-") else ""
    r = r.lstrip("-")
    if "e" in r:
        mant, exp = r.split("e")
        e = int(exp)
    else:
        mant, e = r, 0
    if "." in mant:
        ip, fp = mant.split(".")
    else:
        ip, fp = mant, ""
    digits = (ip + fp).lstrip("0")
    # decimal point position relative to start of `digits`
    lead = len(ip + fp) - len((ip + fp).lstrip("0"))
    n = len(ip) + e - lead
    digits = digits.rstrip("0") or "0"
    k = len(digits)
    if k <= n <= 21:
        out = digits + "0" * (n - k)
    elif 0 < n <= 21:
        out = digits[:n] + "." + digits[n:]
    elif -6 < n <= 0:
        out = "0." + "0" * (-n) + digits
    else:
        ee = n - 1
        es = ("+" if ee >= 0 else "-") + str(abs(ee))
        out = digits[0] + ("." + digits[1:] if k > 1 else "") + "e" + es
    return sign + out


_PF = re.compile(r"^[+-]?(?:Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)")
_PI = re.compile(r"^[+-]?\d+")


def parse_float(s):
    if s is None:
        return math.nan
    m = _PF.match(s.lstrip(_WS))
    return _tofloat(m.group(0)) if m else math.nan


def parse_int(s):
    """parseInt(s, 10); returns int, or nan."""
    if s is None:
        return math.nan
    m = _PI.match(s.lstrip(_WS))
    if not m:
        return math.nan
    n = int(m.group(0))
    return n if abs(n) < 2**53 else float(n)


def js_dumps(v):
    """JSON.stringify."""
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, (int, float)):
        return "null" if isinstance(v, float) and not math.isfinite(v) else js_num_str(v)
    if isinstance(v, str):
        import json
        out = json.dumps(v, ensure_ascii=False)
        return re.sub("[\ud800-\udfff]", lambda m: "\\u%04x" % ord(m.group(0)), out)
    if isinstance(v, (list, tuple)):
        return "[" + ",".join(js_dumps(x) for x in v) + "]"
    if isinstance(v, dict):
        return "{" + ",".join(js_dumps(str(k)) + ":" + js_dumps(x) for k, x in v.items() if x is not JS_UNDEF) + "}"
    if hasattr(v, "strftime"):
        return js_dumps(v.strftime("%Y-%m-%dT%H:%M:%S.") + "%03dZ" % (v.microsecond // 1000))
    raise TypeError(type(v))


def js_truthy(v):
    if v is JS_UNDEF or v is None or v is False:
        return False
    if isinstance(v, (int, float)):
        return not (v == 0 or (isinstance(v, float) and math.isnan(v)))
    if isinstance(v, str):
        return v != ""
    return True


def js_tostring(v):
    """String(v) for a JSON value (or JS_UNDEF)."""
    if v is JS_UNDEF:
        return "undefined"
    if v is None:
        return "null"
    return js_tostring_item(v)


def len16(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def js_trim(s):
    return s.strip(_WS)
