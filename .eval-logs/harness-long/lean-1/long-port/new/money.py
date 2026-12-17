"""Money and the JavaScript semantics the original relies on (numbers, strings, JSON.stringify, Array.sort)."""
import math
import re
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "UNDEF"


UNDEF = _Undef()

WS = "\t\n\x0b\x0c\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WSC = re.escape(WS)
PROTO_NAMES = {"constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString",
               "valueOf", "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__", "__proto__"}


def js_round(x):
    if isinstance(x, int):
        return x
    if math.isnan(x) or math.isinf(x):
        return x
    r = math.floor(x)
    return r + 1 if x - r >= 0.5 else r


def cents(x):
    if isinstance(x, float) and (math.isnan(x) or math.isinf(x)):
        return x
    return js_round(x * 100) / 100


def fixed(x):
    if isinstance(x, float):
        if math.isnan(x):
            return "NaN"
        if math.isinf(x):
            return "Infinity" if x > 0 else "-Infinity"
    if abs(x) >= 1e21:
        return numstr(x)
    if x == 0:
        return "0.00"
    d = Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return f"{d:f}"


def numstr(x):
    if isinstance(x, bool):
        return "true" if x else "false"
    if isinstance(x, int):
        if abs(x) < 10**21:
            return str(x)
        x = float(x)
    if math.isnan(x):
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    t = Decimal(repr(abs(x))).as_tuple()
    digits = "".join(map(str, t.digits)).lstrip("0")
    exp = t.exponent + len(t.digits) - len(digits) if False else t.exponent
    digits_all = "".join(map(str, t.digits))
    stripped = digits_all.rstrip("0")
    exp += len(digits_all) - len(stripped)
    digits = stripped.lstrip("0") or "0"
    n = len(digits)
    k = n + exp
    if n <= k <= 21:
        s = digits + "0" * (k - n)
    elif 0 < k <= 21:
        s = digits[:k] + "." + digits[k:]
    elif -6 < k <= 0:
        s = "0." + "0" * (-k) + digits
    else:
        e = k - 1
        es = ("+" if e >= 0 else "-") + str(abs(e))
        s = digits + "e" + es if n == 1 else digits[0] + "." + digits[1:] + "e" + es
    return sign + s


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
        return numstr(v)
    if isinstance(v, list):
        return ",".join("" if (e is None or e is UNDEF) else js_str(e) for e in v)
    return "[object Object]"


_NUM = re.compile(r"^[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$")


def js_number(v):
    if v is UNDEF:
        return math.nan
    if v is None:
        return 0
    if isinstance(v, bool):
        return 1 if v else 0
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, list):
        v = js_str(v)
    if isinstance(v, str):
        s = v.strip(WS)
        if s == "":
            return 0
        if s in ("Infinity", "+Infinity"):
            return math.inf
        if s == "-Infinity":
            return -math.inf
        m = re.match(r"^0([xXoObB])([0-9a-fA-F]+)$", s)
        if m:
            try:
                return int(m.group(2), {"x": 16, "o": 8, "b": 2}[m.group(1).lower()])
            except ValueError:
                return math.nan
        if _NUM.match(s):
            return float(s)
        return math.nan
    return math.nan


def is_integer(x):
    if isinstance(x, int):
        return True
    return math.isfinite(x) and x == math.floor(x)


def truthy(v):
    if v is None or v is UNDEF or v is False or v == "" and isinstance(v, str):
        return False
    if isinstance(v, bool):
        return True
    if isinstance(v, (int, float)):
        return not (v == 0 or (isinstance(v, float) and math.isnan(v)))
    return True


def parse_float(s):
    if s is None:
        return math.nan
    m = re.match(r"^[" + WSC + r"]*([+-]?(?:Infinity|(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?))", s)
    if not m:
        return math.nan
    t = m.group(1)
    if t.endswith("Infinity"):
        return -math.inf if t[0] == "-" else math.inf
    return float(t)


def parse_int(s):
    """parseInt(s, 10): an int, or nan."""
    if s is None:
        return math.nan
    m = re.match(r"^[" + WSC + r"]*([+-]?[0-9]+)", s)
    return int(m.group(1)) if m else math.nan


def getp(obj, key):
    """obj.key in JS: raises on null, undefined for things without that property."""
    if obj is None or obj is UNDEF:
        raise TypeError("cannot read properties of null")
    if isinstance(obj, dict):
        return obj.get(key, UNDEF)
    return UNDEF


def has(obj, key):
    """key in obj."""
    if isinstance(obj, dict):
        return key in obj
    if isinstance(obj, list):
        return False
    raise TypeError("cannot use 'in'")


def utf16_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def u16(s):
    return s.encode("utf-16-le", "surrogatepass")


def u16slice(s, a, b=None):
    units = u16(s)
    return units[2 * a:None if b is None else 2 * b].decode("utf-16-le", "surrogatepass")


def v8sort(a, cmp):
    """Array.prototype.sort as V8 runs it for short arrays (binary insertion after the first run); in place."""
    n = len(a)
    if n < 2:
        return a
    run = 2
    if cmp(a[1], a[0]) < 0:
        prev = a[1]
        while run < n:
            cur = a[run]
            if cmp(cur, prev) >= 0:
                break
            prev = cur
            run += 1
        a[0:run] = a[0:run][::-1]
    else:
        prev = a[1]
        while run < n:
            cur = a[run]
            if cmp(cur, prev) < 0:
                break
            prev = cur
            run += 1
    for start in range(run, n):
        left, right, pivot = 0, start, a[start]
        while left < right:
            mid = left + ((right - left) >> 1)
            if cmp(pivot, a[mid]) < 0:
                right = mid
            else:
                left = mid + 1
        for p in range(start, left, -1):
            a[p] = a[p - 1]
        a[left] = pivot
    return a


def _qs(s):
    out = json_str(s)
    return out


_SURR = re.compile("[\ud800-\udfff]")


def json_str(s):
    import json
    return _SURR.sub(lambda m: "\\u%04x" % ord(m.group()), json.dumps(s, ensure_ascii=False))


def dumps(v):
    """JSON.stringify."""
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, str):
        return json_str(v)
    if isinstance(v, (int, float)):
        if isinstance(v, float) and not math.isfinite(v):
            return "null"
        return numstr(v)
    if isinstance(v, datetime):
        return '"' + v.strftime("%Y-%m-%dT%H:%M:%S.") + f"{v.microsecond // 1000:03d}Z" + '"'
    if isinstance(v, list):
        return "[" + ",".join("null" if e is UNDEF else dumps(e) for e in v) + "]"
    if isinstance(v, dict):
        return "{" + ",".join(json_str(k) + ":" + dumps(e) for k, e in v.items() if e is not UNDEF) + "}"
    return "null"
