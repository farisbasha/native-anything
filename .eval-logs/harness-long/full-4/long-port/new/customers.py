"""Unit "customers": port of old/lib/customers.mjs."""
import re

import store
from money import UNDEF, WS_CLASS, js_str, js_trim, nullish, prop, to_number, truthy, u16len, u16slice

EMAIL = re.compile(r"^[^@" + WS_CLASS[1:-1] + r"]+@[^@" + WS_CLASS[1:-1] + r"]+\.[a-z]+\Z", re.I | re.A)


def slug(s):
    s = s.lower()
    s = re.sub(r"[^\w" + WS_CLASS[1:-1] + r"-]", "", s, flags=re.A)
    s = js_trim(s)
    return re.sub(WS_CLASS + "+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(u16slice(w, 0, 1) for w in s.split(" ")).upper()


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    if nullish(email):
        email = ""
    if not EMAIL.match(js_str(email)):
        errors["email"] = ["is not an email address"]
    else:
        if not isinstance(email, str):
            raise TypeError("toLowerCase")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = prop(b, "age")
    if age is not UNDEF:
        n = to_number(age)
        if not n >= 18:
            errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    db = store.db
    c = {"id": db.next_customer}
    db.next_customer += 1
    c["name"] = js_trim(body["name"])
    c["email"] = body["email"].lower()
    c["slug"] = slug(body["name"])
    c["initials"] = initials(js_trim(body["name"]))
    c["age"] = prop(body, "age")
    c["newsletter"] = truthy(prop(body, "newsletter"))
    c["createdAt"] = store.tick()
    db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    raw = req.get("after")
    after = to_number(raw) if raw is not None else 0
    if truthy(after):
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": lst}


def get_customer(req):
    ref = req.params[0]
    n = to_number(ref)
    for c in store.db.customers:
        if c["id"] == n or c["slug"] == ref:
            return 200, {"customer": c}
    return 404, {"error": "no such customer"}


def patch(req):
    body = req.body
    n = to_number(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n), None)
    if not c:
        return 404, {"error": "no such customer"}
    name = prop(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if not isinstance(body, (dict, list)):
        raise TypeError("in operator")
    if isinstance(body, dict) and "newsletter" in body:
        c["newsletter"] = truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
