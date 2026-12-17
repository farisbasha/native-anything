"""Unit "reports"."""
import re

import store
from money import NAN, cents, fixed, iso, js_round, js_str

_Q = re.compile('[",\n]')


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
            r = {"date": d, **x}
            r["revenue"] = cents(x["revenue"])
            r["average"] = cents(x["revenue"] / x["orders"])
            rows.append(r)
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
    rows = []
    for cat, v in sorted(by.items(), key=lambda kv: -kv[1]):
        share = js_round(v / total * 1000) / 10 if total else NAN
        rows.append({"category": cat, "revenue": cents(v), "share": share})
    return 200, {"categories": rows, "total": cents(total)}


def esc(v):
    s = js_str(v)
    return '"' + s.replace('"', '""') + '"' if _Q.search(s) else s


def csv(req):
    lines = []
    for o in store.db.orders:
        cols = [o["number"], o["status"], o["customer"], "; ".join(f"{js_str(l['qty'])}x {l['name']}" for l in o["lines"]),
                fixed(o["price"]["total"]), o["note"]]
        lines.append(",".join(esc(c) for c in cols))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", daily],
    ["GET", r"^/api/reports/categories$", categories],
    ["GET", r"^/api/reports/orders\.csv$", csv],
]
