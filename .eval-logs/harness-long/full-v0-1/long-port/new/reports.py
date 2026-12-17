"""Unit "reports"."""
import store
from money import cents, fixed, js_str, norm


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
    rows = [
        {"date": d, **x, "revenue": cents(x["revenue"]), "average": cents(x["revenue"] / x["orders"])}
        for d, x in days.items()
        if d >= frm
    ]
    return 200, norm({"days": rows})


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
        {"category": c, "revenue": cents(v), "share": __import__("math").floor((v / total) * 1000 + 0.5) / 10}
        for c, v in sorted(by.items(), key=lambda kv: -kv[1])
    ]
    return 200, norm({"categories": rows, "total": cents(total)})


def esc(v):
    s = js_str(v)
    if any(ch in s for ch in '",\n'):
        return '"' + s.replace('"', '""') + '"'
    return s


def csv(req):
    from money import UNDEFINED

    lines = [
        ",".join(
            esc(v)
            for v in [
                o["number"],
                o["status"],
                o["customer"],
                "; ".join(f"{l['qty']}x {l['name']}" for l in o["lines"]),
                fixed(o["price"]["total"]),
                o.get("note", UNDEFINED),
            ]
        )
        for o in store.db.orders
    ]
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", daily],
    ["GET", r"^/api/reports/categories$", categories],
    ["GET", r"^/api/reports/orders\.csv$", csv],
]
