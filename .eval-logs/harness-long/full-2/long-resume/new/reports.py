"""Unit "reports": mirrors old/lib/reports.mjs."""
import re

import store
from money import cents, js_round, js_str
from pricing import safe_fixed


def _sold():
    return [o for o in store.db.orders if o["status"] != "cancelled"]


def _daily(req):
    days = {}
    for o in _sold():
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
    return 200, {"days": rows}


def _categories(_req):
    by = {}
    for o in _sold():
        for l in o["lines"]:
            cat = next(p for p in store.db.products if p["sku"] == l["sku"])["category"]
            by[cat] = by.get(cat, 0) + l["price"] * l["qty"]
    total = 0
    for v in by.values():
        total = total + v
    rows = [
        {"category": c, "revenue": cents(v), "share": js_round(v / total * 1000) / 10}
        for c, v in sorted(by.items(), key=lambda kv: kv[1], reverse=True)
    ]
    return 200, {"categories": rows, "total": cents(total)}


def _esc(v):
    s = js_str(v)
    return '"' + s.replace('"', '""') + '"' if re.search(r'[",\n]', s) else s


def _csv(_req):
    lines = []
    for o in store.db.orders:
        cells = [
            o["number"], o["status"], o["customer"],
            "; ".join("%sx %s" % (js_str(l["qty"]), l["name"]) for l in o["lines"]),
            safe_fixed(o["price"]["total"]), o.get("note", "undefined") if "note" in o else "undefined",
        ]
        lines.append(",".join(_esc(c) for c in cells))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", _daily],
    ["GET", r"^/api/reports/categories$", _categories],
    ["GET", r"^/api/reports/orders\.csv$", _csv],
]
