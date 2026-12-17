"""Money and the JavaScript semantics the original leans on (numbers, strings, JSON output)."""
import math
import re
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal


class _Undef:
    def __repr__(self):
        return "UNDEF"

    def __bool__(self):
        return False


UNDEF = _Undef()  # JavaScript undefined: keys holding it are left out of JSON

WS = "\t\n\v\f\r \xa0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
WSC = "\\t\\n\\v\\f\\r \\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000\\ufeff"
OBJ_PROTO = {"constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__",
             "__lookupSetter__", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "__proto__",
             "toLocaleString"}
NAN = float("nan")


def js_trim(s):
    return s.strip(WS)


def u16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def u16slice(s, a, b=None):
    u = s.encode("utf-16-le", "surrogatepass")
    u = u[2 * a:] if b is None else u[2 * a:2 * b]
    return u.decode("utf-16-le", "surrogatepass")


def prop(obj, key):
    """obj.key on a parsed JSON value."""
    if obj is None or obj is UNDEF:
        raise TypeError("cannot read property of null")
    if isinstance(obj, dict):
        return obj.get(key, UNDEF)
    return UNDEF


def nullish(v):
    return v is None or v is UNDEF


def truthy(v):
    if v is None or v is UNDEF or v is False:
        return False
    if isinstance(v, (int, float)):
        return not (v == 0 or v != v)
    if isinstance(v, str):
        return v != ""
    return True


def num_str(x):
    if isinstance(x, bool):
        return "true" if x else "false"
    if isinstance(x, int):
        x = float(x) if abs(x) >= 10 ** 21 else x
        if isinstance(x, int):
            return str(x)
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0"
    sign = "-" if x < 0 else ""
    r = repr(abs(x))
    m, _, e = r.partition("e")
    e = int(e) if e else 0
    ip, _, fp = m.partition(".")
    allx = ip + fp
    lead = len(allx) - len(allx.lstrip("0"))
    digits = allx.strip("0")
    k = len(digits)
    n = len(ip) + e - lead
    if k <= n <= 21:
        out = digits + "0" * (n - k)
    elif 0 < n <= 21:
        out = digits[:n] + "." + digits[n:]
    elif -6 < n <= 0:
        out = "0." + "0" * (-n) + digits
    else:
        ex = n - 1
        es = ("+" if ex >= 0 else "-") + str(abs(ex))
        out = (digits[0] if k == 1 else digits[0] + "." + digits[1:]) + "e" + es
    return sign + out


def js_str(v):
    """String(v) for a parsed JSON value."""
    if v is UNDEF:
        return "undefined"
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return num_str(v)
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return ",".join("" if nullish(x) else js_str(x) for x in v)
    return "[object Object]"


_DEC = re.compile(r"^(?:Infinity|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\Z", re.ASCII)


def str_to_num(s):
    t = s.strip(WS)
    if t == "":
        return 0
    if re.match(r"^0[xX][0-9a-fA-F]+\Z", t):
        return int(t[2:], 16)
    if re.match(r"^0[oO][0-7]+\Z", t):
        return int(t[2:], 8)
    if re.match(r"^0[bB][01]+\Z", t):
        return int(t[2:], 2)
    sign = 1
    u = t
    if u[0] in "+-":
        sign = -1 if u[0] == "-" else 1
        u = u[1:]
    if _DEC.match(u):
        return sign * (math.inf if u == "Infinity" else float(u))
    return NAN


def js_number(v):
    """Number(v) for a parsed JSON value."""
    if v is UNDEF:
        return NAN
    if v is None:
        return 0
    if isinstance(v, bool):
        return 1 if v else 0
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, str):
        return str_to_num(v)
    if isinstance(v, list):
        return str_to_num(js_str(v))
    return NAN


def is_integer(x):
    if isinstance(x, int):
        return True
    return x == x and x not in (math.inf, -math.inf) and x == math.floor(x)


_PI = re.compile("^[" + WSC + "]*([+-]?)(\\d+)", re.ASCII)
_PF = re.compile("^[" + WSC + "]*([+-]?(?:Infinity|(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][+-]?\\d+)?))", re.ASCII)


def parse_int(s):
    """parseInt(s, 10) on a string; NaN when there are no digits."""
    m = _PI.match(s)
    if not m:
        return NAN
    n = int(m.group(2))
    if n >= 2 ** 53:
        n = float(m.group(2))
    return -n if m.group(1) == "-" else n


def parse_float(s):
    m = _PF.match(s)
    if not m:
        return NAN
    t = m.group(1)
    sign = -1 if t[0] == "-" else 1
    t = t.lstrip("+-")
    return sign * (math.inf if t == "Infinity" else float(t))


def js_slice(lst, start, end):
    n = len(lst)

    def norm(v):
        if v != v:
            v = 0
        if v in (math.inf, -math.inf):
            return n if v > 0 else 0
        v = int(v)
        return max(n + v, 0) if v < 0 else min(v, n)

    a, b = norm(start), norm(end)
    return lst[a:b] if a < b else []


def js_round(x):
    if x != x or x in (math.inf, -math.inf):
        return x
    f = math.floor(x)
    return f + 1 if x - f >= 0.5 else f


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if abs(x) >= 1e21:
        return num_str(x)
    if x == 0:
        x = 0
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def iso(d):
    return d.strftime("%Y-%m-%dT%H:%M:%S.") + f"{d.microsecond // 1000:03d}Z"


def _key_order(keys):
    idx = [k for k in keys if k.isascii() and k.isdigit() and (k == "0" or k[0] != "0") and int(k) < 2 ** 32 - 1]
    idx.sort(key=int)
    s = set(idx)
    return idx + [k for k in keys if k not in s]


_SUR = re.compile("[\ud800-\udfff]")


def _jstr(s):
    import json
    out = json.dumps(s, ensure_ascii=False)
    return _SUR.sub(lambda m: "\\u%04x" % ord(m.group()), out)


def dumps(x):
    """JSON.stringify"""
    if x is None:
        return "null"
    if x is True:
        return "true"
    if x is False:
        return "false"
    if isinstance(x, (int, float)):
        if isinstance(x, float) and (x != x or x in (math.inf, -math.inf)):
            return "null"
        return num_str(x)
    if isinstance(x, str):
        return _jstr(x)
    if isinstance(x, datetime):
        return _jstr(iso(x))
    if isinstance(x, (list, tuple)):
        return "[" + ",".join("null" if (v is UNDEF or callable(v)) else dumps(v) for v in x) + "]"
    if isinstance(x, dict):
        parts = []
        for k in _key_order(list(x.keys())):
            v = x[k]
            if v is UNDEF or callable(v):
                continue
            parts.append(_jstr(k) + ":" + dumps(v))
        return "{" + ",".join(parts) + "}"
    raise TypeError("cannot serialize")
