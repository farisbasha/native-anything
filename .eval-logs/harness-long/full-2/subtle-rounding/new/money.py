"""Money helpers (old/lib/money.mjs)."""
import math
from decimal import Decimal, ROUND_HALF_UP


def js_round(x):
    # Math.round: ties go toward +infinity (exact, no float add)
    if isinstance(x, float) and (math.isnan(x) or math.isinf(x)):
        return x
    return math.floor(Decimal(x) + Decimal("0.5"))


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    # Number.prototype.toFixed(2): exact value, ties round up (away from zero)
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
