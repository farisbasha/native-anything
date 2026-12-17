"""Unit "customers" (old/lib/customers.mjs)."""
import re

from money import (UNDEF, WSC, JsError, js_number, js_str, js_trim, js_truthy, lower, prop, utf16_len)
from store import db, tick


def slug(s):
    s = s.lower()
    s = re.sub(r"[^A-Za-z0-9_" + WSC + r"-]", "", s)
    s = js_trim(s)
    return re.sub(r"[" + WSC + r"]+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise JsError("split is not a function")
    return "".join(w[0] for w in s.split(" ") if w).upper()


_EMAIL = re.compile(r"^[^@" + WSC + r"]+@[^@" + WSC + r"]+\.[a-zA-Z]+\Z")


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif utf16_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    if not _EMAIL.match("" if (email is None or email is UNDEF) else js_str(email)):
        errors["email"] = ["is not an email address"]
    elif any(c["email"] == lower(email) for c in db.customers):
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
    name = prop(body, "name")
    c = {
        "id": db.next_customer,
        "name": js_trim(name),
        "email": lower(prop(body, "email")),
        "slug": slug(name),
        "initials": initials(js_trim(name)),
        "age": prop(body, "age"),
        "newsletter": js_truthy(prop(body, "newsletter")),
        "createdAt": None,
    }
    db.next_customer += 1
    c["createdAt"] = tick()
    db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = sorted(db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after")) if req.get("after") is not None else 0.0
    if after and after == after:
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": lst}


def get_customer(req):
    ref = req.params[0]
    n = js_number(ref)
    for c in db.customers:
        if c["id"] == n or c["slug"] == ref:
            return 200, {"customer": c}
    return 404, {"error": "no such customer"}


def patch(req):
    n = js_number(req.params[0])
    c = next((x for x in db.customers if x["id"] == n), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = prop(body, "name")
    if js_truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if not isinstance(body, (dict, list)):
        raise JsError("'in' on a non-object")
    if isinstance(body, dict) and "newsletter" in body:
        c["newsletter"] = js_truthy(body["newsletter"])
    c["updatedAt"] = tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
