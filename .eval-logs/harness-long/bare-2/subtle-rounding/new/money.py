"""Money helpers (old/lib/money.mjs)."""


import math


def js_round(x):
    # JS Math.round: halves go toward +infinity
    return math.floor(x + 0.5)


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    return f"{(x if x != 0 else 0.0):.2f}"
