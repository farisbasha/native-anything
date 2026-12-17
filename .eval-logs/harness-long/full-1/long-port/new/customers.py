"""Unit "customers": port of old/lib/customers.mjs."""
import math
import re

import store
from money import (UNDEF, WS_RE, NOT_WS_RE, first_unit, get, has, js_len, js_str, js_tonumber, js_trim, js_truthy)

_EMAIL = re.compile(r"^[^@" + WS_RE[1:-1] + r"]+@[^@" + WS_RE[1:-1] + r"]+\.[a-z]+\Z", re.I | re.A)
_STRIP = re.compile(r"[^\w" + WS_RE[1:-1] + r"-]", re.A)
_SPACES = re.compile(WS_RE + "+")


def slug(s):
    s = _STRIP.sub("", s.lower())
    return _SPACES.sub("-", js_trim(s))


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split is not a function")
    return "".join(first_unit(w) for w in s.split(" ")).upper()


def validate(b):
    errors = {}
    name = get(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif js_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = get(b, "email")
    if email is None or email is UNDEF:
        email = ""
    if not _EMAIL.match(js_str(email)):
        errors["email"] = ["is not an email address"]
    else:
        for c in store.db.customers:
            if not isinstance(email, str):
                raise TypeError("toLowerCase is not a function")
            if c["email"] == email.lower():
                errors["email"] = ["is taken"]
                break
    age = get(b, "age")
    if age is not UNDEF and not js_tonumber(age) >= 18:
        errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    db = store.db
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    name = get(body, "name")
    email = get(body, "email")
    cid = db.next_customer
    db.next_customer += 1  # the id is taken first in the original's object literal
    if not isinstance(email, str):
        raise TypeError("toLowerCase is not a function")
    c = {
        "id": cid,
        "name": js_trim(name),
        "email": email.lower(),
        "slug": slug(name),
        "initials": initials(js_trim(name)),
        "age": get(body, "age"),
        "newsletter": js_truthy(get(body, "newsletter")),
        "createdAt": None,
    }
    c["createdAt"] = store.tick()
    db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_tonumber(req.get("after"))
    if js_truthy(after):
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": lst}


def get_customer(req):
    n = js_tonumber(req.params[0])
    for c in store.db.customers:
        if c["id"] == n or c["slug"] == req.params[0]:
            return 200, {"customer": c}
    return 404, {"error": "no such customer"}


def patch(req):
    n = js_tonumber(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = get(body, "name")
    if js_truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if has(body, "newsletter"):
        c["newsletter"] = js_truthy(get(body, "newsletter"))
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
