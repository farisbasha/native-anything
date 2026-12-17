"""Money helpers (old/lib/money.mjs)."""
import math
from decimal import Decimal, ROUND_HALF_UP


def js_round(x):
    # JS Math.round: halves round toward +infinity
    return math.floor(x + 0.5)


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    # JS toFixed(2): exact decimal value, ties go up (away from zero for negatives)
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
