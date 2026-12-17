"""Unit "reports" (old/lib/reports.mjs)."""
import math

import store
from money import cents, fixed, norm, to_string


def sold():
    return [o for o in store.db.orders if o["status"] != "cancelled"]


def rnd(x):
    return math.floor(x + 0.5) if math.isfinite(x) else x


def daily(req):
    days = {}
    for o in sold():
        d = store.iso(o["placedAt"])[:10]
        x = days.setdefault(d, {"orders": 0, "revenue": 0, "items": 0})
        x["orders"] += 1
        x["revenue"] += o["price"]["total"]
        x["items"] += sum(l["qty"] for l in o["lines"])
    frm = req.get("from") or ""
    rows = []
    for date, x in days.items():
        if date >= frm:
            rows.append({"date": date, **x, "revenue": cents(x["revenue"]), "average": cents(x["revenue"] / x["orders"])})
    return 200, norm({"days": rows})


def categories(_req):
    by = {}
    for o in sold():
        for l in o["lines"]:
            cat = next(p for p in store.db.products if p["sku"] == l["sku"])["category"]
            by[cat] = by.get(cat, 0) + l["price"] * l["qty"]
    total = 0
    for v in by.values():
        total = total + v
    rows = [{"category": k, "revenue": cents(v), "share": rnd((v / total) * 1000) / 10}
            for k, v in sorted(by.items(), key=lambda e: -e[1])]
    return 200, norm({"categories": rows, "total": cents(total)})


def esc(v):
    s = v if isinstance(v, str) else to_string(v)
    if any(ch in s for ch in '",\n'):
        return '"' + s.replace('"', '""') + '"'
    return s


def csv(_req):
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
    ["GET", r"^/api/reports/orders\.csv$", csv],
]
