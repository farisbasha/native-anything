"""Unit "customers": POST, GET /api/customers, GET /api/customers/{ref}, PATCH /api/customers/{id}."""
import re

import store
from money import UNDEF, WS_CLASS, has, js_len, js_number, js_tostring, js_trim, prop, truthy
from store import db


def slug(s):
    s = s.lower()
    s = re.sub(rf"[^A-Za-z0-9_{WS_CLASS}-]", "", s)
    s = js_trim(s)
    return re.sub(rf"[{WS_CLASS}]+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(w[:1] for w in s.split(" ")).upper()


EMAIL = re.compile(rf"^[^@{WS_CLASS}]+@[^@{WS_CLASS}]+\.[a-z]+\Z", re.I | re.A)


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif js_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    email_s = "" if email is None or email is UNDEF else js_tostring(email)
    if not EMAIL.match(email_s):
        errors["email"] = ["is not an email address"]
    else:
        if not isinstance(email, str):
            if db.customers:
                raise TypeError("toLowerCase")
        elif any(c["email"] == email.lower() for c in db.customers):
            errors["email"] = ["is taken"]
    age = prop(b, "age")
    if age is not UNDEF:
        n = js_number(age)
        if not (n >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    name = body["name"]
    cid = db.next_customer
    db.next_customer += 1
    c = {
        "id": cid,
        "name": js_trim(name),
        "email": body["email"].lower(),
        "slug": slug(name),
        "initials": initials(js_trim(name)),
    }
    if "age" in body:
        c["age"] = body["age"]
    c["newsletter"] = truthy(prop(body, "newsletter"))
    c["createdAt"] = store.tick()
    db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = sorted(db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after"))
    if after == after and after != 0:
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": lst}


def get_customer(req):
    n = js_number(req.params[0])
    c = next((x for x in db.customers if x["id"] == n or x["slug"] == req.params[0]), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def patch_customer(req):
    c = next((x for x in db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = prop(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if has(body, "newsletter"):
        c["newsletter"] = truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch_customer],
]
