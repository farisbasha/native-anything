"""Unit "customers"."""
import re

import store
from money import UNDEF, JsError, WSC, jget, js_number, js_str, js_trim, nullish, truthy, utf16_len

_EMAIL = re.compile(f"[^@{WSC}]+@[^@{WSC}]+\\.[a-z]+", re.I | re.A)


def slug(s):
    s = re.sub(f"[^A-Za-z0-9_{WSC}-]", "", s.lower())
    return re.sub(f"[{WSC}]+", "-", js_trim(s))


def initials(s):
    if not isinstance(s, str):
        raise JsError("split is not a function")
    out = []
    for w in s.split(" "):
        if w:
            c = w[0]
            if ord(c) > 0xFFFF:
                c = chr(0xD800 + ((ord(c) - 0x10000) >> 10))
            out.append(c)
    return "".join(out).upper()


def validate(b):
    errors = {}
    name = jget(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif utf16_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = jget(b, "email")
    text = "" if nullish(email) else js_str(email)
    if not _EMAIL.fullmatch(text):
        errors["email"] = ["is not an email address"]
    elif store.db.customers:
        if not isinstance(email, str):
            raise JsError("toLowerCase is not a function")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = jget(b, "age")
    if age is not UNDEF:
        n = js_number(age)
        if not n >= 18:
            errors["age"] = ["must be 18 or more"]
    return errors


def _create(req):
    b = req.body
    errors = validate(b)
    if errors:
        return 422, {"errors": errors}
    cid = store.db.next_customer
    store.db.next_customer += 1
    name, email = jget(b, "name"), jget(b, "email")
    if not isinstance(email, str):
        raise JsError("toLowerCase is not a function")
    c = {"id": cid, "name": js_trim(name), "email": email.lower(), "slug": slug(name), "initials": initials(js_trim(name))}
    age = jget(b, "age")
    if age is not UNDEF:
        c["age"] = age
    c["newsletter"] = truthy(jget(b, "newsletter"))
    c["createdAt"] = store.tick()
    store.db.customers.append(c)
    return 201, {"customer": c}


def _list(req):
    lst = list(reversed(store.db.customers))
    after = js_number(req.get("after"))
    if truthy(after):
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": lst}


def _get(req):
    n = js_number(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == req.params[0]), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def _patch(req):
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = jget(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if isinstance(body, dict):
        if "newsletter" in body:
            c["newsletter"] = truthy(body["newsletter"])
    elif not isinstance(body, list):
        raise JsError("in operator on a primitive")
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", _create],
    ["GET", r"^/api/customers$", _list],
    ["GET", r"^/api/customers/(\w+)$", _get],
    ["PATCH", r"^/api/customers/(\d+)$", _patch],
]
