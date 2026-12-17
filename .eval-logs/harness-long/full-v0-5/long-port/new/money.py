"""Money helpers (old/lib/money.mjs) and JavaScript number helpers shared by all units."""
import math
import re

_FLOAT = re.compile(r"^[ \t\n\r\v\f\u00a0\ufeff]*([+-]?(?:Infinity|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?))")
_INT = re.compile(r"^[ \t\n\r\v\f\u00a0\ufeff]*([+-]?\d+)")


def js_round(x):
    """Math.round: halves go up."""
    if x != x or x in (math.inf, -math.inf):
        return x
    return math.floor(x + 0.5) if abs(x) < 2**52 else x


def cents(x):
    return js_round(x * 100) / 100


def num(x):
    """A float with a whole value is written like JSON.stringify writes it: without '.0'."""
    if isinstance(x, float) and x == x and abs(x) < 1e21 and x == math.floor(x):
        return int(x)
    return x


def parse_float(s):
    """parseFloat(s); None stands for NaN. s None is the string 'null'."""
    m = _FLOAT.match("null" if s is None else s)
    if not m:
        return None
    t = m.group(1)
    return float(t.replace("Infinity", "inf"))


def parse_int(s):
    """parseInt(s, 10); None stands for NaN."""
    m = _INT.match("null" if s is None else s)
    return int(m.group(1)) if m else None


# ---- JavaScript semantics for JSON values (None is JSON null; UNDEF is a missing property) ----
UNDEF = object()
JS_WS = " \t\n\r\v\f\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WS_CLASS = r"[ \t\n\r\v\f\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]"
_DEC = re.compile(r"^[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$")
_RADIX = re.compile(r"^0(?:[xX][0-9a-fA-F]+|[oO][0-7]+|[bB][01]+)$")


def js_trim(s):
    return s.strip(JS_WS)


def js_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def prop(b, k):
    """b[k] of a parsed body; null throws like in JavaScript."""
    if b is None:
        raise TypeError("cannot read properties of null")
    return b.get(k, UNDEF) if isinstance(b, dict) else UNDEF


def js_truthy(v):
    if v is UNDEF or v is None or v is False:
        return False
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return v != 0 and v == v
    if isinstance(v, str):
        return v != ""
    return True


def js_num_str(x):
    if isinstance(x, bool):
        return "true" if x else "false"
    if isinstance(x, int):
        return str(x)
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    r = repr(abs(x))
    mant, _, exp = r.partition("e")
    ip, _, fp = mant.partition(".")
    if fp == "0":
        fp = ""
    digits = (ip + fp).lstrip("0")
    e10 = int(exp or 0) + len(ip) - (len(ip + fp) - len((ip + fp).lstrip("0"))) if ip != "0" else int(exp or 0) - (len(fp) - len(fp.lstrip("0"))) 
    digits = digits.rstrip("0") or "0"
    k, n = len(digits), e10  # value = 0.digits * 10**n
    if k <= n <= 21:
        s = digits + "0" * (n - k)
    elif 0 < n <= 21:
        s = digits[:n] + "." + digits[n:]
    elif -6 < n <= 0:
        s = "0." + "0" * (-n) + digits
    else:
        e = n - 1
        s = digits[0] + ("." + digits[1:] if k > 1 else "") + "e" + ("+" if e >= 0 else "-") + str(abs(e))
    return sign + s


def js_str(v):
    """String(v) for a JSON value."""
    if v is UNDEF:
        return "undefined"
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, (int, float)):
        return js_num_str(v)
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ",".join("" if e is None else js_str(e) for e in v)
    return "[object Object]"


def js_number(v):
    """Number(v) for a JSON value or query string; None stands for NaN."""
    if v is UNDEF:
        return None
    if v is None or v is False:
        return 0.0
    if v is True:
        return 1.0
    if isinstance(v, (int, float)):
        return float(v)
    if isinstance(v, list):
        v = js_str(v)
    if isinstance(v, str):
        s = js_trim(v)
        if s == "":
            return 0.0
        if _RADIX.match(s):
            return float(int(s, 0))
        if s in ("Infinity", "+Infinity"):
            return math.inf
        if s == "-Infinity":
            return -math.inf
        return float(s) if _DEC.match(s) else None
    return None


def norm(v):
    """A JSON value as JavaScript would print it back: whole floats lose their '.0'."""
    if isinstance(v, float):
        return num(v)
    if isinstance(v, list):
        return [norm(e) for e in v]
    if isinstance(v, dict):
        return {k: norm(e) for k, e in v.items()}
    return v


def fixed(x):
    """x.toFixed(2); x is a float (maybe NaN)."""
    from decimal import ROUND_HALF_UP, Decimal

    if x is None or x != x:
        return "NaN"
    if abs(x) >= 1e21 or x in (math.inf, -math.inf):
        return js_num_str(x)
    d = Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    s = format(d, "f")
    return s[1:] if s.startswith("-") and d == 0 else s


def sanitize(v):
    """What JSON.stringify does to numbers: NaN/Infinity become null, whole floats lose '.0'."""
    if isinstance(v, float):
        if v != v or v in (math.inf, -math.inf):
            return None
        return num(v)
    if isinstance(v, list):
        return [sanitize(e) for e in v]
    if isinstance(v, dict):
        return {k: sanitize(e) for k, e in v.items()}
    return v
