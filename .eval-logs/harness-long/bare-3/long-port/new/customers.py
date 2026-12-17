"""Unit "customers"."""
import re

import store
from money import (UNDEF, WS, js_str, js_to_number, js_trim, js_truthy, jget, len16, nullish, route)

_EMAIL = re.compile(rf"^[^@{WS}]+@[^@{WS}]+\.[a-z]+\Z", re.I | re.A)


def slug(s):
    s = s.lower()
    s = re.sub(rf"[^A-Za-z0-9_{WS}-]", "", s)
    s = js_trim(s)
    return re.sub(rf"[{WS}]+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split is not a function")
    return "".join(w[:1] for w in s.split(" ")).upper()


def validate(b):
    errors = {}
    name = jget(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif len16(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = jget(b, "email")
    if not _EMAIL.match(js_str("" if nullish(email) else email)):
        errors["email"] = ["is not an email address"]
    else:
        if store.db.customers and not isinstance(email, str):
            raise TypeError("toLowerCase is not a function")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = jget(b, "age")
    if age is not UNDEF:
        a = js_to_number(age)
        if not a >= 18:
            errors["age"] = ["must be 18 or more"]
    return errors


def _create(req):
    db = store.db
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    name = body["name"]
    c = {
        "id": db.next_customer,
        "name": js_trim(name),
        "email": body["email"].lower(),
        "slug": slug(name),
        "initials": initials(js_trim(name)),
        "age": body.get("age", UNDEF),
        "newsletter": js_truthy(body.get("newsletter", UNDEF)),
        "createdAt": None,
    }
    db.next_customer += 1
    c["createdAt"] = store.tick()
    db.customers.append(c)
    return 201, {"customer": c}


def _list(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_to_number(req.get("after"))
    return 200, {"customers": [c for c in lst if c["id"] < after] if (after and after == after) else lst}


def _get(req):
    n = js_to_number(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == req.params[0]), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def _patch(req):
    body = req.body
    c = next((x for x in store.db.customers if x["id"] == js_to_number(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    name = jget(body, "name")
    if js_truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if isinstance(body, dict):
        if "newsletter" in body:
            c["newsletter"] = js_truthy(body["newsletter"])
    elif not isinstance(body, list):
        raise TypeError("cannot use 'in' operator")
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", route(_create)],
    ["GET", r"^/api/customers$", route(_list)],
    ["GET", r"^/api/customers/(\w+)$", route(_get)],
    ["PATCH", r"^/api/customers/(\d+)$", route(_patch)],
]
