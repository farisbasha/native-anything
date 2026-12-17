"""Unit "customers"."""
import re

import store
from money import (NAN, UNDEF, WS, WSC, js_number, js_str, js_trim, nullish, prop, truthy, u16len, u16slice)

EMAIL = re.compile("^[^@" + WSC + "]+@[^@" + WSC + "]+\\.[a-z]+\\Z", re.ASCII | re.IGNORECASE)


def slug(s):
    s = s.lower()
    s = re.sub("[^A-Za-z0-9_" + WSC + "-]", "", s)
    s = js_trim(s)
    return re.sub("[" + WSC + "]+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    out = []
    for w in s.split(" "):
        out.append(u16slice(w, 0, 1) if w else "")
    return "".join(out).upper()


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    email = "" if nullish(email) else email
    if not EMAIL.match(js_str(email)):
        errors["email"] = ["is not an email address"]
    else:
        for c in store.db.customers:
            if not isinstance(email, str):
                raise TypeError("toLowerCase")
            if c["email"] == email.lower():
                errors["email"] = ["is taken"]
                break
    age = prop(b, "age")
    if age is not UNDEF and not (js_number(age) >= 18):
        errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    name = body["name"]
    email = prop(body, "email")
    if not isinstance(email, str):
        raise TypeError("toLowerCase")
    c = {
        "id": store.db.next_customer,
        "name": js_trim(name),
    }
    store.db.next_customer += 1
    c["email"] = email.lower()
    c["slug"] = slug(name)
    c["initials"] = initials(js_trim(name))
    c["age"] = prop(body, "age")
    c["newsletter"] = truthy(prop(body, "newsletter"))
    c["createdAt"] = store.tick()
    store.db.customers.append(c)
    return 201, {"customer": c}


def lst(req):
    after = req.get("after")
    after = js_number(after) if after is not None else 0
    items = list(reversed(store.db.customers))
    if after and after == after:
        items = [c for c in items if c["id"] < after]
    return 200, {"customers": items}


def get(req):
    ref = req.params[0]
    n = js_number(ref)
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == ref), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def patch(req):
    body = req.body
    n = int(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n), None)
    if not c:
        return 404, {"error": "no such customer"}
    name = prop(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if isinstance(body, (str, int, float, bool)):
        raise TypeError("in")
    if isinstance(body, dict) and "newsletter" in body:
        c["newsletter"] = truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", lst],
    ["GET", r"^/api/customers/(\w+)$", get],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
