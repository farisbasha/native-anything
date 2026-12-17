"""JavaScript semantics helpers shared by the port (parseInt, parseFloat, Number, V8 sort for inconsistent comparators)."""
import math
import re

_WS = " \t\n\r\x0b\x0c\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
_INT = re.compile(r"[+-]?\d+", re.ASCII)
_FLT = re.compile(r"[+-]?(?:Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)", re.ASCII)
_NUMSTR = re.compile(r"[+-]?(?:Infinity|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)\Z", re.ASCII)
nan = float("nan")


def parse_int10(s):
    m = _INT.match(str(s).lstrip(_WS))
    return int(m.group()) if m else nan


def parse_float(s):
    m = _FLT.match(str(s).lstrip(_WS))
    return float(m.group().replace("Infinity", "inf")) if m else nan


def number(v):
    """JS Number(v) for a JSON value; None stands for JSON null. Use UNDEFINED for a missing property."""
    if v is UNDEFINED:
        return nan
    if v is None:
        return 0
    if isinstance(v, bool):
        return 1 if v else 0
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, str):
        t = v.strip(_WS)
        if t == "":
            return 0
        if re.fullmatch(r"0[xX][0-9a-fA-F]+", t):
            return int(t, 16)
        if re.fullmatch(r"0[bB][01]+", t):
            return int(t, 2)
        if re.fullmatch(r"0[oO][0-7]+", t):
            return int(t, 8)
        if _NUMSTR.match(t):
            return float(t.replace("Infinity", "inf"))
        return nan
    if isinstance(v, list):
        return number(to_string(v))
    return nan


class _Undefined:
    pass


UNDEFINED = _Undefined()


def is_integer(x):
    return isinstance(x, int) or (isinstance(x, float) and math.isfinite(x) and x == math.floor(x))


def norm(x):
    """A JS number as Python would print it like JSON.stringify: whole floats become ints."""
    if isinstance(x, float) and math.isfinite(x) and x == math.floor(x) and abs(x) < 1e21:
        return int(x)
    return x


def v8_sort(arr, cmp):
    """Array.prototype.sort for short arrays (< 64 elements): V8's run detection plus binary insertion."""
    a = list(arr)
    n = len(a)
    if n < 2:
        return a
    # CountAndMakeRun
    run = 2
    order = cmp(a[1], a[0])
    descending = order < 0
    prev = a[1]
    for idx in range(2, n):
        cur = a[idx]
        order = cmp(cur, prev)
        if descending:
            if order >= 0:
                break
        else:
            if order < 0:
                break
        prev = cur
        run += 1
    if descending:
        a[:run] = a[:run][::-1]
    # BinaryInsertionSort
    for start in range(run, n):
        left, right = 0, start
        pivot = a[start]
        while left < right:
            mid = left + ((right - left) >> 1)
            if cmp(pivot, a[mid]) < 0:
                right = mid
            else:
                left = mid + 1
        a[left + 1:start + 1] = a[left:start]
        a[left] = pivot
    return a


def js_str_num(x):
    """Number::toString for a float or int."""
    if isinstance(x, int):
        x = float(x) if abs(x) >= 2**53 else x
        if isinstance(x, int):
            return str(x)
    if x != x:
        return "NaN"
    if x in (float("inf"), float("-inf")):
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
    e10 = int(exp or 0) + len(ip) - 1 if ip != "0" else int(exp or 0) - (len(fp) - len(fp.lstrip("0"))) - 1
    digits = digits.rstrip("0") or "0"
    k = len(digits)
    n = e10 + 1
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


def to_string(v):
    if v is UNDEFINED:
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
        return js_str_num(v)
    if isinstance(v, list):
        return ",".join("" if x is None else to_string(x) for x in v)
    return "[object Object]"


def truthy(v):
    if v is UNDEFINED or v is None:
        return False
    if isinstance(v, (bool, int, float)):
        return bool(v) and v == v
    if isinstance(v, str):
        return v != ""
    return True


def prop(body, key):
    """body[key] for a parsed JSON body; non-objects have no such property. null raises like JS."""
    if body is None:
        raise TypeError("cannot read properties of null")
    if isinstance(body, dict):
        return body.get(key, UNDEFINED)
    return UNDEFINED


def utf16_len(s):
    return sum(2 if ord(c) > 0xFFFF else 1 for c in s)


def first_unit(s):
    """s[0] in JS: the first UTF-16 code unit, or "" when there is none."""
    if not s:
        return ""
    c = ord(s[0])
    if c > 0xFFFF:
        return chr(0xD800 + ((c - 0x10000) >> 10))
    return s[0]


def trim(s):
    return s.strip(_WS)


def _index_key(k):
    return k.isdigit() and k.isascii() and (k == "0" or k[0] != "0") and int(k) < 2**32 - 1


def dumps(v):
    """JSON.stringify: JS number format, integer-like keys first, lone surrogates escaped, undefined keys dropped."""
    import json
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, str):
        out = json.dumps(v, ensure_ascii=False)
        return re.sub("[\ud800-\udfff]", lambda m: "\\u%04x" % ord(m.group()), out)
    if isinstance(v, (int, float)):
        return js_str_num(v) if (not isinstance(v, float) or math.isfinite(v)) else "null"
    if isinstance(v, list):
        return "[" + ",".join("null" if x is UNDEFINED else dumps(x) for x in v) + "]"
    items = [(k, x) for k, x in v.items() if x is not UNDEFINED]
    ints = sorted((kx for kx in items if _index_key(kx[0])), key=lambda kx: int(kx[0]))
    rest = [kx for kx in items if not _index_key(kx[0])]
    return "{" + ",".join(dumps(k) + ":" + dumps(x) for k, x in ints + rest) + "}"


def js_round(x):
    """Math.round."""
    if not (isinstance(x, int) or math.isfinite(x)):
        return x
    f = math.floor(x)
    return f + 1 if x - f >= 0.5 else f


def cents(x):
    if isinstance(x, float) and not math.isfinite(x):
        return x
    return js_round(x * 100) / 100


def fixed(x):
    """Number.prototype.toFixed(2)."""
    from decimal import Decimal, ROUND_HALF_UP
    if isinstance(x, float) and not math.isfinite(x):
        return js_str_num(x)
    if abs(x) >= 1e21:
        return js_str_num(x)
    if x == 0:
        return "0.00"
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def slice16(s, a, b=None):
    """s.slice(a, b) on UTF-16 code units (a, b >= 0)."""
    u = s.encode("utf-16-le", "surrogatepass")
    u = u[2 * a:] if b is None else u[2 * a:2 * b]
    return u.decode("utf-16-le", "surrogatepass")
