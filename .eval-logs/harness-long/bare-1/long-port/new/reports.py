"""Unit "reports"."""
import re

import store
from money import cents, fixed, iso, js, js_round, js_str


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
        if d >= frm:
            rows.append({"date": d, "orders": x["orders"], "revenue": cents(x["revenue"]), "items": x["items"],
                         "average": cents(x["revenue"] / x["orders"])})
    return 200, js({"days": rows})


def categories(req):
    by = {}
    cats = {p["sku"]: p["category"] for p in store.db.products}
    for o in sold():
        for l in o["lines"]:
            cat = cats[l["sku"]]
            by[cat] = by.get(cat, 0) + l["price"] * l["qty"]
    total = 0
    for v in by.values():
        total = total + v
    rows = []
    for cat, v in sorted(by.items(), key=lambda kv: -kv[1]):
        share = js_round(v / total * 1000) / 10 if total else float("nan")
        rows.append({"category": cat, "revenue": cents(v), "share": share})
    return 200, js({"categories": rows, "total": cents(total)})


def csv(req):
    def esc(v):
        s = js_str(v)
        return '"' + s.replace('"', '""') + '"' if re.search(r'[",\n]', s) else s
    lines = []
    for o in store.db.orders:
        cols = [o["number"], o["status"], o["customer"], "; ".join(f"{l['qty']}x {l['name']}" for l in o["lines"]),
                fixed(o["price"]["total"]), o["note"]]
        lines.append(",".join(esc(c) for c in cols))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", daily],
    ["GET", r"^/api/reports/categories$", categories],
    ["GET", r"^/api/reports/orders\.csv$", csv],
]
