"""Unit "reports"."""
import re

import store
from money import cents, clean, fixed, js_round, js_string, nullish


def sold():
    return [o for o in store.db.orders if o["status"] != "cancelled"]


def daily(req):
    days = {}
    for o in sold():
        d = store.iso(o["placedAt"])[:10]
        x = days.setdefault(d, {"orders": 0, "revenue": 0, "items": 0})
        x["orders"] += 1
        x["revenue"] = x["revenue"] + o["price"]["total"]
        x["items"] += sum(l["qty"] for l in o["lines"])
    frm = req.get("from")
    frm = "" if frm is None else frm
    rows = [
        {"date": d, **x, "revenue": cents(x["revenue"]), "average": cents(x["revenue"] / x["orders"])}
        for d, x in days.items()
        if d >= frm
    ]
    return 200, clean({"days": rows})


def categories(req):
    by = {}
    cats = {p["sku"]: p["category"] for p in store.db.products}
    for o in sold():
        for l in o["lines"]:
            cat = cats[l["sku"]]
            by[cat] = by.get(cat, 0) + l["price"] * l["qty"]
    s = 0
    for v in by.values():
        s = s + v
    rows = [
        {"category": c, "revenue": cents(v), "share": js_round((v / s) * 1000) / 10}
        for c, v in sorted(by.items(), key=lambda kv: -kv[1])
    ]
    return 200, clean({"categories": rows, "total": cents(s)})


def esc(v):
    s = js_string(v)
    return '"' + s.replace('"', '""') + '"' if re.search(r'[",\n]', s) else s


def csv(req):
    rows = []
    for o in store.db.orders:
        total = o["price"]["total"]
        cells = [
            o["number"],
            o["status"],
            o["customer"],
            "; ".join(f"{l['qty']}x {l['name']}" for l in o["lines"]),
            fixed(total),
            o["note"],
        ]
        rows.append(",".join(esc(c) for c in cells))
    head = "number,status,customer,lines,total,note"
    return 200, "\n".join([head, *rows]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", daily],
    ["GET", r"^/api/reports/categories$", categories],
    ["GET", r"^/api/reports/orders\.csv$", csv],
]
