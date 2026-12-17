"""Money helpers (old/lib/money.mjs)."""
import math
from decimal import Decimal, ROUND_HALF_UP


def js_round(x):
    # JS Math.round: ties go toward +infinity
    if x != x or x in (math.inf, -math.inf):
        return x
    f = math.floor(x)
    return f + 1 if x - f >= 0.5 else f


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    # JS toFixed(2): exact decimal value, ties round up (away from zero for positives)
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
