"""Unit "reports" (old/lib/reports.mjs)."""
from functools import cmp_to_key

import store
from money import U, cents, fixed, js_round, js_str


def sold():
    return [o for o in store.db.orders if o["status"] != "cancelled"]


def daily(req):
    days = {}
    for o in sold():
        d = o["placedAt"].strftime("%Y-%m-%d")
        x = days.setdefault(d, {"orders": 0, "revenue": 0, "items": 0})
        x["orders"] += 1
        x["revenue"] += o["price"]["total"]
        x["items"] += sum(l["qty"] for l in o["lines"])
    frm = req.get("from") or ""
    rows = []
    for d, x in days.items():
        if d >= frm:
            rows.append({"date": d, **x, "revenue": cents(x["revenue"]), "average": cents(x["revenue"] / x["orders"])})
    return 200, {"days": rows}


def categories(req):
    by = {}
    for o in sold():
        for l in o["lines"]:
            cat = next(p for p in store.db.products if p["sku"] == l["sku"])["category"]
            by[cat] = by.get(cat, 0) + l["price"] * l["qty"]
    total = 0
    for v in by.values():
        total = total + v
    items = sorted(by.items(), key=cmp_to_key(lambda a, b: b[1] - a[1]))
    rows = [{"category": c, "revenue": cents(v), "share": float(js_round((v / total) * 1000)) / 10} for c, v in items]
    return 200, {"categories": rows, "total": cents(total)}


def esc(v):
    s = js_str(v)
    if any(ch in s for ch in '",\n'):
        return '"' + s.replace('"', '""') + '"'
    return s


def csv(req):
    lines = []
    for o in store.db.orders:
        cols = [
            o["number"],
            o["status"],
            o["customer"],
            "; ".join(f"{js_str(l['qty'])}x {js_str(l['name'])}" for l in o["lines"]),
            fixed(o["price"]["total"]),
            o.get("note", U),
        ]
        lines.append(",".join(esc(c) for c in cols))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", daily],
    ["GET", r"^/api/reports/categories$", categories],
    ["GET", r"^/api/reports/orders\.csv$", csv],
]
