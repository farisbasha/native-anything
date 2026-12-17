import re

import store
from money import UNDEF, WS, clean, has, js_trim, jslen, nullish, prop, to_number, to_str, truthy

db = store.db

_EMAIL = re.compile(r"[^@" + WS + r"]+@[^@" + WS + r"]+\.[a-z]+\Z", re.I | re.ASCII)
_STRIP = re.compile(r"[^\w" + WS + r"-]", re.ASCII)
_SPACES = re.compile("[" + WS + "]+")


def slug(s):
    s = _STRIP.sub("", s.lower())
    return _SPACES.sub("-", js_trim(s))


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(w[0] for w in s.split(" ") if w).upper()


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif jslen(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    es = "" if nullish(email) else to_str(email)
    if not _EMAIL.match(es):
        errors["email"] = ["is not an email address"]
    else:
        if not isinstance(email, str):
            raise TypeError("toLowerCase")
        if any(c["email"] == email.lower() for c in db.customers):
            errors["email"] = ["is taken"]
    age = prop(b, "age")
    if age is not UNDEF:
        a = to_number(age)
        if not (a >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    b = req.body
    errors = validate(b)
    if errors:
        return 422, {"errors": errors}
    name = b["name"]
    c = {
        "id": db.next_customer,
        "name": js_trim(name),
        "email": b["email"].lower(),
        "slug": slug(name),
        "initials": initials(js_trim(name)),
        "age": prop(b, "age"),
        "newsletter": truthy(prop(b, "newsletter")),
        "createdAt": store.tick(),
    }
    db.next_customer += 1
    db.customers.append(c)
    return 201, clean({"customer": c})


def list_(req):
    lst = list(reversed(db.customers))
    after = to_number(req.get("after")) if req.get("after") is not None else 0
    if truthy(after):
        lst = [c for c in lst if c["id"] < after]
    return 200, clean({"customers": lst})


def get(req):
    ref = req.params[0]
    n = to_number(ref)
    c = next((x for x in db.customers if x["id"] == n or x["slug"] == ref), None)
    return (200, clean({"customer": c})) if c else (404, {"error": "no such customer"})


def patch(req):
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
    return 200, clean({"customer": c})


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_],
    ["GET", r"^/api/customers/(\w+)$", get],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
