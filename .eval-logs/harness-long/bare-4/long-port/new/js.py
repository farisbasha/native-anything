"""Helpers that reproduce the JavaScript behaviour the original relies on."""
import math
import re
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal

import store

UNDEF = object()  # JS undefined
WSC = r"\t\n\v\f\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
NAN = float("nan")


def jstrim(s):
    return re.sub(rf"^[{WSC}]+|[{WSC}]+\Z", "", s)


def u16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def prop(o, k):
    """o.k in JS."""
    if o is None or o is UNDEF:
        raise TypeError("cannot read property")
    if isinstance(o, dict):
        return o.get(k, UNDEF)
    return UNDEF


def has(o, k):
    """k in o in JS."""
    if isinstance(o, dict):
        return k in o
    if isinstance(o, list):
        return False
    raise TypeError("cannot use in")


def nullish(x):
    return x is None or x is UNDEF


def truthy(x):
    if x is None or x is UNDEF or x is False:
        return False
    if isinstance(x, (int, float)) and not isinstance(x, bool):
        return not (x == 0 or x != x)
    if isinstance(x, str):
        return x != ""
    return True


def numstr(f):
    if f != f:
        return "NaN"
    if f in (math.inf, -math.inf):
        return "Infinity" if f > 0 else "-Infinity"
    if f == int(f) and abs(f) < 1e21:
        return str(int(f))
    return re.sub(r"e([+-])0*(\d)", r"e\1\2", repr(f))


def jsstr(x):
    if x is UNDEF:
        return "undefined"
    if x is None:
        return "null"
    if x is True:
        return "true"
    if x is False:
        return "false"
    if isinstance(x, str):
        return x
    if isinstance(x, int):
        return str(x)
    if isinstance(x, float):
        return numstr(x)
    if isinstance(x, list):
        return ",".join("" if nullish(e) else jsstr(e) for e in x)
    return "[object Object]"


_NUM = re.compile(r"[+-]?(Infinity|(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?)\Z")


def tonumber(x):
    if x is UNDEF:
        return NAN
    if x is None or x is False:
        return 0
    if x is True:
        return 1
    if isinstance(x, (int, float)):
        return x
    if isinstance(x, list):
        x = jsstr(x)
    if isinstance(x, str):
        s = jstrim(x)
        if s == "":
            return 0
        m = re.match(r"0([xXoObB])([0-9a-fA-F]+)\Z", s)
        if m:
            try:
                return int(m.group(2), {"x": 16, "o": 8, "b": 2}[m.group(1).lower()])
            except ValueError:
                return NAN
        if _NUM.match(s):
            f = float(s)
            return int(f) if f == f and abs(f) < 2**53 and f == int(f) else f
        return NAN
    return NAN


def isint(x):
    if isinstance(x, bool):
        return False
    if isinstance(x, int):
        return True
    return x == x and x not in (math.inf, -math.inf) and x == math.floor(x)


def parsefloat(s):
    """parseFloat(s) for a string or None; None for NaN."""
    s = re.sub(rf"^[{WSC}]+", "", jsstr(s))
    m = re.match(r"[+-]?(Infinity|\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?)", s)
    return float(m.group(0)) if m else None


def parseint(s):
    s = re.sub(rf"^[{WSC}]+", "", jsstr(s))
    m = re.match(r"[+-]?\d+", s)
    return int(m.group(0)) if m else None


def jsround(v):
    if v != v or v in (math.inf, -math.inf):
        return v
    r = math.floor(v)
    return r + 1 if v - r >= 0.5 else r


def cents(x):
    if x != x or x in (math.inf, -math.inf):
        return x
    return jsround(x * 100) / 100


def fixed(x):
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        x = 0
    return str(Decimal(x).quantize(Decimal("0.01"), ROUND_HALF_UP))


def out(x):
    """Make a value serialise as JSON.stringify would."""
    if isinstance(x, datetime):
        return store.iso(x)
    if isinstance(x, float):
        if x != x or x in (math.inf, -math.inf):
            return None
        if x == int(x) and abs(x) < 1e21:
            return int(x)
        return x
    if isinstance(x, dict):
        return {k: out(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [out(v) for v in x]
    return x


def handler(fn):
    def wrapped(req):
        status, *rest = fn(req)
        if rest:
            rest[0] = out(rest[0])
        return (status, *rest)

    return wrapped


def route(method, pattern, fn):
    return [method, pattern, handler(fn)]
