"""Money helpers (old/lib/money.mjs)."""
import math
from decimal import Decimal, ROUND_HALF_UP


def js_round(x):
    # Math.round: floor(x + 0.5)
    return math.floor(x + 0.5)


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    # Number.prototype.toFixed(2): exact value, ties go to the larger n
    d = Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP if x >= 0 else "ROUND_HALF_DOWN")
    return f"{d:.2f}"
