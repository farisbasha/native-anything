"""Unit "reports" (old/lib/reports.mjs)."""
import math
import re

import store
from money import UNDEF, cents, fixed, js_round, js_str, u16key


def sold():
    return [o for o in store.db.orders if o["status"] != "cancelled"]


def daily(req):
    days = {}
    for o in sold():
        d = store.iso(o["placed"])[:10]
        x = days.setdefault(d, {"orders": 0, "revenue": 0, "items": 0})
        x["orders"] += 1
        x["revenue"] += o["price"]["total"]
        x["items"] += sum_qty(o["lines"])
    frm = req.get("from")
    frm = "" if frm is None else frm
    rows = []
    for d, x in days.items():
        if u16key(d) >= u16key(frm):
            rows.append({"date": d, **x, "revenue": cents(x["revenue"]), "average": cents(x["revenue"] / x["orders"])})
    return 200, {"days": rows}


def sum_qty(lines):
    n = 0
    for l in lines:
        n += l["qty"]
    return n


def categories(_req):
    by = {}
    for o in sold():
        for l in o["lines"]:
            cat = next(p for p in store.db.products if p["sku"] == l["sku"])["category"]
            by[cat] = by.get(cat, 0) + float(l["price"]) * float(l["qty"])
    total = 0
    for v in by.values():
        total = total + v
    rows = []
    for cat, v in sorted(by.items(), key=lambda kv: -kv[1]):
        share = js_round(v / total * 1000) / 10 if total else math.nan
        rows.append({"category": cat, "revenue": cents(v), "share": share})
    return 200, {"categories": rows, "total": cents(total)}


def esc(v):
    s = js_str(v)
    return '"' + s.replace('"', '""') + '"' if re.search(r'[",\n]', s) else s


def csv(_req):
    lines = []
    for o in store.db.orders:
        cells = [
            o["number"],
            o["status"],
            o["customer"],
            "; ".join(f"{js_str(l['qty'])}x {js_str(l['name'])}" for l in o["lines"]),
            fixed(o["price"]["total"]),
            o["note"],
        ]
        lines.append(",".join(esc(c) for c in cells))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", daily],
    ["GET", r"^/api/reports/categories$", categories],
    ["GET", r"^/api/reports/orders\.csv$", csv],
]
