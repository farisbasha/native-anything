"""Unit "reports" (old/lib/reports.mjs)."""
import re

import store
from money import cents, fixed, jdiv, js_round, js_tostring


def sold():
    return [o for o in store.db.orders if o["status"] != "cancelled"]


def daily(req):
    days = {}
    for o in sold():
        d = store.iso(o["placedAt"])[:10]
        x = days.setdefault(d, {"orders": 0, "revenue": 0, "items": 0})
        x["orders"] += 1
        x["revenue"] += o["price"]["total"]
        x["items"] += sum(l["qty"] for l in o["lines"])
    frm = req.get("from")
    if frm is None:
        frm = ""
    rows = [
        {"date": d, **x, "revenue": cents(x["revenue"]), "average": cents(jdiv(x["revenue"], x["orders"]))}
        for d, x in days.items()
        if d >= frm
    ]
    return 200, {"days": rows}


def categories(req):
    by = {}
    for o in sold():
        for l in o["lines"]:
            cat = next(p for p in store.db.products if p["sku"] == l["sku"])["category"]
            by[cat] = by.get(cat, 0) + l["price"] * l["qty"]
    sum_ = 0
    for v in by.values():
        sum_ = sum_ + v
    import functools
    items = sorted(by.items(), key=functools.cmp_to_key(lambda a, b: (b[1] > a[1]) - (b[1] < a[1])))
    rows = [{"category": c, "revenue": cents(v), "share": js_round(jdiv(v, sum_) * 1000) / 10} for c, v in items]
    return 200, {"categories": rows, "total": cents(sum_)}


def _esc(v):
    s = js_tostring(v)
    return '"' + s.replace('"', '""') + '"' if re.search(r'[",\n]', s) else s


def orders_csv(req):
    lines = []
    for o in store.db.orders:
        cols = [
            o["number"],
            o["status"],
            o["customer"],
            "; ".join(f"{js_tostring(l['qty'])}x {l['name']}" for l in o["lines"]),
            fixed(o["price"]["total"]),
            o["note"],
        ]
        lines.append(",".join(_esc(c) for c in cols))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", daily],
    ["GET", r"^/api/reports/categories$", categories],
    ["GET", r"^/api/reports/orders\.csv$", orders_csv],
]
