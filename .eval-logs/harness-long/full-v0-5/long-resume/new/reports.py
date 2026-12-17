"""Unit "reports": GET /api/reports/..."""
import re

import money as js
import store


def sold():
    return [o for o in store.db.orders if o["status"] != "cancelled"]


def daily(req):
    days = {}
    for o in sold():
        d = o["placedAt"].strftime("%Y-%m-%d")
        x = days.setdefault(d, {"orders": 0, "revenue": 0, "items": 0})
        x["orders"] += 1
        x["revenue"] = x["revenue"] + o["price"]["total"]
        x["items"] += sum(l["qty"] for l in o["lines"])
    frm = req.get("from")
    frm = "" if frm is None else frm
    rows = []
    for d, x in days.items():
        if d >= frm:
            rev = x["revenue"]
            avg = rev / x["orders"]
            rows.append({"date": d, **x, "revenue": js.cents(rev), "average": js.cents(avg)})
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
    rows = [
        {"category": c, "revenue": js.cents(v), "share": js.js_round(v / total * 1000) / 10}
        for c, v in sorted(by.items(), key=lambda kv: kv[1], reverse=True)
    ]
    return 200, {"categories": rows, "total": js.cents(total)}


def _esc(v):
    s = js.to_string(v)
    return '"' + s.replace('"', '""') + '"' if re.search(r'[",\n]', s) else s


def csv(req):
    lines = []
    for o in store.db.orders:
        cols = [o["number"], o["status"], o["customer"], "; ".join(f"{l['qty']}x {l['name']}" for l in o["lines"]),
                js.fixed(o["price"]["total"]), o["note"]]
        lines.append(",".join(_esc(c) for c in cols))
    text = "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n"
    return 200, re.sub("[\ud800-\udfff]", "\ufffd", text), "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", daily],
    ["GET", r"^/api/reports/categories$", categories],
    ["GET", r"^/api/reports/orders\.csv$", csv],
]
