import math
from decimal import ROUND_HALF_UP, Decimal


def cents(x):
    """Math.round(x * 100) / 100"""
    if not math.isfinite(x):
        return x
    return math.floor(x * 100 + 0.5) / 100


def fixed(x):
    """x.toFixed(2): exact decimal value, ties go up."""
    if not math.isfinite(x):
        return "NaN" if math.isnan(x) else ("Infinity" if x > 0 else "-Infinity")
    d = Decimal(x)
    if d < 0:
        return "-" + str(-d.quantize(Decimal("0.01"), ROUND_HALF_UP)) if d.quantize(Decimal("0.01"), ROUND_HALF_UP) != 0 else "0.00"
    return str(d.quantize(Decimal("0.01"), ROUND_HALF_UP))
