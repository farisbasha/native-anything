"""Money helpers (old/lib/money.mjs) and JavaScript number semantics the port needs."""
import math
import re
from decimal import ROUND_HALF_UP, Decimal


def cents(x):
    x = x * 100
    if not math.isfinite(x):
        return x
    return math.floor(x + 0.5) / 100


def fixed(x):
    if x != x:
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0.00"
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


_FLOAT = re.compile(r"[+-]?(?:Infinity|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)")
_INT = re.compile(r"[+-]?\d+")
_WS = " \t\n\r\x0b\x0c\u00a0\ufeff\u2028\u2029\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u202f\u205f\u3000"


def parse_float(s):
    """parseFloat; None for NaN. Missing (None) input is NaN."""
    if s is None:
        return None
    m = _FLOAT.match(s.lstrip(_WS))
    if not m:
        return None
    t = m.group(0)
    if t.endswith("Infinity"):
        return -math.inf if t[0] == "-" else math.inf
    return float(t)


def parse_int(s):
    """parseInt(s, 10); None for NaN."""
    if s is None:
        return None
    m = _INT.match(s.lstrip(_WS))
    if not m:
        return None
    return int(m.group(0))


_NUM = re.compile(r"[+-]?(?:Infinity|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)")


def js_number(v):
    """Number(v) for a JSON value; None means NaN (JSON null is 0)."""
    if v is None:
        return 0
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, str):
        t = v.strip(_WS)
        if t == "":
            return 0
        if re.fullmatch(r"0[xX][0-9a-fA-F]+", t):
            return int(t, 16)
        if re.fullmatch(r"0[oO][0-7]+", t):
            return int(t[2:], 8)
        if re.fullmatch(r"0[bB][01]+", t):
            return int(t[2:], 2)
        if _NUM.fullmatch(t):
            return parse_float(t)
        return None
    if isinstance(v, list):
        return js_number(",".join("" if x is None else js_str(x) for x in v))
    return None


def js_str(v):
    if isinstance(v, str):
        return v
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, list):
        return ",".join("" if x is None else js_str(x) for x in v)
    if isinstance(v, dict):
        return "[object Object]"
    if isinstance(v, float):
        return str(int(v)) if v == int(v) and abs(v) < 1e21 else repr(v)
    return str(v)


def is_integer(n):
    if n is None:
        return False
    if isinstance(n, int):
        return True
    return math.isfinite(n) and n == math.floor(n)


def norm(x):
    """Make floats print as JSON.stringify would: 12.0 -> 12."""
    if isinstance(x, float):
        if not math.isfinite(x):
            return None
        if x == int(x) and abs(x) < 1e21:
            return int(x)
        return x
    if isinstance(x, list):
        return [norm(i) for i in x]
    if isinstance(x, dict):
        return {k: norm(v) for k, v in x.items()}
    return x


def js_slice(lst, start, end):
    n = len(lst)

    def rel(i):
        i = math.trunc(i) if math.isfinite(i) else i
        if i < 0:
            return max(n + i, 0)
        return min(i, n)

    s, e = rel(start), rel(end)
    return lst[int(s):int(e)]


def v8_sort(a, cmp):
    """Array.prototype.sort for short arrays (V8 binary insertion sort), with an arbitrary comparator."""
    n = len(a)
    if n < 2:
        return
    run = 2
    desc = cmp(a[1], a[0]) < 0
    for i in range(2, n):
        o = cmp(a[i], a[i - 1])
        if desc:
            if o >= 0:
                break
        elif o < 0:
            break
        run += 1
    if desc:
        a[:run] = a[:run][::-1]
    for start in range(run, n):
        pivot = a[start]
        left, right = 0, start
        while left < right:
            mid = left + ((right - left) >> 1)
            if cmp(pivot, a[mid]) < 0:
                right = mid
            else:
                left = mid + 1
        a[left + 1:start + 1] = a[left:start]
        a[left] = pivot
