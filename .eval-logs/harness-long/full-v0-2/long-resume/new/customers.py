"""Unit "customers" (old/lib/customers.mjs)."""
import re

import store
from money import U, WS, get, has, js_len, js_number, js_str, js_trim, truthy

EMAIL = re.compile(r"^[^@" + WS + r"]+@[^@" + WS + r"]+\.[a-z]+\Z", re.I | re.A)


def slug(s):
    s = re.sub(r"[^\w" + WS + r"-]", "", s.lower(), flags=re.A)
    return re.sub("[" + WS + "]+", "-", js_trim(s))


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(w[:1] for w in s.split(" ")).upper()


def validate(b):
    errors = {}
    name = get(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif js_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = get(b, "email")
    if not EMAIL.match(js_str("" if email is None or email is U else email)):
        errors["email"] = ["is not an email address"]
    else:
        if not isinstance(email, str):
            raise TypeError("toLowerCase")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = get(b, "age")
    if age is not U:
        n = js_number(age)
        if not (n >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    db = store.db
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    c = {
        "id": db.next_customer,
        "name": js_trim(body["name"]),
        "email": body["email"].lower(),
        "slug": slug(body["name"]),
        "initials": initials(js_trim(body["name"])),
        "age": get(body, "age"),
        "newsletter": truthy(get(body, "newsletter")),
        "createdAt": None,
    }
    db.next_customer += 1
    c["createdAt"] = store.tick()
    db.customers.append(c)
    return 201, {"customer": c}


def index(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after"))
    return 200, {"customers": [c for c in lst if c["id"] < after] if truthy(after) else lst}


def show(req):
    ref = req.params[0]
    n = js_number(ref)
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == ref), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def patch(req):
    c = next((x for x in store.db.customers if x["id"] == js_number(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = get(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if has(body, "newsletter"):
        c["newsletter"] = truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", index],
    ["GET", r"^/api/customers/(\w+)$", show],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
