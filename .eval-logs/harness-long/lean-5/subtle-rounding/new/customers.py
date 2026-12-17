"""Unit "customers": POST, GET /api/customers, GET /api/customers/{ref}, PATCH /api/customers/{id}."""
import re

from products import to_number
from store import db, iso, tick


def js_len(s):
    return len(s.encode("utf-16-le")) // 2


def slug(s):
    s = re.sub(r"[^A-Za-z0-9_\s-]", "", s.lower()).strip()
    return re.sub(r"\s+", "-", s)


def initials(s):
    # an empty word gives undefined, which join() prints as nothing
    return "".join(w[0] if w else "" for w in s.split(" ")).upper()


def validate(b):
    errors = {}
    name = b.get("name")
    if not isinstance(name, str) or not name.strip():
        errors["name"] = ["is required"]
    elif js_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = b.get("email")
    email = "" if email is None else email
    if not re.search(r"^[^@\s]+@[^@\s]+\.[a-z]+\Z", str(email), re.I | re.ASCII):
        errors["email"] = ["is not an email address"]
    elif any(c["email"] == email.lower() for c in db.customers):
        errors["email"] = ["is taken"]
    if "age" in b:
        n = to_number(b["age"])
        if n is None or not n >= 18:
            errors["age"] = ["must be 18 or more"]
    return errors


def out(c):
    o = {**c, "createdAt": iso(c["createdAt"])}
    if "updatedAt" in c:
        o["updatedAt"] = iso(c["updatedAt"])
    return o


def truthy(v):
    return bool(v) or isinstance(v, (list, dict))


def create(req):
    b = req.body
    errors = validate(b)
    if errors:
        return 422, {"errors": errors}
    c = {
        "id": db.next_customer,
        "name": b["name"].strip(),
        "email": b["email"].lower(),
        "slug": slug(b["name"]),
        "initials": initials(b["name"].strip()),
    }
    if "age" in b:
        c["age"] = b["age"]
    c["newsletter"] = truthy(b.get("newsletter"))
    c["createdAt"] = tick()
    db.next_customer += 1
    db.customers.append(c)
    return 201, {"customer": out(c)}


def listing(req):
    xs = sorted(db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = to_number(req.get("after"))
    return 200, {"customers": [out(c) for c in xs if not after or c["id"] < after]}


def get(req):
    ref = req.params[0]
    n = to_number(ref)
    c = next((x for x in db.customers if x["id"] == n or x["slug"] == ref), None)
    return (200, {"customer": out(c)}) if c else (404, {"error": "no such customer"})


def patch(req):
    c = next((x for x in db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    b = req.body
    if b.get("name"):
        c["name"] = b["name"]
        c["initials"] = initials(b["name"])
    if "newsletter" in b:
        c["newsletter"] = truthy(b["newsletter"])
    c["updatedAt"] = tick()
    return 200, {"customer": out(c)}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", listing],
    ["GET", r"^/api/customers/(\w+)$", get],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
