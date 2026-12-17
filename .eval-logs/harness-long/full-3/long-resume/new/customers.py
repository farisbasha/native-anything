"""Unit "customers" (old/lib/customers.mjs)."""
import re

from money import MISSING, WS, get, has, js_number, js_string, js_trim, js_truthy, utf16_len
from store import db, iso, tick

_SLUG_DROP = re.compile(r"[^A-Za-z0-9_" + WS + r"-]")
_SPACES = re.compile(r"[" + WS + r"]+")
_EMAIL = re.compile(r"^[^@" + WS + r"]+@[^@" + WS + r"]+\.[a-z]+\Z", re.ASCII | re.IGNORECASE)


def slug(s):
    return _SPACES.sub("-", js_trim(_SLUG_DROP.sub("", s.lower())))


def initials(s):
    if not isinstance(s, str):
        raise TypeError("s.split is not a function")
    return "".join(w[0] for w in s.split(" ") if w).upper()


def validate(b):
    errors = {}
    name = get(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif utf16_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = get(b, "email")
    if email is None or email is MISSING:
        email = ""
    if not _EMAIL.match(js_string(email)):
        errors["email"] = ["is not an email address"]
    else:
        if db.customers and not isinstance(email, str):
            raise TypeError("toLowerCase is not a function")
        if any(c["email"] == email.lower() for c in db.customers):
            errors["email"] = ["is taken"]
    age = get(b, "age")
    if age is not MISSING:
        n = js_number(age)
        if not (n >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    cid = db.next_customer
    db.next_customer += 1
    name = body["name"]
    c = {
        "id": cid,
        "name": js_trim(name),
        "email": body["email"].lower(),
        "slug": slug(name),
        "initials": initials(js_trim(name)),
        "age": get(body, "age"),
        "newsletter": js_truthy(get(body, "newsletter")),
        "createdAt": iso(tick()),
    }
    db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = sorted(db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after") if req.get("after") is not None else None)
    return 200, {"customers": [c for c in lst if c["id"] < after] if (after == after and after != 0) else lst}


def get_customer(req):
    ref = req.params[0]
    n = js_number(ref)
    c = next((x for x in db.customers if x["id"] == n or x["slug"] == ref), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def patch(req):
    body = req.body
    c = next((x for x in db.customers if x["id"] == js_number(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    if js_truthy(get(body, "name")):
        c["name"] = body["name"]
        c["initials"] = initials(body["name"])
    if has(body, "newsletter"):
        c["newsletter"] = js_truthy(body["newsletter"])
    c["updatedAt"] = iso(tick())
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
