"""Unit "customers" (old/lib/customers.mjs)."""
import math
import re

import store
from money import JS_SPACE, _WS, js_len, norm, to_number, to_string, truthy

UNDEF = object()
_SLUG_STRIP = re.compile(r"[^A-Za-z0-9_" + JS_SPACE + r"-]")
_SPACES = re.compile("[" + JS_SPACE + "]+")
_EMAIL = re.compile(r"[^@" + JS_SPACE + r"]+@[^@" + JS_SPACE + r"]+\.[a-z]+", re.I | re.A)


def prop(b, k):
    """b.k in JS: TypeError for null."""
    if b is None:
        raise TypeError("null")
    return b.get(k, UNDEF) if isinstance(b, dict) else UNDEF


def slug(s):
    s = _SLUG_STRIP.sub("", s.lower()).strip(_WS)
    return _SPACES.sub("-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(w[0] for w in s.split(" ") if w).upper()


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not name.strip(_WS):
        errors["name"] = ["is required"]
    elif js_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    text = "" if email is None or email is UNDEF else (email if isinstance(email, str) else to_string(email))
    if not _EMAIL.fullmatch(text):
        errors["email"] = ["is not an email address"]
    else:
        if not isinstance(email, str):
            raise TypeError("toLowerCase")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = prop(b, "age")
    if age is not UNDEF:
        n = to_number(age)
        if not (n >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def out(c):
    r = dict(c)
    for k in ("createdAt", "updatedAt"):
        if k in r:
            r[k] = store.iso(r[k])
    return r


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    c = {
        "id": store.db.next_customer,
        "name": body["name"].strip(_WS),
        "email": body["email"].lower(),
        "slug": slug(body["name"]),
        "initials": initials(body["name"].strip(_WS)),
    }
    store.db.next_customer += 1
    if "age" in body:
        c["age"] = norm(body["age"])
    c["newsletter"] = truthy(body.get("newsletter"))
    c["createdAt"] = store.tick()
    store.db.customers.append(c)
    return 201, {"customer": out(c)}


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = to_number(req.get("after"))
    if after and not math.isnan(after):
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": [out(c) for c in lst]}


def get_customer(req):
    n = to_number(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == req.params[0]), None)
    return (200, {"customer": out(c)}) if c else (404, {"error": "no such customer"})


def patch_customer(req):
    body = req.body
    c = next((x for x in store.db.customers if x["id"] == to_number(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    name = prop(body, "name")
    if name is not UNDEF and truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if not isinstance(body, (dict, list)):
        raise TypeError("in")
    if isinstance(body, dict) and "newsletter" in body:
        c["newsletter"] = truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, {"customer": out(c)}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch_customer],
]
