"""Unit "customers"."""
import re

import store
from money import UNDEF, WS, js_number, js_str, js_trim, js_truthy, prop, u16len

_EMAIL = re.compile(r"^[^@" + WS + r"]+@[^@" + WS + r"]+\.[a-z]+\Z", re.I | re.A)


def slug(s):
    s = re.sub(r"[^\w" + WS + r"-]", "", s.lower(), flags=re.A)
    s = js_trim(s)
    return re.sub("[" + WS + "]+", "-", s)


def initials(s):
    return "".join(w[0] for w in s.split(" ") if w).upper()


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    s = "" if email is None or email is UNDEF else js_str(email)
    if not _EMAIL.match(s):
        errors["email"] = ["is not an email address"]
    else:
        if not isinstance(email, str) and store.db.customers:
            raise TypeError("toLowerCase")
        if any(c["email"] == s.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = prop(b, "age")
    if age is not UNDEF:
        n = js_number(age)
        if not (n >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def _create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    name = body["name"]
    c = {"id": store.db.next_customer, "name": js_trim(name), "email": body["email"].lower(), "slug": slug(name),
         "initials": initials(js_trim(name))}
    store.db.next_customer += 1
    age = prop(body, "age")
    if age is not UNDEF:
        c["age"] = age
    c["newsletter"] = js_truthy(prop(body, "newsletter"))
    c["createdAt"] = store.tick()
    store.db.customers.append(c)
    return 201, {"customer": c}


def _list(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after"))
    if after and after == after:
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": lst}


def _one(req):
    n = js_number(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == req.params[0]), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def _patch(req):
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = prop(body, "name")
    if js_truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if isinstance(body, dict) and "newsletter" in body:
        c["newsletter"] = js_truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", _create],
    ["GET", r"^/api/customers$", _list],
    ["GET", r"^/api/customers/(\w+)$", _one],
    ["PATCH", r"^/api/customers/(\d+)$", _patch],
]
