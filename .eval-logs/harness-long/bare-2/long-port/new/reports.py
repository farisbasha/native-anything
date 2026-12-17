"""Unit "reports"."""
import re

import store
from money import UNDEF, cents, fixed, js_round, js_str, res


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
    frm = req.get("from")
    frm = "" if frm is None else frm
    rows = []
    for d, x in days.items():
        if d >= frm:
            rows.append({"date": d, "orders": x["orders"], "revenue": cents(x["revenue"]), "items": x["items"],
                         "average": cents(x["revenue"] / x["orders"])})
    return res(200, {"days": rows})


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
        {"category": k, "revenue": cents(v), "share": js_round(v / total * 1000) / 10}
        for k, v in sorted(by.items(), key=lambda kv: kv[1], reverse=True)
    ]
    return res(200, {"categories": rows, "total": cents(total)})


def esc(v):
    s = js_str(v)
    return '"' + s.replace('"', '""') + '"' if re.search(r'[",\n]', s) else s


def csv(_req):
    lines = []
    for o in store.db.orders:
        cells = [o["number"], o["status"], o["customer"], "; ".join(f"{js_str(l['qty'])}x {l['name']}" for l in o["lines"]),
                 fixed(o["price"]["total"]), o.get("note", UNDEF)]
        lines.append(",".join(esc(c) for c in cells))
    return res(200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv")


ROUTES = [
    ["GET", r"^/api/reports/daily\Z", daily],
    ["GET", r"^/api/reports/categories\Z", categories],
    ["GET", r"^/api/reports/orders\.csv\Z", csv],
]
