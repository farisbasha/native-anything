"""Unit "reports": GET /api/reports/..."""
import store
from money import UNDEF, cents, div, fixed, js_round, js_string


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
    frm = req.get("from")
    frm = "" if frm is None else frm
    rows = []
    for d, x in days.items():
        if d >= frm:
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
        {"category": c, "revenue": cents(v), "share": js_round(div(v, total) * 1000) / 10}
        for c, v in sorted(by.items(), key=lambda kv: -kv[1])
    ]
    return 200, {"categories": rows, "total": cents(total)}


def esc(v):
    s = js_string(v)
    return '"' + s.replace('"', '""') + '"' if any(ch in s for ch in '",\n') else s


def csv(_req):
    lines = []
    for o in store.db.orders:
        cells = [
            o["number"],
            o["status"],
            o["customer"],
            "; ".join(f"{l['qty']}x {l['name']}" for l in o["lines"]),
            fixed(o["price"]["total"]),
            o["note"] if "note" in o else UNDEF,
        ]
        lines.append(",".join(esc(c) for c in cells))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", daily],
    ["GET", r"^/api/reports/categories$", categories],
    ["GET", r"^/api/reports/orders\.csv$", csv],
]
