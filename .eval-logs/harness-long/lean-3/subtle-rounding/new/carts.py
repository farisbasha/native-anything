"""Unit "carts": POST /api/carts, GET /api/carts/c{id}, POST .../lines, DELETE .../lines/{sku}."""
from products import parse_int
from store import db, iso, tick


def find_cart(cid):
    return next((c for c in db.carts if c["id"] == f"c{cid}"), None)


def view(c):
    return {
        "id": c["id"],
        "customer": c["customer"],
        "lines": c["lines"],
        "count": sum(l["qty"] for l in c["lines"]),
        "touchedAt": iso(c["touchedAt"]),
    }


def create(req):
    c = {"id": f"c{db.next_cart}", "customer": req.body.get("customer"), "lines": [], "touchedAt": tick()}
    db.next_cart += 1
    db.carts.append(c)
    return 201, {"cart": view(c)}


def get(req):
    c = find_cart(req.params[0])
    return (200, {"cart": view(c)}) if c else (404, {"error": "no such cart"})


def add_line(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    b = req.body
    p = next((x for x in db.products if x["sku"] == b.get("sku")), None)
    if not p:
        return 422, {"errors": {"sku": [f"unknown: {js_str(b)}"]}}
    raw = b.get("qty")
    qty = parse_int(1 if raw is None else raw)
    if qty is None or qty <= 0:
        return 422, {"errors": {"qty": ["must be 1 or more"]}}
    line = next((l for l in c["lines"] if l["sku"] == p["sku"]), None)
    have = line["qty"] if line else 0
    want = qty + have
    if want > p["stock"]:
        return 409, {"error": "not enough stock", "left": p["stock"] - have}
    if line:
        line["qty"] = want
    else:
        c["lines"].append({"sku": p["sku"], "name": p["name"], "qty": qty, "price": p["price"]})
    c["touchedAt"] = tick()
    return (200 if line else 201), {"cart": view(c)}


def js_str(b):
    """The sku as a template string prints it."""
    if "sku" not in b:
        return "undefined"
    v = b["sku"]
    return "null" if v is None else str(v).lower() if isinstance(v, bool) else str(v)


def remove_line(req):
    c = find_cart(req.params[0])
    if not c:
        return 404, {"error": "no such cart"}
    left = [l for l in c["lines"] if l["sku"] != req.params[1]]
    if len(left) < len(c["lines"]):
        c["touchedAt"] = tick()
    c["lines"] = left
    return 204, None


ROUTES = [
    ["POST", r"^/api/carts$", create],
    ["GET", r"^/api/carts/c(\d+)$", get],
    ["POST", r"^/api/carts/c(\d+)/lines$", add_line],
    ["DELETE", r"^/api/carts/c(\d+)/lines/([^/]+)$", remove_line],
]
