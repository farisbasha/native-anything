"""Unit "customers"."""
import re

import store
from money import UNDEF, WS, bget, js_number, js_tostring, truthy, u16len

_EMAIL = re.compile(r"[^@" + WS + r"]+@[^@" + WS + r"]+\.[a-zA-Z]+")
_STRIP = "".join(c for c in WS if c != "\u2000" or True)


def trim(s):
    return s.strip(WS)


def slug(s):
    s = re.sub(r"[^A-Za-z0-9_" + WS + r"-]", "", s.lower())
    return re.sub("[" + WS + "]+", "-", trim(s))


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(w[0] if w else "" for w in s.split(" ")).upper()


def validate(b):
    errors = {}
    name = bget(b, "name")
    if not isinstance(name, str) or not trim(name):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = bget(b, "email")
    es = js_tostring("" if email is None or email is UNDEF else email)
    if not _EMAIL.fullmatch(es):
        errors["email"] = ["is not an email address"]
    else:
        if store.db.customers and not isinstance(email, str):
            raise TypeError("toLowerCase")
        if any(c["email"] == es.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = bget(b, "age")
    if age is not UNDEF:
        n = js_number(age)
        if not (n >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    b = req.body
    errors = validate(b)
    if errors:
        return 422, {"errors": errors}
    name = b["name"]
    cid = store.db.next_customer
    store.db.next_customer += 1  # bumped before the email is lower-cased (which can throw)
    c = {
        "id": cid,
        "name": trim(name),
        "email": b["email"].lower(),
        "slug": slug(name),
        "initials": initials(trim(name)),
        "age": b.get("age", UNDEF),
        "newsletter": truthy(b.get("newsletter", UNDEF)),
    }
    c["createdAt"] = store.iso(store.tick())
    store.db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = list(reversed(store.db.customers))
    a = req.get("after")
    after = js_number(a) if a is not None else 0
    if after and after == after:
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": lst}


def get_customer(req):
    ref = req.params[0]
    n = js_number(ref)
    for c in store.db.customers:
        if c["id"] == n or c["slug"] == ref:
            return 200, {"customer": c}
    return 404, {"error": "no such customer"}


def patch(req):
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = bget(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if body is not None and not isinstance(body, (dict, list)):
        raise TypeError("in")
    if isinstance(body, dict) and "newsletter" in body:
        c["newsletter"] = truthy(body["newsletter"])
    c["updatedAt"] = store.iso(store.tick())
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
