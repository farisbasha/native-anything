"""Unit "customers" (old/lib/customers.mjs)."""
import math
import re

import store
from money import JS_UNDEF, _WS, js_number, js_tostring_item, js_truthy, js_trim, len16

_EMAIL = re.compile(r"^[^@" + _WS + r"]+@[^@" + _WS + r"]+\.[A-Za-z]+\Z")
_STRIP = re.compile(r"[^A-Za-z0-9_" + _WS + r"-]")
_SPACES = re.compile("[" + _WS + "]+")


def slug(s):
    s = _STRIP.sub("", s.lower())
    return _SPACES.sub("-", js_trim(s))


def _first_unit(w):
    if not w:
        return ""
    c = w[0]
    if ord(c) > 0xFFFF:
        return chr(0xD800 + ((ord(c) - 0x10000) >> 10))
    return c


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split is not a function")
    return "".join(_first_unit(w) for w in s.split(" ")).upper()


def _get(b, k):
    return b.get(k, JS_UNDEF) if isinstance(b, dict) else JS_UNDEF


def validate(b):
    if b is None:
        raise TypeError("null body")
    errors = {}
    name = _get(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif len16(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = _get(b, "email")
    estr = "" if email is JS_UNDEF or email is None else (email if isinstance(email, str) else js_tostring_item(email))
    if not _EMAIL.match(estr):
        errors["email"] = ["is not an email address"]
    else:
        if store.db.customers and not isinstance(email, str):
            raise TypeError("toLowerCase is not a function")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = _get(b, "age")
    if age is not JS_UNDEF and not (js_number(age) >= 18):
        errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    if not isinstance(body["email"], str):
        raise TypeError("toLowerCase is not a function")
    c = {
        "id": store.db.next_customer,
        "name": js_trim(body["name"]),
        "email": body["email"].lower(),
        "slug": slug(body["name"]),
        "initials": initials(js_trim(body["name"])),
        "age": body.get("age", JS_UNDEF),
        "newsletter": js_truthy(body.get("newsletter", JS_UNDEF)),
        "createdAt": store.tick(),
    }
    store.db.next_customer += 1
    store.db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    q = req.get("after")
    after = js_number(q) if q is not None else 0
    if after != 0 and not (isinstance(after, float) and math.isnan(after)):
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": lst}


def get_customer(req):
    ref = req.params[0]
    n = js_number(ref)
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == ref), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def patch(req):
    body = req.body
    n = js_number(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n), None)
    if not c:
        return 404, {"error": "no such customer"}
    if body is None:
        raise TypeError("null body")
    if isinstance(body, dict):
        nm = body.get("name", JS_UNDEF)
        if js_truthy(nm):
            c["name"] = nm
            c["initials"] = initials(nm)
        if "newsletter" in body:
            c["newsletter"] = js_truthy(body["newsletter"])
    elif not isinstance(body, list):
        raise TypeError("cannot use 'in' operator")
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
