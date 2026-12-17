"""Money helpers (old/lib/money.mjs)."""
import math
from decimal import Decimal, ROUND_HALF_UP


def js_round(x):
    """Math.round: ties go toward +infinity (not banker's rounding)."""
    if x != x or x in (math.inf, -math.inf):
        return x
    f = math.floor(x)
    r = f + 1 if x - f >= 0.5 else f
    return 0 if r == 0 else r


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    """Number.prototype.toFixed(2): exact decimal value, ties away from zero."""
    if x == 0:
        return "0.00"
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
