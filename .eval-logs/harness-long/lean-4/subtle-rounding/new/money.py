"""Money helpers (old/lib/money.mjs)."""
import math
from decimal import Decimal, ROUND_HALF_UP


def js_round(x):
    # Math.round: ties go toward +infinity
    f = math.floor(x)
    return f + 1 if x - f >= 0.5 else f


def cents(x):
    return js_round(x * 100) / 100 + 0.0  # + 0.0 turns -0.0 into 0.0 (JSON.stringify(-0) is 0)


def fixed(x):
    # Number.prototype.toFixed(2): exact binary value, ties away from zero
    if x == 0:
        return "0.00"
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
