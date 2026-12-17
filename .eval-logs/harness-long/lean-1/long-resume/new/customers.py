"""Unit "customers"."""
import re

import store
from money import UNDEF, WS, g, has, js_len, js_number, js_str, js_trim, js_truthy, parse_int

EMAIL = re.compile(r"[^@" + WS + r"]+@[^@" + WS + r"]+\.[a-z]+\Z", re.I | re.A)


def slug(s):
    s = re.sub(r"[^A-Za-z0-9_" + WS + r"-]", "", s.lower())
    return re.sub("[" + WS + "]+", "-", js_trim(s))


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(w[:1] for w in s.split(" ")).upper()


def validate(b):
    errors = {}
    name = g(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif js_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = g(b, "email")
    probe = "" if (email is None or email is UNDEF) else js_str(email)
    if not EMAIL.match(probe):
        errors["email"] = ["is not an email address"]
    else:
        if store.db.customers and not isinstance(email, str):
            raise TypeError("toLowerCase")
        if any(c["email"] == (email.lower() if isinstance(email, str) else None) for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = g(b, "age")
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
    if not isinstance(body["email"], str):
        raise TypeError("toLowerCase")
    c = {
        "id": store.db.next_customer,
        "name": js_trim(body["name"]),
        "email": body["email"].lower(),
        "slug": slug(body["name"]),
        "initials": initials(js_trim(body["name"])),
        "age": g(body, "age"),
        "newsletter": js_truthy(g(body, "newsletter")),
    }
    store.db.next_customer += 1
    c["createdAt"] = store.tick()
    store.db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after"))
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
    body = req.body
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    name = g(body, "name")
    if js_truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if has(body, "newsletter"):
        c["newsletter"] = js_truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
