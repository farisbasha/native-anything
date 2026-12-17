"""Money and JavaScript-semantics helpers (the original is JS; its odd cases are the reference)."""
import math
import re
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "UNDEF"


UNDEF = _Undef()


def js_round(x):
    if not math.isfinite(x):
        return x
    r = math.floor(x)
    return r + 1 if x - r >= 0.5 else r


def cents(x):
    if not math.isfinite(x):
        return float("nan") if x != x else x
    return js_round(x * 100) / 100


def fixed(x):
    x = float(x)
    if x != x:
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    neg = x < 0
    s = str(Decimal(abs(x)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    return ("-" if neg else "") + s


def g(obj, key):
    """obj[key] as JS reads obj.key: throws on null, undefined for missing / non-objects."""
    if obj is None:
        raise TypeError("cannot read property of null")
    if isinstance(obj, dict):
        return obj.get(key, UNDEF)
    return UNDEF


def js_truthy(v):
    if v is None or v is UNDEF:
        return False
    if isinstance(v, bool):
        return v
    if isinstance(v, (int, float)):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


def num_str(x):
    if x != x:
        return "NaN"
    if math.isinf(x):
        return "Infinity" if x > 0 else "-Infinity"
    if x == int(x) and abs(x) < 1e21:
        return str(int(x))
    r = repr(x)
    if "e" in r:
        m, e = r.split("e")
        ex = int(e)
        if -7 <= ex < 0:
            return ("-" if x < 0 else "") + format(Decimal(repr(abs(x))), "f")
        return f"{m}e{'+' if ex > 0 else '-'}{abs(ex)}"
    if abs(x) < 1e-6:
        return f"{x:e}"
    return r


def js_str(v):
    if v is UNDEF:
        return "undefined"
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, int):
        return num_str(float(v)) if abs(v) >= 10**21 else str(v)
    if isinstance(v, float):
        return num_str(v)
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ",".join("" if (e is None or e is UNDEF) else js_str(e) for e in v)
    return "[object Object]"


_DEC = re.compile(r"[+-]?(\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?)", re.ASCII)


def str2num(s):
    s = s.strip()
    if s == "":
        return 0.0
    try:
        if re.fullmatch(r"0[xX][0-9a-fA-F]+", s):
            return float(int(s, 16))
        if re.fullmatch(r"0[oO][0-7]+", s):
            return float(int(s[2:], 8))
        if re.fullmatch(r"0[bB][01]+", s):
            return float(int(s[2:], 2))
        if re.fullmatch(r"[+-]?Infinity", s):
            return float("-inf") if s[0] == "-" else float("inf")
        if _DEC.fullmatch(s):
            return float(s)
    except OverflowError:
        return float("inf")
    return float("nan")


def js_num(v):
    if v is UNDEF or isinstance(v, dict):
        return float("nan")
    if v is None:
        return 0.0
    if isinstance(v, bool):
        return 1.0 if v else 0.0
    if isinstance(v, (int, float)):
        try:
            return float(v)
        except OverflowError:
            return float("inf") if v > 0 else float("-inf")
    return str2num(js_str(v))


def is_integer(x):
    return isinstance(x, float) and math.isfinite(x) and x == math.floor(x)


_PF = re.compile(r"[+-]?(Infinity|\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?)", re.ASCII)


def parse_float(s):
    """JS parseFloat of a string (or None). Returns float, NaN when none."""
    if s is None:
        return float("nan")
    m = _PF.match(s.lstrip())
    if not m:
        return float("nan")
    t = m.group(0)
    return float(t.replace("Infinity", "inf"))


_PI = re.compile(r"[+-]?\d+", re.ASCII)


def parse_int(s):
    """JS parseInt(s, 10) of a string (or None): int or None for NaN."""
    if s is None:
        return None
    m = _PI.match(s.lstrip())
    if not m:
        return None
    return int(m.group(0))


def js_slice(lst, start, end):
    n = len(lst)
    start = max(n + start, 0) if start < 0 else min(start, n)
    end = max(n + end, 0) if end < 0 else min(end, n)
    return lst[start:end] if start < end else []


def norm(x):
    """Make a value print as JSON.stringify would."""
    if isinstance(x, bool) or x is None or isinstance(x, (str, int)):
        return x
    if isinstance(x, float):
        if not math.isfinite(x):
            return None
        if x == math.floor(x) and abs(x) < 1e21:
            return int(x)
        return x
    if isinstance(x, list):
        return [norm(e) for e in x]
    if isinstance(x, dict):
        return {k: norm(v) for k, v in x.items()}
    return x


def out(status, body):
    return status, norm(body)


def utf16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def utf16slice(s, a, b):
    u = s.encode("utf-16-le", "surrogatepass")
    return u[2 * a : 2 * b].decode("utf-16-le", "surrogatepass")
