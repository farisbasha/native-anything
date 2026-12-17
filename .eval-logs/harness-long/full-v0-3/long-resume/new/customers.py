"""Unit "customers": port of old/lib/customers.mjs."""
import re

import store
from money import UNDEF, get, js_in, number, to_str, trim, truthy, u16len, WS, WSC
from store import tick

_EMAIL = re.compile(r"[^@" + WS + r"]+@[^@" + WS + r"]+\.[a-zA-Z]+\Z")


def slug(s):
    s = s.lower()
    s = re.sub(r"[^A-Za-z0-9_" + WS + r"-]", "", s)
    s = trim(s)
    return re.sub(WSC + "+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split is not a function")
    return "".join(w[0] for w in s.split(" ") if w).upper()


def validate(b):
    errors = {}
    name = get(b, "name")
    if not isinstance(name, str) or not trim(name):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = get(b, "email")
    if not _EMAIL.match(to_str("" if (email is None or email is UNDEF) else email)):
        errors["email"] = ["is not an email address"]
    else:
        if not isinstance(email, str):
            raise TypeError("toLowerCase is not a function")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = get(b, "age")
    if age is not UNDEF and not (number(age) >= 18):
        errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    db = store.db
    cid = db.next_customer
    db.next_customer += 1
    c = {
        "id": cid,
        "name": trim(body["name"]),
        "email": body["email"].lower(),
        "slug": slug(body["name"]),
        "initials": initials(trim(body["name"])),
        "age": get(body, "age"),
        "newsletter": truthy(get(body, "newsletter")),
        "createdAt": tick(),
    }
    db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    raw = req.get("after")
    after = number(raw)
    if truthy(after):
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": lst}


def get_customer(req):
    ref = req.params[0]
    n = number(ref)
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == ref), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def patch(req):
    c = next((x for x in store.db.customers if x["id"] == number(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = get(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if js_in("newsletter", body):
        c["newsletter"] = truthy(body["newsletter"])
    c["updatedAt"] = tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
