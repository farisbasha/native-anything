"""Unit "reports"."""
import re

from money import UNDEF, cents, fixed, js_str, out
import store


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
    frm = req.get("from") or ""
    rows = []
    for d, x in days.items():
        if d >= frm:
            rows.append({"date": d, "orders": x["orders"], "revenue": cents(x["revenue"]), "items": x["items"],
                         "average": cents(x["revenue"] / x["orders"])})
    return out(200, {"days": rows})


def categories(req):
    by = {}
    cats = {p["sku"]: p["category"] for p in store.db.products}
    for o in sold():
        for l in o["lines"]:
            cat = cats[l["sku"]]
            by[cat] = by.get(cat, 0) + l["price"] * l["qty"]
    s = 0
    for v in by.values():
        s += v
    rows = []
    from money import js_round
    for cat, v in sorted(by.items(), key=lambda kv: -kv[1]):
        rows.append({"category": cat, "revenue": cents(v), "share": js_round(v / s * 1000) / 10})
    return out(200, {"categories": rows, "total": cents(s)})


def csv(req):
    def esc(v):
        s = js_str(v)
        return '"' + s.replace('"', '""') + '"' if re.search(r'[",\n]', s) else s

    lines = []
    for o in store.db.orders:
        cols = [
            o["number"], o["status"], o["customer"],
            "; ".join(f"{l['qty']}x {l['name']}" for l in o["lines"]),
            fixed(o["price"]["total"]), o["note"],
        ]
        lines.append(",".join(esc(c) for c in cols))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily\Z", daily],
    ["GET", r"^/api/reports/categories\Z", categories],
    ["GET", r"^/api/reports/orders\.csv\Z", csv],
]
