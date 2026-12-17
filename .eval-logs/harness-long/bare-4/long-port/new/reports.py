import re

from js import UNDEF, cents, fixed, jsround, jsstr, route
from store import db, iso


def sold():
    return [o for o in db.orders if o["status"] != "cancelled"]


def daily(req):
    days = {}
    for o in sold():
        d = iso(o["placedAt"])[:10]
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
    return 200, {"days": rows}


def categories(req):
    by = {}
    for o in sold():
        for l in o["lines"]:
            cat = next(p for p in db.products if p["sku"] == l["sku"])["category"]
            by[cat] = by.get(cat, 0) + l["price"] * l["qty"]
    total = 0
    for v in by.values():
        total = total + v
    rows = [{"category": k, "revenue": cents(v), "share": jsround((v / total) * 1000) / 10}
            for k, v in sorted(by.items(), key=lambda kv: kv[1], reverse=True)]
    return 200, {"categories": rows, "total": cents(total)}


def esc(v):
    s = jsstr(v)
    return '"' + s.replace('"', '""') + '"' if re.search(r'[",\n]', s) else s


def csv(req):
    lines = []
    for o in db.orders:
        cells = [o["number"], o["status"], o["customer"], "; ".join(f"{l['qty']}x {l['name']}" for l in o["lines"]),
                 fixed(o["price"]["total"]), o.get("note", UNDEF)]
        lines.append(",".join(esc(c) for c in cells))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    route("GET", r"^/api/reports/daily$", daily),
    route("GET", r"^/api/reports/categories$", categories),
    route("GET", r"^/api/reports/orders\.csv$", csv),
]
