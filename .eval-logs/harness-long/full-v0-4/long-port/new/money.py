"""Money helpers (old/lib/money.mjs) and the JavaScript semantics the port has to reproduce."""
import math
import re
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal
from functools import cmp_to_key  # noqa: F401  (used by units)

WS = "\t\n\x0b\x0c\r \xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
NAN = float("nan")
PROTO = {"constructor", "toString", "valueOf", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable",
         "toLocaleString", "__proto__", "__defineGetter__", "__defineSetter__", "__lookupGetter__",
         "__lookupSetter__"}


def js_round(x):
    """Math.round"""
    if x != x or x in (math.inf, -math.inf):
        return x
    f = math.floor(x)
    return f + 1 if x - f >= 0.5 else f


def cents(x):
    """Math.round(x * 100) / 100"""
    return js_round(x * 100) / 100


def fixed(x):
    """x.toFixed(2)"""
    if x != x:
        return "NaN"
    if abs(x) >= 1e21:
        return js_num_str(x)
    if x == 0:
        return "0.00"
    s = "-" if x < 0 else ""
    return s + str(Decimal(abs(x)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def js_num_str(x):
    """String(number)"""
    if isinstance(x, int):
        x = float(x)
    if x != x:
        return "NaN"
    if x == math.inf:
        return "Infinity"
    if x == -math.inf:
        return "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    t = Decimal(repr(abs(x))).as_tuple()
    digits = "".join(map(str, t.digits))
    exp = t.exponent
    stripped = digits.rstrip("0")
    exp += len(digits) - len(stripped)
    digits = stripped or "0"
    k = len(digits)
    n = k + exp
    if k <= n <= 21:
        out = digits + "0" * (n - k)
    elif 0 < n <= 21:
        out = digits[:n] + "." + digits[n:]
    elif -6 < n <= 0:
        out = "0." + "0" * (-n) + digits
    else:
        e = n - 1
        out = digits[0] + ("." + digits[1:] if k > 1 else "") + "e" + ("+" if e >= 0 else "-") + str(abs(e))
    return sign + out


def js_tostring(v):
    if isinstance(v, str):
        return v
    if v is True:
        return "true"
    if v is False:
        return "false"
    if v is None:
        return "null"
    if isinstance(v, (int, float)):
        return js_num_str(v)
    if isinstance(v, list):
        return ",".join("" if x is None else js_tostring(x) for x in v)
    if isinstance(v, datetime):
        return v.isoformat()
    return "[object Object]"


def js_trim(s):
    return s.strip(WS.replace("\u2000-\u200a", "".join(chr(c) for c in range(0x2000, 0x200B))))


def js_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def js_number(v):
    """Number(v)"""
    if v is None:
        return 0.0
    if isinstance(v, bool):
        return 1.0 if v else 0.0
    if isinstance(v, (int, float)):
        return float(v)
    if isinstance(v, (list, dict)):
        return NAN if isinstance(v, dict) else js_number(js_tostring(v))
    s = js_trim(v)
    if s == "":
        return 0.0
    if re.fullmatch(r"0[xX][0-9a-fA-F]+", s):
        return float(int(s, 16))
    if re.fullmatch(r"0[oO][0-7]+", s):
        return float(int(s[2:], 8))
    if re.fullmatch(r"0[bB][01]+", s):
        return float(int(s[2:], 2))
    m = re.fullmatch(r"([+-]?)(?:(Infinity)|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)", s, re.ASCII)
    if not m:
        return NAN
    if m.group(2):
        return -math.inf if m.group(1) == "-" else math.inf
    return float(s)


def js_parse_float(v):
    s = js_tostring(v)
    m = re.match("[" + WS + r"]*([+-]?)(?:(Infinity)|((?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?))", s, re.ASCII)
    if not m:
        return NAN
    if m.group(2):
        return -math.inf if m.group(1) == "-" else math.inf
    return float(m.group(1) + m.group(3))


def js_parse_int(v):
    s = js_tostring(v)
    m = re.match("[" + WS + r"]*([+-]?\d+)", s, re.ASCII)
    return int(m.group(1)) if m else NAN


def truthy(v):
    if v is None or v is False:
        return False
    if isinstance(v, (int, float)):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


def prop(b, k):
    """b.k for a parsed JSON body: undefined (None) when absent, TypeError on null."""
    if b is None:
        raise TypeError("null")
    return b.get(k) if isinstance(b, dict) else None


def has(b, k):
    """k in b"""
    if isinstance(b, dict):
        return k in b
    if isinstance(b, list):
        return False
    raise TypeError("in")


def _key_order(keys):
    idx = [k for k in keys if re.fullmatch(r"0|[1-9][0-9]*", k) and int(k) < 4294967295]
    idx.sort(key=int)
    return idx + [k for k in keys if k not in set(idx)]


def js_dumps(v):
    """JSON.stringify"""
    import json
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, int):
        return js_num_str(v) if abs(v) > 2**53 else str(v)
    if isinstance(v, float):
        return "null" if v != v or v in (math.inf, -math.inf) else js_num_str(v)
    if isinstance(v, str):
        return json.dumps(v, ensure_ascii=False)
    if isinstance(v, datetime):
        return '"' + v.strftime("%Y-%m-%dT%H:%M:%S.") + f"{v.microsecond // 1000:03d}Z" + '"'
    if isinstance(v, list):
        return "[" + ",".join(js_dumps(x) for x in v) + "]"
    return "{" + ",".join(json.dumps(k, ensure_ascii=False) + ":" + js_dumps(v[k]) for k in _key_order(list(v))) + "}"
