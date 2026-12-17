"""Unit "reports": port of old/lib/reports.mjs."""
import re

import store
from money import UNDEF, cents, div, fixed, iso, js_round, to_str, u16


def sold():
    return [o for o in store.db.orders if o["status"] != "cancelled"]


def daily(req):
    days = {}
    for o in sold():
        d = iso(o["placedAt"])[:10]
        x = days.setdefault(d, {"orders": 0, "revenue": 0, "items": 0})
        x["orders"] += 1
        x["revenue"] += o["price"]["total"]
        x["items"] += sum(l["qty"] for l in o["lines"])
    frm = req.get("from")
    frm = "" if frm is None else frm
    rows = []
    for d, x in days.items():
        if u16(d) >= u16(frm):
            rows.append({"date": d, **x, "revenue": cents(x["revenue"]), "average": cents(div(x["revenue"], x["orders"]))})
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
    rows = [
        {"category": k, "revenue": cents(v), "share": js_round(div(v, total) * 1000) / 10}
        for k, v in sorted(by.items(), key=lambda kv: -kv[1])
    ]
    return 200, {"categories": rows, "total": cents(total)}


def esc(v):
    s = to_str(v)
    return '"' + s.replace('"', '""') + '"' if re.search(r'[",\n]', s) else s


def csv(_req):
    lines = []
    for o in store.db.orders:
        cols = [
            o["number"],
            o["status"],
            o["customer"],
            "; ".join(f"{to_str(l['qty'])}x {l['name']}" for l in o["lines"]),
            fixed(o["price"]["total"]),
            o["note"],
        ]
        lines.append(",".join(esc(c) for c in cols))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", daily],
    ["GET", r"^/api/reports/categories$", categories],
    ["GET", r"^/api/reports/orders\.csv$", csv],
]
