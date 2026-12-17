"""Unit "reports"."""
import re

import store
from money import UNDEF, cents, fixed, js_round, js_string, u16key
from orders import _prod


def sold():
    return [o for o in store.db.orders if o["status"] != "cancelled"]


def _daily(req):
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
        if u16key(d) >= u16key(frm):
            rows.append({"date": d, "orders": x["orders"], "revenue": cents(x["revenue"]), "items": x["items"],
                         "average": cents(x["revenue"] / x["orders"])})
    return 200, {"days": rows}


def _categories(_req):
    by = {}
    for o in sold():
        for l in o["lines"]:
            cat = _prod(l["sku"])["category"]
            by[cat] = by.get(cat, 0) + l["price"] * l["qty"]
    s = 0
    for v in by.values():
        s = s + v
    rows = [{"category": k, "revenue": cents(v), "share": js_round((v / s) * 1000) / 10}
            for k, v in sorted(by.items(), key=lambda kv: kv[1], reverse=True)]
    return 200, {"categories": rows, "total": cents(s)}


def _esc(v):
    s = js_string(v)
    return '"' + s.replace('"', '""') + '"' if re.search(r'[",\n]', s) else s


def _csv(_req):
    lines = []
    for o in store.db.orders:
        note = o["note"] if "note" in o and o["note"] is not UNDEF else UNDEF
        cols = [o["number"], o["status"], o["customer"],
                "; ".join(f"{js_string(l['qty'])}x {l['name']}" for l in o["lines"]),
                fixed(o["price"]["total"]), note]
        lines.append(",".join(_esc(c) for c in cols))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", _daily],
    ["GET", r"^/api/reports/categories$", _categories],
    ["GET", r"^/api/reports/orders\.csv$", _csv],
]
