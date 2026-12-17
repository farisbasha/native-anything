"""Money helpers (old/lib/money.mjs)."""


def js_round(x):
    # JS Math.round: ties go toward +infinity (old/lib/money.mjs: Math.js_round(x * 100) / 100)
    import math
    r = math.floor(x)
    return r + 1 if x - r >= 0.5 else r


def cents(x):
    return js_round(x * 100) / 100


def fixed(x):
    return f"{x:.2f}"
