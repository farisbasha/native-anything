"""Money helpers (old/lib/money.mjs) plus the JavaScript semantics the original relies on (numbers, strings, JSON)."""
import math
import re
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "undefined"


UNDEF = _Undef()  # JS undefined: a missing property; JSON.stringify leaves such keys out

WS = "\t\n\x0b\x0c\r \xa0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WSC = re.escape(WS)
MAXSAFE = 2**53
NAN = float("nan")


def js_round(x):
    if isinstance(x, int) or math.isnan(x) or math.isinf(x):
        return x
    r = math.floor(x)
    return float(r + 1 if x - r >= 0.5 else r)


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    x = float(x)
    if math.isnan(x):
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if abs(x) >= 1e21:
        return js_num(x)
    if x == 0:
        x = 0.0
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def js_num(x):
    """Number -> string, as JavaScript prints it."""
    if isinstance(x, int):
        if abs(x) < MAXSAFE:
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
    digits = "".join(map(str, t.digits)).rstrip("0") or "0"
    exp = t.exponent + len("".join(map(str, t.digits)))  # value = 0.digits * 10^exp
    k, n = len(digits), exp
    if k <= n <= 21:
        s = digits + "0" * (n - k)
    elif 0 < n <= 21:
        s = digits[:n] + "." + digits[n:]
    elif -6 < n <= 0:
        s = "0." + "0" * (-n) + digits
    else:
        e = n - 1
        es = ("+" if e >= 0 else "-") + str(abs(e))
        s = digits[0] + ("." + digits[1:] if k > 1 else "") + "e" + es
    return sign + s


def norm_int(n):
    """Python int from a parse -> what a JS double would hold."""
    return n if abs(n) < MAXSAFE else float(n)


def js_str(v):
    """String(v)"""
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
        return js_num(v)
    if isinstance(v, list):
        return ",".join("" if (x is None or x is UNDEF) else js_str(x) for x in v)
    return "[object Object]"


_NUM_RE = re.compile(r"^[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$")


def js_number(v):
    """Number(v)"""
    if v is UNDEF:
        return NAN
    if v is None or v is False:
        return 0
    if v is True:
        return 1
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, (list, dict)):
        v = js_str(v)
    s = v.strip(WS)
    if s == "":
        return 0
    if re.match(r"^0[xX][0-9a-fA-F]+$", s):
        return norm_int(int(s[2:], 16))
    if re.match(r"^0[oO][0-7]+$", s):
        return norm_int(int(s[2:], 8))
    if re.match(r"^0[bB][01]+$", s):
        return norm_int(int(s[2:], 2))
    if s in ("Infinity", "+Infinity"):
        return math.inf
    if s == "-Infinity":
        return -math.inf
    if _NUM_RE.match(s):
        return float(s)
    return NAN


def parse_int(v):
    """parseInt(String(v), 10); NaN when there are no digits"""
    s = js_str(v).lstrip(WS)
    m = re.match(r"^[+-]?[0-9]+", s)
    if not m:
        return NAN
    return norm_int(int(m.group(0)))


def parse_float(v):
    s = js_str(v).lstrip(WS)
    m = re.match(r"^([+-]?)(?:(Infinity)|((?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?))", s)
    if not m:
        return NAN
    if m.group(2):
        return -math.inf if m.group(1) == "-" else math.inf
    return float(m.group(1) + m.group(3))


def truthy(v):
    if v is UNDEF or v is None or v is False or v == "":
        return False
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return not (v == 0 or (isinstance(v, float) and math.isnan(v)))
    return True


def num_or_int(x):
    return x


def prop(obj, key):
    """obj.key: TypeError on null (-> 500), undefined for anything that has no such property"""
    if obj is None:
        raise TypeError("null")
    if isinstance(obj, dict):
        return obj.get(key, UNDEF)
    return UNDEF


def u16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def u16slice(s, a, b=None):
    """s.slice(a, b) on UTF-16 code units"""
    raw = s.encode("utf-16-le", "surrogatepass")
    units = len(raw) // 2
    b = units if b is None else b
    return raw[2 * a : 2 * b].decode("utf-16-le", "surrogatepass") if a < b else ""


def u16key(s):
    return s.encode("utf-16-be", "surrogatepass")


def js_slice(lst, start, end):
    n = len(lst)

    def rel(x):
        if isinstance(x, float):
            if math.isnan(x):
                return 0
            if math.isinf(x):
                return n if x > 0 else 0
            x = int(x)
        return max(n + x, 0) if x < 0 else min(x, n)

    return lst[rel(start) : rel(end)]


def v8_sort(a, cmp):
    """Array.prototype.sort as V8 does it for fewer than 64 elements (binary insertion sort after the first run)."""
    a = list(a)
    n = len(a)
    if n < 2:
        return a
    run = 2
    desc = cmp(a[1], a[0]) < 0
    prev = a[1]
    i = 2
    while i < n:
        order = cmp(a[i], prev)
        if desc:
            if order >= 0:
                break
        elif order < 0:
            break
        prev = a[i]
        run += 1
        i += 1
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
        a[left + 1 : start + 1] = a[left:start]
        a[left] = pivot
    return a


def _qs(s):
    out = ['"']
    for ch in s:
        o = ord(ch)
        if ch == '"':
            out.append('\\"')
        elif ch == "\\":
            out.append("\\\\")
        elif ch == "\n":
            out.append("\\n")
        elif ch == "\r":
            out.append("\\r")
        elif ch == "\t":
            out.append("\\t")
        elif ch == "\b":
            out.append("\\b")
        elif ch == "\f":
            out.append("\\f")
        elif o < 0x20 or 0xD800 <= o <= 0xDFFF:
            out.append("\\u%04x" % o)
        else:
            out.append(ch)
    out.append('"')
    return "".join(out)


def dumps(v):
    """JSON.stringify"""
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, str):
        return _qs(v)
    if isinstance(v, (int, float)):
        if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
            return "null"
        return js_num(v)
    if isinstance(v, (list, tuple)):
        return "[" + ",".join("null" if x is UNDEF else dumps(x) for x in v) + "]"
    if isinstance(v, dict):
        ints = sorted((k for k in v if re.fullmatch(r"0|[1-9][0-9]{0,9}", k) and int(k) < 2**32 - 1), key=int)
        keys = ints + [k for k in v if k not in set(ints)]
        return "{" + ",".join(_qs(k) + ":" + dumps(v[k]) for k in keys if v[k] is not UNDEF) + "}"
    raise TypeError(type(v))
