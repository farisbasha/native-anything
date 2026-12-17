"""Money helpers (old/lib/money.mjs)."""
import math
from decimal import ROUND_HALF_UP, Decimal


def _round(x):
    """Math.round: halves go toward +Infinity."""
    if x != x or x in (math.inf, -math.inf):
        return x
    r = math.floor(x)
    return r + 1 if x - r >= 0.5 else r


def cents(x):
    return _round(x * 100) / 100


def fixed(x):
    """x.toFixed(2)"""
    if x != x:
        return "NaN"
    if x in (math.inf, -math.inf):
        return "Infinity" if x > 0 else "-Infinity"
    if x == 0:
        return "0.00"
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
