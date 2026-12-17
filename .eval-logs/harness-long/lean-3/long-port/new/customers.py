"""Unit "customers"."""
import re

import store
from money import (UNDEF, WS, WS_CLASS, NOT_WS_CLASS, jget, jhas, js_number, js_string, js_trim, truthy, u16len)

EMAIL = re.compile(r"^[^@" + WS + r"]+@[^@" + WS + r"]+\.[a-z]+\Z", re.I | re.A)


def slug(s):
    s = s.lower()
    s = re.sub(r"[^\w" + WS + r"-]", "", s, flags=re.A)
    s = js_trim(s)
    return re.sub(WS_CLASS + "+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split is not a function")
    return "".join(w[0] for w in s.split(" ") if w).upper()


def validate(b):
    errors = {}
    name = jget(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = jget(b, "email")
    if email is None or email is UNDEF:
        email = ""
    if not EMAIL.match(js_string(email)):
        errors["email"] = ["is not an email address"]
    else:
        for c in store.db.customers:
            if not isinstance(email, str):
                raise TypeError("toLowerCase")
            if c["email"] == email.lower():
                errors["email"] = ["is taken"]
                break
    age = jget(b, "age")
    if age is not UNDEF and not (js_number(age) >= 18):
        errors["age"] = ["must be 18 or more"]
    return errors


def _create(req):
    db = store.db
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    cid = db.next_customer
    db.next_customer += 1
    name = jget(body, "name")
    email = jget(body, "email")
    if not isinstance(email, str):
        raise TypeError("toLowerCase")
    c = {
        "id": cid,
        "name": js_trim(name),
        "email": email.lower(),
        "slug": slug(name),
        "initials": initials(js_trim(name)),
        "age": jget(body, "age"),
        "newsletter": truthy(jget(body, "newsletter")),
        "createdAt": store.tick(),
    }
    db.customers.append(c)
    return 201, {"customer": c}


def _list(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after")) if req.get("after") is not None else 0.0
    if after and after == after:
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": lst}


def _get(req):
    ref = req.params[0]
    n = js_number(ref)
    for c in store.db.customers:
        if c["id"] == n or c["slug"] == ref:
            return 200, {"customer": c}
    return 404, {"error": "no such customer"}


def _patch(req):
    n = js_number(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = jget(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if jhas(body, "newsletter"):
        c["newsletter"] = truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", _create],
    ["GET", r"^/api/customers$", _list],
    ["GET", r"^/api/customers/(\w+)$", _get],
    ["PATCH", r"^/api/customers/(\d+)$", _patch],
]
