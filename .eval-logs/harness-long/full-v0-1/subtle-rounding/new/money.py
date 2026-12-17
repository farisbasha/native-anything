"""Money helpers (old/lib/money.mjs)."""
import math
from decimal import Decimal, ROUND_HALF_UP


def js_round(x):
    # Math.round: half rounds toward +infinity
    return math.floor(x + 0.5)


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    # Number.prototype.toFixed: exact value of the double, ties round up (away from zero)
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
