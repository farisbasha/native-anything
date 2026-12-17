"""Unit "reports": GET /api/reports/daily, /categories, /orders.csv."""
import math
import re
from functools import cmp_to_key

import money
import store
from carts import _MISSING, _js_str
from customers import norm
from orders import u16slice


def sold():
    return [o for o in store.db.orders if o["status"] != "cancelled"]


def num(v):
    return None if isinstance(v, float) and not math.isfinite(v) else norm(v)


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
            rows.append({"date": d, **x, "revenue": num(money.cents(x["revenue"])),
                         "average": num(money.cents(x["revenue"] / x["orders"]))})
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
    items = sorted(by.items(), key=cmp_to_key(lambda a, b: (b[1] - a[1] > 0) - (b[1] - a[1] < 0)))
    rows = []
    for cat, v in items:
        share = math.floor((v / total) * 1000 + 0.5) / 10 if total != 0 else math.nan
        rows.append({"category": cat, "revenue": num(money.cents(v)), "share": num(share)})
    return 200, {"categories": rows, "total": num(money.cents(total))}


def esc(v):
    s = _js_str(v)
    return '"' + s.replace('"', '""') + '"' if re.search('[",\n]', s) else s


def csv(_req):
    lines = []
    for o in store.db.orders:
        lines.append(",".join(esc(v) for v in [
            o["number"], o["status"], o["customer"],
            "; ".join(f"{l['qty']}x {l['name']}" for l in o["lines"]),
            money.fixed(o["price"]["total"]), o["note"]]))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", daily],
    ["GET", r"^/api/reports/categories$", categories],
    ["GET", r"^/api/reports/orders\.csv$", csv],
]
