"""Unit "reports" (old/lib/reports.mjs)."""
import re

from money import _round, cents, fixed
from store import db, iso, js_str


def sold():
    return [o for o in db.orders if o["status"] != "cancelled"]


def _div(a, b):
    if b == 0:
        return float("nan") if a == 0 or a != a else (float("inf") if a > 0 else float("-inf"))
    return a / b


def _daily(req):
    days = {}
    for o in sold():
        d = iso(o["placedAt"])[:10]
        x = days.setdefault(d, {"orders": 0, "revenue": 0, "items": 0})
        x["orders"] += 1
        x["revenue"] += o["price"]["total"]
        x["items"] += sum(l["qty"] for l in o["lines"])
    frm = req.get("from")
    frm = "" if frm is None else frm
    rows = [
        {**x, "date": d, "revenue": cents(x["revenue"]), "average": cents(_div(x["revenue"], x["orders"]))}
        for d, x in days.items()
        if d >= frm
    ]
    rows = [{"date": r["date"], "orders": r["orders"], "revenue": r["revenue"], "items": r["items"], "average": r["average"]} for r in rows]
    return 200, {"days": rows}


def _categories(_req):
    by = {}
    for o in sold():
        for l in o["lines"]:
            cat = next(p for p in db.products if p["sku"] == l["sku"])["category"]
            by[cat] = by.get(cat, 0) + l["price"] * l["qty"]
    total = 0
    for v in by.values():
        total = total + v
    rows = [
        {"category": c, "revenue": cents(v), "share": _round(_div(v, total) * 1000) / 10}
        for c, v in sorted(by.items(), key=lambda kv: kv[1], reverse=True)
    ]
    return 200, {"categories": rows, "total": cents(total)}


def _csv(_req):
    def esc(v):
        s = js_str(v)
        return '"' + s.replace('"', '""') + '"' if re.search(r'[",\n]', s) else s

    lines = [
        ",".join(
            esc(v)
            for v in [
                o["number"],
                o["status"],
                o["customer"],
                "; ".join(f"{l['qty']}x {l['name']}" for l in o["lines"]),
                fixed(o["price"]["total"]),
                o["note"],
            ]
        )
        for o in db.orders
    ]
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", _daily],
    ["GET", r"^/api/reports/categories$", _categories],
    ["GET", r"^/api/reports/orders\.csv$", _csv],
]
