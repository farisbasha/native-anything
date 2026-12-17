"""Unit "reports" (old/lib/reports.mjs)."""
import store
from customers import norm_json
from money import cents, fixed


def sold():
    return [o for o in store.db.orders if o["status"] != "cancelled"]


def js_text(v):
    """String(v) as JavaScript does it."""
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, (int, float)):
        v = norm_json(v)
        if isinstance(v, float):
            from carts import num_str
            s = num_str(v)
            return s if s is not None else str(v)
        return str(v)
    if isinstance(v, list):
        return ",".join("" if x is None else js_text(x) for x in v)
    if isinstance(v, dict):
        return "[object Object]"
    return v


def u16(s):
    return s.encode("utf-16-be", "surrogatepass")


def daily(req):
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
        if u16(d) >= u16(frm):
            rows.append({"date": d, "orders": x["orders"], "items": x["items"], "revenue": cents(x["revenue"]),
                         "average": cents(x["revenue"] / x["orders"])})
    return 200, {"days": norm_json(rows)}


def categories(_req):
    by = {}
    for o in sold():
        for l in o["lines"]:
            cat = next(p for p in store.db.products if p["sku"] == l["sku"])["category"]
            by[cat] = by.get(cat, 0) + l["price"] * l["qty"]
    total = 0
    for v in by.values():
        total += v
    rows = []
    for cat, v in sorted(by.items(), key=lambda kv: -kv[1]):
        share = float("nan") if total == 0 else cents_round(v / total * 1000) / 10
        rows.append({"category": cat, "revenue": cents(v), "share": share})
    return 200, {"categories": norm_json(rows), "total": norm_json(cents(total))}


def cents_round(y):
    import math
    return math.floor(y + 0.5)


def esc(v):
    s = js_text(v)
    return '"' + s.replace('"', '""') + '"' if any(c in s for c in '",\n') else s


def orders_csv(_req):
    lines = []
    for o in store.db.orders:
        cells = [o["number"], o["status"], o["customer"],
                 "; ".join(f"{l['qty']}x {l['name']}" for l in o["lines"]),
                 fixed(o["price"]["total"]), o["note"] if "note" in o else "undefined"]
        lines.append(",".join(esc(c) for c in cells))
    return 200, "\n".join(["number,status,customer,lines,total,note", *lines]) + "\n", "text/csv"


ROUTES = [
    ["GET", r"^/api/reports/daily$", daily],
    ["GET", r"^/api/reports/categories$", categories],
    ["GET", r"^/api/reports/orders\.csv$", orders_csv],
]
