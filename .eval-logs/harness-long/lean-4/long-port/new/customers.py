"""Unit "customers": port of old/lib/customers.mjs."""
import re

import store
from money import UNDEF, WS, gv, has, js_number, js_str, js_trim, truthy, u16len, u16slice

EMAIL = re.compile("^[^@" + WS + "]+@[^@" + WS + r"]+\.[a-z]+\Z", re.I | re.A)


def slug(s):
    s = s.lower()
    s = re.sub("[^A-Za-z0-9_" + WS + "-]", "", s)
    s = js_trim(s)
    return re.sub("[" + WS + "]+", "-", s)


def initials(s):
    out = []
    for w in s.split(" "):
        if w:
            out.append(u16slice(w, 0, 1))
    return "".join(out).upper()


def validate(b):
    errors = {}
    name = gv(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = gv(b, "email")
    es = js_str("" if email is None or email is UNDEF else email)
    if not EMAIL.match(es):
        errors["email"] = ["is not an email address"]
    else:
        if store.db.customers and not isinstance(email, str):
            raise TypeError("toLowerCase")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = gv(b, "age")
    if age is not UNDEF:
        n = js_number(age)
        if not (n >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": {k: v for k, v in errors.items()}}
    db = store.db
    cid = db.next_customer
    db.next_customer += 1
    name = body["name"]
    email = gv(body, "email")
    if not isinstance(email, str):
        raise TypeError("toLowerCase")
    c = {
        "id": cid,
        "name": js_trim(name),
        "email": email.lower(),
        "slug": slug(name),
        "initials": initials(js_trim(name)),
        "age": gv(body, "age"),
        "newsletter": truthy(gv(body, "newsletter")),
        "createdAt": store.tick(),
    }
    db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after") if req.get("after") is not None else None)
    if truthy(after):
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": lst}


def get_customer(req):
    n = js_number(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == req.params[0]), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def patch(req):
    body = req.body
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    name = gv(body, "name")
    if truthy(name):
        c["name"] = name
        if not isinstance(name, str):
            raise TypeError("split")
        c["initials"] = initials(name)
    if has(body, "newsletter"):
        c["newsletter"] = truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
