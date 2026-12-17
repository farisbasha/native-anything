"""Money helpers (old/lib/money.mjs) and the JavaScript semantics the original leans on (Number(), parseInt,
parseFloat, JSON.stringify of numbers and dates, Array.prototype.slice)."""
import json
import math
import re
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal


def cents(x):
    """Math.round(x * 100) / 100"""
    v = x * 100
    if math.isnan(v) or math.isinf(v):
        return v / 100
    if abs(v) >= 2**52:
        return v / 100
    r = math.floor(v)
    r = r + 1 if v - r >= 0.5 else r
    return (-0.0 if (r == 0 and (v < 0 or math.copysign(1, v) < 0)) else r) / 100


def fixed(x):
    """x.toFixed(2)"""
    if math.isnan(x):
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if abs(x) >= 1e21:
        return js_num_str(x)
    s = str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    if s.startswith("-") and float(s) == 0 and x == 0:
        s = s[1:]
    return s


_WS = "\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
_DEC = r"(?:[+-]?(?:Infinity|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?))"


def js_num_str(x):
    """Number.prototype.toString for a float or int."""
    if isinstance(x, bool):
        return "true" if x else "false"
    if isinstance(x, int):
        x = float(x)
    if math.isnan(x):
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    a = abs(x)
    if x == int(x) and a < 1e21:
        return str(int(x))
    r = repr(x)
    if "e" in r or "E" in r:
        mant, exp = r.split("e")
        e = int(exp)
        if -7 < e < 0 or (e < 0 and False):
            return str(format(Decimal(r), "f"))
        if mant.endswith(".0"):
            mant = mant[:-2]
        return f"{mant}e{'+' if e > 0 else '-'}{abs(e)}"
    if a < 1e-6:
        d = Decimal(r)
        sign, digits, exp = d.as_tuple()
        ds = "".join(map(str, digits)).rstrip("0") or "0"
        e10 = exp + len("".join(map(str, digits))) - 1
        m = ds[0] + ("." + ds[1:] if len(ds) > 1 else "")
        return ("-" if sign else "") + f"{m}e-{abs(e10)}"
    return r


def js_str(v):
    """String(v) for a JSON value."""
    if v is UNDEF:
        return "undefined"
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return js_num_str(v)
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ",".join("" if e is None else js_str(e) for e in v)
    return "[object Object]"


def js_number(v):
    """Number(v) for a JSON value (undefined is passed as the UNDEF marker)."""
    if v is UNDEF:
        return math.nan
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
        v = js_str(v)
    s = v.strip(_WS)
    if s == "":
        return 0.0
    m = re.fullmatch(r"0[xX]([0-9a-fA-F]+)|0[bB]([01]+)|0[oO]([0-7]+)", s)
    if m:
        base = 16 if m.group(1) else 2 if m.group(2) else 8
        try:
            return float(int(m.group(1) or m.group(2) or m.group(3), base))
        except OverflowError:
            return math.inf
    if re.fullmatch(_DEC, s, re.ASCII):
        return _tofloat(s)
    return math.nan


def _tofloat(s):
    if s.endswith("Infinity"):
        return -math.inf if s.startswith("-") else math.inf
    return float(s)


class _Undef:
    def __repr__(self):
        return "undefined"


UNDEF = _Undef()


def get(body, key):
    """body[key] where a missing key is undefined; null/undefined bodies throw like JS."""
    if body is None or body is UNDEF:
        raise TypeError("cannot read properties of null")
    if isinstance(body, dict):
        return body.get(key, UNDEF)
    return UNDEF


def parse_float(s):
    """parseFloat(s); s is a str or None."""
    s = js_str(s).lstrip(_WS)
    m = re.match(_DEC, s, re.ASCII)
    return _tofloat(m.group(0)) if m else math.nan


def parse_int(s, radix=10):
    """parseInt(s, 10) -> float (NaN when not a number)."""
    s = js_str(s).lstrip(_WS)
    m = re.match(r"[+-]?\d+", s, re.ASCII)
    if not m:
        return math.nan
    try:
        return float(int(m.group(0)))
    except OverflowError:
        return -math.inf if m.group(0).startswith("-") else math.inf


def truthy(x):
    if isinstance(x, float) and math.isnan(x):
        return False
    return bool(x)


def js_ceil(x):
    if math.isnan(x) or math.isinf(x):
        return x
    return math.ceil(x)


def js_slice(lst, start, end):
    """lst.slice(start, end) with float/int arguments."""
    n = len(lst)

    def rel(v):
        if isinstance(v, float):
            if math.isnan(v):
                return 0
            if math.isinf(v):
                return 0 if v < 0 else n
            v = int(v)
        return max(n + v, 0) if v < 0 else min(v, n)

    s, e = rel(start), rel(end)
    return lst[s:e] if s < e else []


def _norm(o):
    if isinstance(o, bool) or o is None or isinstance(o, str):
        return o
    if isinstance(o, float):
        return _Raw(js_num_str(o)) if (math.isfinite(o)) else None
    if isinstance(o, int):
        return o
    if isinstance(o, dict):
        return {k: _norm(v) for k, v in o.items() if v is not UNDEF}
    if isinstance(o, (list, tuple)):
        return [None if v is UNDEF else _norm(v) for v in o]
    if isinstance(o, datetime):
        return o.strftime("%Y-%m-%dT%H:%M:%S.") + f"{o.microsecond // 1000:03d}Z"
    return o


class _Raw:
    def __init__(self, s):
        self.s = s


def dumps(o):
    """JSON.stringify"""
    marker = {}

    def conv(x):
        if isinstance(x, _Raw):
            k = f"\x00{len(marker)}\x00"
            marker[k] = x.s
            return k
        if isinstance(x, dict):
            return {k: conv(v) for k, v in x.items()}
        if isinstance(x, list):
            return [conv(v) for v in x]
        return x

    out = json.dumps(conv(_norm(o)), ensure_ascii=False, separators=(",", ":"))
    for k, v in marker.items():
        out = out.replace(json.dumps(k, ensure_ascii=False), v, 1)
    return re.sub("[\ud800-\udfff]", lambda m: "\\u%04x" % ord(m.group(0)), out)


def js_truthy(v):
    if v is UNDEF or v is None:
        return False
    if isinstance(v, float):
        return not (v == 0 or math.isnan(v))
    if isinstance(v, (list, dict)):
        return True
    return bool(v)


def js_len(s):
    """String.prototype.length (UTF-16 code units)."""
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def js_round(v):
    """Math.round"""
    if math.isnan(v) or math.isinf(v) or abs(v) >= 2**52:
        return v
    r = math.floor(v)
    r = r + 1 if v - r >= 0.5 else r
    return -0.0 if (r == 0 and (v < 0 or math.copysign(1, v) < 0)) else r


def js_div(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        if a == 0 or (isinstance(a, float) and math.isnan(a)):
            return math.nan
        neg = (a < 0) != (math.copysign(1, b) < 0)
        return -math.inf if neg else math.inf


def str_slice(s, a, b):
    """s.slice(a, b) on UTF-16 code units (a, b >= 0)."""
    u = s.encode("utf-16-le", "surrogatepass")
    return u[2 * a:2 * b].decode("utf-16-le", "surrogatepass")
