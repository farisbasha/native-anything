"""Unit "customers"."""
import re

import store
from money import UNDEF, WS, jget, tonum, tostr, truthy, u16len

db = store.db

EMAIL = re.compile(r"^[^@" + WS + r"]+@[^@" + WS + r"]+\.[a-zA-Z]+\Z")
WSRE = "[" + WS + "]"


def js_trim(s):
    return re.sub("^" + WSRE + "+|" + WSRE + "+$", "", s)


def slug(s):
    s = re.sub(r"[^A-Za-z0-9_" + WS + "-]", "", s.lower())
    return re.sub(WSRE + "+", "-", js_trim(s))


def initials(s):
    return "".join(w[:1] for w in s.split(" ")).upper()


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
    if not EMAIL.match(tostr(email)):
        errors["email"] = ["is not an email address"]
    elif any(c["email"] == email.lower() for c in db.customers):
        errors["email"] = ["is taken"]
    age = jget(b, "age")
    if age is not UNDEF:
        a = tonum(age)
        if not a >= 18:
            errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    b = req.body
    errors = validate(b)
    if errors:
        return 422, {"errors": errors}
    cid = db.next_customer
    db.next_customer += 1
    name = jget(b, "name")
    c = {
        "id": cid,
        "name": js_trim(name),
        "email": jget(b, "email").lower(),
        "slug": slug(name),
        "initials": initials(js_trim(name)),
    }
    age = jget(b, "age")
    if age is not UNDEF:
        c["age"] = age
    c["newsletter"] = truthy(jget(b, "newsletter"))
    c["createdAt"] = store.iso(store.tick())
    db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = sorted(db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = tonum(req.get("after"))
    if truthy(after):
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": lst}


def get_customer(req):
    n = tonum(req.params[0])
    c = next((x for x in db.customers if x["id"] == n or x["slug"] == req.params[0]), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def patch(req):
    body = req.body
    c = next((x for x in db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    name = jget(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if isinstance(body, dict):
        if "newsletter" in body:
            c["newsletter"] = truthy(body["newsletter"])
    elif not isinstance(body, list):
        raise TypeError("in operator on a primitive")
    c["updatedAt"] = store.iso(store.tick())
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
