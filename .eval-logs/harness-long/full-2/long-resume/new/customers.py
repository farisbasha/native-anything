import re

import store
from money import JS_WS, JS_WS_CLASS, UNDEF, js_str, number, prop, truthy, utf16_len

_EMAIL = re.compile(
    "^[^@" + JS_WS_CLASS[1:-1] + "]+@[^@" + JS_WS_CLASS[1:-1] + r"]+\.[a-z]+\Z", re.I | re.A
)


def slug(s):
    s = s.lower()
    s = re.sub(r"[^A-Za-z0-9_" + JS_WS_CLASS[1:-1] + "-]", "", s)
    s = s.strip(JS_WS)
    return re.sub(JS_WS_CLASS + "+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("s.split is not a function")
    return "".join(w[:1] for w in s.split(" ")).upper()


def js_lower(v):
    if not isinstance(v, str):
        raise TypeError("toLowerCase is not a function")
    return v.lower()


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not name.strip(JS_WS):
        errors["name"] = ["is required"]
    elif utf16_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    if email is None or email is UNDEF:
        email = ""
    if not _EMAIL.match(js_str(email)):
        errors["email"] = ["is not an email address"]
    else:
        for c in store.db.customers:
            if c["email"] == js_lower(prop(b, "email")):
                errors["email"] = ["is taken"]
                break
    age = prop(b, "age")
    if age is not UNDEF:
        n = number(age)
        if not (n >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def view(c):
    out = dict(c)
    out["createdAt"] = store.iso(c["createdAt"])
    if "updatedAt" in c:
        out["updatedAt"] = store.iso(c["updatedAt"])
    return out


def _create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    db = store.db
    c = {"id": db.next_customer}
    db.next_customer += 1
    c["name"] = body["name"].strip(JS_WS)
    c["email"] = js_lower(prop(body, "email"))
    c["slug"] = slug(body["name"])
    c["initials"] = initials(body["name"].strip(JS_WS))
    if "age" in body:
        c["age"] = body["age"]
    c["newsletter"] = truthy(prop(body, "newsletter") if prop(body, "newsletter") is not UNDEF else None)
    c["createdAt"] = store.tick()
    db.customers.append(c)
    return 201, {"customer": view(c)}


def _list(req):
    lst = list(reversed(store.db.customers))
    after = number(req.get("after"))
    if truthy(after):
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": [view(c) for c in lst]}


def _get(req):
    ref = req.params[0]
    n = number(ref)
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == ref), None)
    return (200, {"customer": view(c)}) if c else (404, {"error": "no such customer"})


def _patch(req):
    body = req.body
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    name = prop(body, "name")
    if name is not UNDEF and truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if isinstance(body, dict):
        if "newsletter" in body:
            c["newsletter"] = truthy(body["newsletter"])
    elif not isinstance(body, list):
        raise TypeError("cannot use 'in' operator")
    c["updatedAt"] = store.tick()
    return 200, {"customer": view(c)}


ROUTES = [
    ["POST", r"^/api/customers$", _create],
    ["GET", r"^/api/customers$", _list],
    ["GET", r"^/api/customers/(\w+)$", _get],
    ["PATCH", r"^/api/customers/(\d+)$", _patch],
]
