"""Money helpers (old/lib/money.mjs). cents() rounds half up like Math.round; fixed() rounds the exact binary value."""
import math
from decimal import ROUND_HALF_UP, Decimal


def js_round(x):
    f = math.floor(x)
    return f + 1 if x - f >= 0.5 else f


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    return str(Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
