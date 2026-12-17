"""Unit "customers"."""
import re

from money import UNDEF, WS, WSCLASS, js_len, js_number, js_str, js_trim, nullish, prop, truthy
from store import db, tick

EMAIL = re.compile(r"[^@" + WSCLASS + r"]+@[^@" + WSCLASS + r"]+\.[a-zA-Z]+\Z")
SLUG_DROP = re.compile(r"[^A-Za-z0-9_" + WSCLASS + r"-]")
SLUG_WS = re.compile("[" + WSCLASS + "]+")


def slug(s):
    return SLUG_WS.sub("-", js_trim(SLUG_DROP.sub("", s.lower())))


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(w[0] for w in s.split(" ") if w).upper()


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif js_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    if not EMAIL.match(js_str(nullish(email, ""))):
        errors["email"] = ["is not an email address"]
    elif any(c["email"] == email.lower() for c in db.customers):
        errors["email"] = ["is taken"]
    age = prop(b, "age")
    if age is not UNDEF and not (js_number(age) >= 18):
        errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    cid = db.next_customer
    db.next_customer += 1
    name = js_trim(body["name"])
    email = body["email"].lower()  # raises for a non-string email, as the original does
    c = {
        "id": cid,
        "name": name,
        "email": email,
        "slug": slug(body["name"]),
        "initials": initials(js_trim(body["name"])),
        "age": prop(body, "age"),
        "newsletter": truthy(prop(body, "newsletter")),
        "createdAt": tick(),
    }
    db.customers.append(c)
    return 201, {"customer": c}


def list_all(req):
    lst = sorted(db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after"))
    return 200, {"customers": [c for c in lst if c["id"] < after] if truthy(after) else lst}


def get_one(req):
    n = js_number(req.params[0])
    for c in db.customers:
        if c["id"] == n or c["slug"] == req.params[0]:
            return 200, {"customer": c}
    return 404, {"error": "no such customer"}


def patch(req):
    body = req.body
    n = int(req.params[0])
    c = next((x for x in db.customers if x["id"] == n), None)
    if not c:
        return 404, {"error": "no such customer"}
    name = prop(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if isinstance(body, dict):
        has = "newsletter" in body
    elif isinstance(body, list):
        has = False
    else:
        raise TypeError("in")
    if has:
        c["newsletter"] = truthy(body["newsletter"])
    c["updatedAt"] = tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_all],
    ["GET", r"^/api/customers/(\w+)$", get_one],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
