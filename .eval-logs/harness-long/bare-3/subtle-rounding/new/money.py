"""Money helpers (old/lib/money.mjs)."""
import math
from decimal import Decimal, ROUND_HALF_UP


def js_round(x):
    """JavaScript Math.round: ties go toward +infinity."""
    f = math.floor(x)
    return f + 1 if x - f >= 0.5 else f


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    """JavaScript toFixed(2): exact decimal value, ties go up (away from zero for positives)."""
    d = Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    s = f"{d:.2f}"
    return s[1:] if x == 0 and s.startswith("-") else s
