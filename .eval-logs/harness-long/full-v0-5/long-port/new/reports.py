"""Unit "reports" (old/lib/reports.mjs)."""
import math
import re

import store
from money import UNDEF, cents, fixed, js_str


def sold():
    return [o for o in store.db.orders if o["status"] != "cancelled"]


def u16(s):
    return s.encode("utf-16-be", "surrogatepass")


def daily(req):
    days = {}
    for o in sold():
        d = o["placedAt"][:10]
        x = days.setdefault(d, {"orders": 0, "revenue": 0, "items": 0})
        x["orders"] += 1
        x["revenue"] += o["price"]["total"]
        x["items"] += sum(l["qty"] for l in o["lines"])
    frm = req.get("from")
    frm = "" if frm is None else frm
    rows = []
    for d, x in days.items():
        if u16(d) >= u16(frm):
            row = {"date": d, **x}
            row["revenue"] = cents(x["revenue"])
            row["average"] = cents(x["revenue"] / x["orders"])
            rows.append(row)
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
    items = sorted(by.items(), key=lambda kv: -kv[1])
    rows = []
    for cat, v in items:
        share = math.nan if total == 0 else math.floor((v / total) * 1000 + 0.5) / 10
        rows.append({"category": cat, "revenue": cents(v), "share": share})
    return 200, {"categories": rows, "total": cents(total)}


def esc(v):
    s = js_str(v)
    return '"' + s.replace('"', '""') + '"' if re.search(r'[",\n]', s) else s


def csv(req):
    lines = []
    for o in store.db.orders:
        cells = [
            o["number"],
            o["status"],
            o["customer"],
            "; ".join(f"{l['qty']}x {l['name']}" for l in o["lines"]),
            fixed(o["price"]["total"]),
            o.get("note", UNDEF),
        ]
        lines.append(",".join(esc(c) for c in cells))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", daily],
    ["GET", r"^/api/reports/categories$", categories],
    ["GET", r"^/api/reports/orders\.csv$", csv],
]
