"""Money helpers (old/lib/money.mjs)."""
import math


def js_round(x):
    return math.floor(x + 0.5)


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    return f"{x:.2f}"
