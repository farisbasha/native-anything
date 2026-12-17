"""Unit "customers" (old/lib/customers.mjs)."""
import re

import store
from money import WS, has, js_len, js_number, js_tostring, js_trim, prop, truthy

_S = "[" + WS + "]"
_EMAIL = re.compile("^[^@" + WS + "]+@[^@" + WS + r"]+\.[a-z]+\Z", re.I | re.ASCII)


def slug(s):
    s = re.sub("[^\\w" + WS + "-]", "", s.lower(), flags=re.ASCII)
    return re.sub(_S + "+", "-", js_trim(s))


def initials(s):
    return "".join(w[:1] for w in s.split(" ")).upper()


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif js_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    if not _EMAIL.search(js_tostring("" if email is None else email)):
        errors["email"] = ["is not an email address"]
    elif any(c["email"] == email.lower() for c in store.db.customers):
        errors["email"] = ["is taken"]
    if has(b, "age") and not (js_number(b["age"]) >= 18):
        errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    c = {"id": store.db.next_customer, "name": js_trim(body["name"]), "email": body["email"].lower(),
         "slug": slug(body["name"]), "initials": initials(js_trim(body["name"]))}
    store.db.next_customer += 1
    if "age" in body:
        c["age"] = body["age"]
    c["newsletter"] = truthy(prop(body, "newsletter"))
    c["createdAt"] = store.tick()
    store.db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after"))
    return 200, {"customers": [c for c in lst if c["id"] < after] if truthy(after) else lst}


def get_customer(req):
    n = js_number(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == req.params[0]), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def patch(req):
    body = req.body
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    if truthy(prop(body, "name")):
        c["name"] = body["name"]
        c["initials"] = initials(body["name"])
    if has(body, "newsletter"):
        c["newsletter"] = truthy(prop(body, "newsletter"))
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
