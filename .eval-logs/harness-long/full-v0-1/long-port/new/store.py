"""The port's state: the same seed and the same clock as old/lib/store.mjs."""
from datetime import datetime, timedelta, timezone

PRODUCTS = [
    ["tea-01", "Assam Tea", "drinks", 4.35, 120, ["tea", "loose"]],
    ["tea-02", "élan Green Tea", "drinks", 6.5, 40, ["tea"]],
    ["cof-01", "Coffee beans", "drinks", 11.005, 8, ["coffee", "beans"]],
    ["mug-01", "mug, blue", "kitchen", 7.995, 15, []],
    ["mug-10", "Mug, Zinc", "kitchen", 12, 0, ["gift"]],
    ["pan-01", "Omelette pan", "kitchen", 24.9, 5, ["steel"]],
    ["bag-01", "Ångström bag", "travel", 59.95, 3, ["gift", "bag"]],
    ["bag-02", "Zip bag", "travel", 18.15, 22, ["bag"]],
]


class Db:
    pass


db = Db()
_now = None


def reset():
    global _now
    _now = datetime(2026, 3, 1, 21, 10, tzinfo=timezone.utc)
    keys = ["sku", "name", "category", "price", "stock", "tags"]
    db.products = [dict(zip(keys, [*p[:5], list(p[5])])) for p in PRODUCTS]
    db.customers = []
    db.carts = []
    db.orders = []
    db.idempotency = {}
    db.next_customer = 1
    db.next_cart = 1
    db.next_order = 1001


def tick():
    global _now
    _now += timedelta(minutes=97)
    return _now


def iso(d):
    """A date as JSON.stringify writes it."""
    return d.strftime("%Y-%m-%dT%H:%M:%S.") + f"{d.microsecond // 1000:03d}Z"


reset()


def dates(obj):
    """A shallow copy of a record with its datetimes written as JSON.stringify writes them."""
    return {k: (iso(v) if isinstance(v, datetime) else v) for k, v in obj.items()}
