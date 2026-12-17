"""Money helpers (old/lib/money.mjs)."""
import math
from decimal import Decimal, ROUND_HALF_UP


def js_round(x):
    # Math.round: ties go toward +infinity
    return math.floor(x + 0.5) if abs(x) < 2**52 else x


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    # Number.prototype.toFixed(2): exact value, ties away from zero
    d = Decimal(x)
    q = d.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    s = f"{q:.2f}"
    return "0.00" if s == "-0.00" else s
