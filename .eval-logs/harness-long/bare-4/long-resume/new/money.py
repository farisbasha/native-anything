"""Money and the JavaScript semantics the original relies on (number formatting, coercions, JSON, sorting)."""
import math
import re
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "UNDEF"


UNDEF = _Undef()


class JsError(Exception):
    """Where the original throws a TypeError (the server answers 500)."""


WSC = r"\t\n\v\f\r \xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
_LEAD = re.compile(f"^[{WSC}]+")
_TRAIL = re.compile(f"[{WSC}]+\\Z")


def js_trim(s):
    return _TRAIL.sub("", _LEAD.sub("", s))


def utf16_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def u16slice(s, a, b=None):
    raw = s.encode("utf-16-le", "surrogatepass")
    n = len(raw) // 2
    units = [raw[i * 2:i * 2 + 2] for i in range(n)]
    a = max(n + a, 0) if a < 0 else min(a, n)
    if b is None:
        b = n
    b = max(n + b, 0) if b < 0 else min(b, n)
    return b"".join(units[a:b]).decode("utf-16-le", "surrogatepass")


def jget(o, key):
    """o.key in JavaScript for a parsed JSON value."""
    if o is None or o is UNDEF:
        raise JsError("cannot read property")
    if isinstance(o, dict):
        return o.get(key, UNDEF)
    return UNDEF


def nullish(v):
    return v is None or v is UNDEF


def truthy(v):
    if v is UNDEF or v is None or v is False:
        return False
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


def num_str(x):
    if isinstance(x, bool):
        return "true" if x else "false"
    if isinstance(x, int):
        if abs(x) < 10 ** 21:
            return str(x)
        x = float(x)
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    t = Decimal(repr(abs(x))).as_tuple()
    digits = "".join(map(str, t.digits)).rstrip("0") or "0"
    stripped = len("".join(map(str, t.digits))) - len(digits)
    n = len(digits) + t.exponent + stripped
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
        out = digits[0] + ("." + digits[1:] if k > 1 else "") + "e" + es
    return sign + out


def js_str(v):
    if v is UNDEF:
        return "undefined"
    if v is None:
        return "null"
    if isinstance(v, str):
        return v
    if isinstance(v, (bool, int, float)):
        return num_str(v)
    if isinstance(v, list):
        return ",".join("" if nullish(x) else js_str(x) for x in v)
    return "[object Object]"


_DEC = re.compile(r"[+-]?(?:Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)\Z")


def js_number(v):
    if v is UNDEF:
        return math.nan
    if v is None:
        return 0
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, (list, dict)):
        if isinstance(v, dict):
            return math.nan
        v = js_str(v)
    s = js_trim(v)
    if s == "":
        return 0
    if re.fullmatch(r"0[xX][0-9a-fA-F]+", s):
        return int(s, 16)
    if re.fullmatch(r"0[oO][0-7]+", s):
        return int(s[2:], 8)
    if re.fullmatch(r"0[bB][01]+", s):
        return int(s[2:], 2)
    if _DEC.match(s):
        return float(s.replace("Infinity", "inf"))
    return math.nan


_PF = re.compile(f"^[{WSC}]*([+-]?(?:Infinity|\\d+\\.?\\d*(?:[eE][+-]?\\d+)?|\\.\\d+(?:[eE][+-]?\\d+)?))")
_PI = re.compile(f"^[{WSC}]*([+-]?\\d+)")


def js_parse_float(v):
    """parseFloat(String(v)); None stands for NaN."""
    m = _PF.match(js_str(v))
    if not m:
        return None
    return float(m.group(1).replace("Infinity", "inf"))


def js_parse_int(v):
    """parseInt(String(v), 10); None stands for NaN."""
    m = _PI.match(js_str(v))
    if not m:
        return None
    n = int(m.group(1))
    return float(m.group(1)) if abs(n) > 2 ** 53 else n


def js_round(x):
    if x != x or x in (math.inf, -math.inf):
        return x
    r = math.floor(x)
    return r + 1 if x - r >= 0.5 else r


def cents(x):
    y = js_round(x * 100)
    return y / 100


def fixed(x):
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if abs(x) >= 1e21:
        return num_str(x)
    if x == 0:
        x = 0.0
    return str(Decimal(x).quantize(Decimal("0.01"), ROUND_HALF_UP)) if x else "0.00"


_ESC = re.compile('["\\\\\x00-\x1f\ud800-\udfff]')
_MAP = {'"': '\\"', "\\": "\\\\", "\b": "\\b", "\f": "\\f", "\n": "\\n", "\r": "\\r", "\t": "\\t"}


def _esc(m):
    c = m.group(0)
    return _MAP.get(c) or "\\u%04x" % ord(c)


def jstr(s):
    return '"' + _ESC.sub(_esc, s) + '"'


def dumps(v):
    """JSON.stringify (compact; undefined members are dropped)."""
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, str):
        return jstr(v)
    if isinstance(v, (int, float)):
        if isinstance(v, float) and (v != v or v in (math.inf, -math.inf)):
            return "null"
        return num_str(v)
    if isinstance(v, datetime):
        from store import iso
        return '"' + iso(v) + '"'
    if isinstance(v, list):
        return "[" + ",".join("null" if x is UNDEF else dumps(x) for x in v) + "]"
    if isinstance(v, dict):
        return "{" + ",".join(jstr(k) + ":" + dumps(x) for k, x in v.items() if x is not UNDEF) + "}"
    raise TypeError(type(v))


def js_sort(a, cmp):
    """Array.prototype.sort as V8 runs it for short arrays (run detection, then binary insertion)."""
    n = len(a)
    if n < 2:
        return a
    run = 2
    desc = cmp(a[1], a[0]) < 0
    prev = a[1]
    for i in range(2, n):
        o = cmp(a[i], prev)
        if desc:
            if o >= 0:
                break
        elif o < 0:
            break
        prev = a[i]
        run += 1
    if desc:
        a[:run] = a[:run][::-1]
    for start in range(run, n):
        left, right, pivot = 0, start, a[start]
        while left < right:
            mid = left + ((right - left) >> 1)
            if cmp(pivot, a[mid]) < 0:
                right = mid
            else:
                left = mid + 1
        a[left + 1:start + 1] = a[left:start]
        a[left] = pivot
    return a
