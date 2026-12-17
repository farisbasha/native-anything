"""Unit "reports" (old/lib/reports.mjs)."""
import re

import store
from money import cents, fixed, js_round, js_tostring


def sold():
    return [o for o in store.db.orders if o["status"] != "cancelled"]


def _div(a, b):
    if b == 0:
        return float("nan") if a == 0 or a != a else float("inf") * (1 if a > 0 else -1)
    return a / b


def daily(req):
    days = {}
    for o in sold():
        d = store.iso(o["placedAt"])[:10]
        x = days.setdefault(d, {"orders": 0, "revenue": 0, "items": 0})
        x["orders"] += 1
        x["revenue"] += o["price"]["total"]
        x["items"] += sum(l["qty"] for l in o["lines"])
    frm = req.get("from")
    frm = "" if frm is None else frm
    rows = [{"date": d, **x, "revenue": cents(x["revenue"]), "average": cents(_div(x["revenue"], x["orders"]))}
            for d, x in days.items() if d >= frm]
    return 200, {"days": rows}


def categories(_req):
    by = {}
    for o in sold():
        for l in o["lines"]:
            cat = next(p for p in store.db.products if p["sku"] == l["sku"])["category"]
            by[cat] = by.get(cat, 0) + l["price"] * l["qty"]
    total = 0
    for v in by.values():
        total = total + v
    rows = [{"category": c, "revenue": cents(v), "share": js_round(_div(v, total) * 1000) / 10}
            for c, v in sorted(by.items(), key=lambda kv: -kv[1])]
    return 200, {"categories": rows, "total": cents(total)}


def esc(v):
    s = js_tostring(v)
    return '"' + s.replace('"', '""') + '"' if re.search(r'[",\n]', s) else s


def orders_csv(_req):
    lines = []
    for o in store.db.orders:
        note = o["note"] if "note" in o else "undefined"
        row = [o["number"], o["status"], o["customer"], "; ".join(f"{l['qty']}x {l['name']}" for l in o["lines"]),
               fixed(o["price"]["total"]), note]
        lines.append(",".join(esc(v) for v in row))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", daily],
    ["GET", r"^/api/reports/categories$", categories],
    ["GET", r"^/api/reports/orders\.csv$", orders_csv],
]
