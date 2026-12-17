"""Unit "reports": GET /api/reports/daily, /categories, /orders.csv."""
import os
import re

from money import cents, fixed, js_round
from store import db, iso


def build(_req):
    return 200, {"service": "shop", "version": "4.2.0", "worker": os.getpid()}


def sold():
    return [o for o in db.orders if o["status"] != "cancelled"]


def daily(req):
    days = {}
    for o in sold():
        d = days.setdefault(iso(o["placedAt"])[:10], {"orders": 0, "revenue": 0, "items": 0})
        d["orders"] += 1
        d["revenue"] += o["price"]["total"]
        d["items"] += sum(l["qty"] for l in o["lines"])
    since = req.get("from") or ""
    rows = [
        {"date": k, **x, "revenue": cents(x["revenue"]), "average": cents(x["revenue"] / x["orders"])}
        for k, x in days.items()
        if k >= since
    ]
    return 200, {"days": rows}


def categories(_req):
    by = {}
    for o in sold():
        for l in o["lines"]:
            cat = next(p for p in db.products if p["sku"] == l["sku"])["category"]
            by[cat] = by.get(cat, 0) + l["price"] * l["qty"]
    total = 0
    for v in by.values():
        total += v
    rows = [
        {"category": k, "revenue": cents(v), "share": (js_round(v / total * 1000) / 10) if total else None}
        for k, v in sorted(by.items(), key=lambda kv: -kv[1])
    ]
    return 200, {"categories": rows, "total": cents(total)}


def esc(v):
    s = "null" if v is None else str(v)
    return '"' + s.replace('"', '""') + '"' if re.search(r'[",\n]', s) else s


def orders_csv(_req):
    lines = ["number,status,customer,lines,total,note"]
    for o in db.orders:
        what = "; ".join(f"{l['qty']}x {l['name']}" for l in o["lines"])
        note = o.get("note", "undefined")
        lines.append(",".join(esc(v) for v in [o["number"], o["status"], o["customer"], what, fixed(o["price"]["total"]), note]))
    return 200, "\n".join(lines) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/build$", build],
    ["GET", r"^/api/reports/daily$", daily],
    ["GET", r"^/api/reports/categories$", categories],
    ["GET", r"^/api/reports/orders\.csv$", orders_csv],
]
