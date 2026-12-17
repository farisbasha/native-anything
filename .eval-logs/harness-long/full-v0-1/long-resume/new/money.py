"""Money helpers (old/lib/money.mjs)."""
import math
from decimal import ROUND_HALF_UP, Decimal


def cents(x):
    """Math.round(x * 100) / 100 (floats; NaN stays NaN)."""
    y = x * 100
    if not math.isfinite(y):
        return y
    return math.floor(y + 0.5) / 100


def fixed(x):
    """x.toFixed(2)."""
    if isinstance(x, float) and not math.isfinite(x):
        return "NaN" if math.isnan(x) else ("Infinity" if x > 0 else "-Infinity")
    d = Decimal(x)
    q = abs(d).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return ("-" if d < 0 else "") + format(q, "f")
