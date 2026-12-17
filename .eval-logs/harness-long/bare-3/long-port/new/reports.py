"""Unit "reports"."""
import store
from money import UNDEF, cents, fixed, js_round, js_str, route


def sold():
    return [o for o in store.db.orders if o["status"] != "cancelled"]


def u16(s):
    return s.encode("utf-16-be", "surrogatepass")


def _daily(req):
    days = {}
    for o in sold():
        d = store.iso(o["placedAt"])[:10]
        x = days.setdefault(d, {"orders": 0, "revenue": 0, "items": 0})
        x["orders"] += 1
        x["revenue"] += o["price"]["total"]
        x["items"] += sum(l["qty"] for l in o["lines"])
    frm = req.get("from")
    frm = "" if frm is None else frm
    rows = [
        {"date": d, "orders": x["orders"], "revenue": cents(x["revenue"]), "items": x["items"],
         "average": cents(x["revenue"] / x["orders"])}
        for d, x in days.items()
        if u16(d) >= u16(frm)
    ]
    return 200, {"days": rows}


def _categories(_req):
    by = {}
    prods = {p["sku"]: p for p in store.db.products}
    for o in sold():
        for l in o["lines"]:
            cat = prods[l["sku"]]["category"]
            by[cat] = by.get(cat, 0) + l["price"] * l["qty"]
    total = 0
    for v in by.values():
        total = total + v
    rows = [
        {"category": c, "revenue": cents(v), "share": js_round(v / total * 1000) / 10}
        for c, v in sorted(by.items(), key=lambda kv: kv[1], reverse=True)
    ]
    return 200, {"categories": rows, "total": cents(total)}


def _csv(_req):
    def esc(v):
        s = js_str(v)
        return '"' + s.replace('"', '""') + '"' if any(ch in s for ch in '",\n') else s

    lines = []
    for o in store.db.orders:
        cells = [
            o["number"], o["status"], o["customer"],
            "; ".join(f"{js_str(l['qty'])}x {l['name']}" for l in o["lines"]),
            fixed(o["price"]["total"]), o["note"],
        ]
        lines.append(",".join(esc(c) for c in cells))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", route(_daily)],
    ["GET", r"^/api/reports/categories$", route(_categories)],
    ["GET", r"^/api/reports/orders\.csv$", route(_csv)],
]
