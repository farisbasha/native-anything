"""Money helpers (old/lib/money.mjs) plus the JavaScript semantics the original relies on."""
import math
import re
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "undefined"


U = _Undef()  # JavaScript undefined

WS = "\t\n\x0b\x0c\r \xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WS_CHARS = "\t\n\x0b\x0c\r \xa0\u1680\u2028\u2029\u202f\u205f\u3000\ufeff" + "".join(chr(c) for c in range(0x2000, 0x200B))
PROTO_NAMES = {
    "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
    "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__", "__proto__",
}


def js_trim(s):
    return s.strip(WS_CHARS)


def js_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def num_str(x):
    """Number -> string as JavaScript prints it."""
    if isinstance(x, int):
        if abs(x) <= 2**53:
            return str(x)
        x = float(x)
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    r = repr(abs(x))
    exp = 0
    if "e" in r:
        r, e = r.split("e")
        exp = int(e)
    if "." in r:
        a, b = r.split(".")
    else:
        a, b = r, ""
    digits = a + b
    n = len(a) + exp
    stripped = digits.lstrip("0")
    n -= len(digits) - len(stripped)
    digits = stripped.rstrip("0")
    k = len(digits)
    if k <= n <= 21:
        out = digits + "0" * (n - k)
    elif 0 < n <= 21:
        out = digits[:n] + "." + digits[n:]
    elif -6 < n <= 0:
        out = "0." + "0" * (-n) + digits
    else:
        e = n - 1
        es = ("+" if e >= 0 else "-") + str(abs(e))
        out = digits + "e" + es if k == 1 else digits[0] + "." + digits[1:] + "e" + es
    return sign + out


def js_str(v):
    """String(v)"""
    if v is U:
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
        return ",".join("" if x is None or x is U else js_str(x) for x in v)
    if isinstance(v, datetime):
        return v.isoformat()
    return "[object Object]"


_DEC = re.compile(r"^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$")


def _str_number(s):
    s = js_trim(s)
    if s == "":
        return 0
    if s in ("Infinity", "+Infinity"):
        return math.inf
    if s == "-Infinity":
        return -math.inf
    m = re.match(r"^0([xXoObB])([0-9a-fA-F]+)$", s)
    if m:
        base = {"x": 16, "o": 8, "b": 2}[m.group(1).lower()]
        try:
            return float(int(m.group(2), base))
        except ValueError:
            return math.nan
    if _DEC.match(s):
        return float(s)
    return math.nan


def js_number(v):
    """Number(v)"""
    if v is U:
        return math.nan
    if v is None:
        return 0
    if isinstance(v, bool):
        return 1 if v else 0
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, str):
        return _str_number(v)
    if isinstance(v, list):
        return _str_number(js_str(v))
    return math.nan


def truthy(v):
    if v is U or v is None or v is False:
        return False
    if isinstance(v, (int, float)):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


def parse_float(s):
    """parseFloat(s) for s a str or None"""
    if s is None:
        return math.nan
    m = re.match(r"^[" + WS + r"]*([+-]?(?:Infinity|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?))", s)
    return float(m.group(1)) if m else math.nan


def parse_int(s):
    """parseInt(s, 10) for s a str or None; NaN when there are no digits"""
    if s is None:
        return math.nan
    m = re.match(r"^[" + WS + r"]*([+-]?\d+)", s)
    return int(m.group(1)) if m else math.nan


def get(obj, key):
    """obj.key"""
    if isinstance(obj, dict):
        return obj.get(key, U)
    if obj is None or obj is U:
        raise TypeError("cannot read properties of null")
    return U


def has(obj, key):
    """key in obj"""
    if isinstance(obj, dict):
        return key in obj
    if isinstance(obj, list):
        return False
    raise TypeError("cannot use 'in'")


def js_round(x):
    if x != x or x in (math.inf, -math.inf):
        return x
    r = math.floor(x)
    return r + 1 if x - r >= 0.5 else r


def cents(x):
    if x != x or x in (math.inf, -math.inf):
        return x
    return float(js_round(x * 100)) / 100.0


def fixed(x):
    """x.toFixed(2)"""
    if isinstance(x, int):
        x = float(x)
    if x != x:
        return "NaN"
    if abs(x) >= 1e21 or x in (math.inf, -math.inf):
        return num_str(x)
    if x < 0:
        return "-" + fixed(-x)
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


_IDX = re.compile(r"^(0|[1-9]\d*)$")


def _key_order(d):
    idx = sorted((k for k in d if _IDX.match(k) and int(k) < 2**32 - 1), key=int)
    return idx + [k for k in d if not (_IDX.match(k) and int(k) < 2**32 - 1)]


def dumps(v):
    """JSON.stringify"""
    import json

    from store import iso

    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, str):
        return json.dumps(v, ensure_ascii=False)
    if isinstance(v, (int, float)):
        if isinstance(v, float) and (v != v or v in (math.inf, -math.inf)):
            return "null"
        return num_str(v)
    if isinstance(v, datetime):
        return '"' + iso(v) + '"'
    if isinstance(v, list):
        return "[" + ",".join("null" if x is U else dumps(x) for x in v) + "]"
    if isinstance(v, dict):
        return "{" + ",".join(json.dumps(k, ensure_ascii=False) + ":" + dumps(v[k]) for k in _key_order(v) if v[k] is not U) + "}"
    raise TypeError("cannot serialize")
