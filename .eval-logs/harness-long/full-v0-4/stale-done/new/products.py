"""Unit "products": GET /api/products, GET /api/products/{sku}, PATCH /api/products/{sku}/stock."""
import math
import re

from store import db


def view(p):
    return {**p, "available": p["stock"] > 0}


def parse_float(s):
    m = re.match(r"\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)", s or "", re.ASCII)
    return float(m.group(1)) if m else None


def parse_int(s):
    m = re.match(r"\s*([+-]?\d+)", "" if s is None else str(s), re.ASCII)
    return int(m.group(1)) if m else None


def utf16(s):
    return s.encode("utf-16-be")


def list_products(req):
    items = [view(p) for p in db.products]
    q = req.get("q")
    if q:
        items = [p for p in items if q.lower() in p["name"].lower() or q in p["tags"]]
    if req.get("category"):
        items = [p for p in items if p["category"] == req.get("category")]
    top = parse_float(req.get("maxPrice"))
    if top:
        items = [p for p in items if p["price"] <= top]
    sort = req.get("sort")
    if sort == "name":
        items.sort(key=lambda p: utf16(p["name"]))
    if sort == "price":
        items.sort(key=lambda p: p["price"])
    if sort == "-price":
        items.sort(key=lambda p: -p["price"])
    if sort == "stock":
        items.sort(key=lambda p: str(p["stock"]))
    total = len(items)
    limit = min(parse_int(req.get("limit")) or 5, 50)
    page = parse_int(req.get("page")) or 1
    pages = math.ceil(total / limit)
    return 200, {"items": js_slice(items, (page - 1) * limit, page * limit), "total": total, "page": page, "pages": pages}


def js_slice(xs, a, b):
    return xs[a:b]


def get_product(req):
    p = next((x for x in db.products if x["sku"] == req.params[0].lower()), None)
    return (200, {"product": view(p)}) if p else (404, {"error": f"no product {req.params[0]}"})


def to_number(v):
    """Number(v) for JSON values; None for NaN."""
    if v is None:
        return 0
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, (int, float)):
        return v
    if isinstance(v, str):
        s = v.strip()
        if not s:
            return 0
        try:
            return float(s)
        except ValueError:
            return None
    return None


MISSING = object()


def patch_stock(req):
    p = next((x for x in db.products if x["sku"] == req.params[0]), None)
    if not p:
        return 404, {"error": f"no product {req.params[0]}"}
    raw = req.body.get("delta", MISSING)
    delta = None if raw is MISSING else to_number(raw)
    if delta is None or delta != int(delta):
        return 422, {"errors": {"delta": ["must be a whole number"]}}
    p["stock"] = max(0, p["stock"] + int(delta))
    return 200, {"product": view(p)}


ROUTES = [
    ["GET", r"^/api/products$", list_products],
    ["GET", r"^/api/products/([^/]+)$", get_product],
    ["PATCH", r"^/api/products/([^/]+)/stock$", patch_stock],
]
