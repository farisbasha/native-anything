"""Unit "customers": POST, GET /api/customers, GET /api/customers/{ref}, PATCH /api/customers/{id}."""
import re

import store
from money import _WS, UNDEF, has, js_number, js_string, prop, truthy

EMAIL = re.compile(r"[^@" + re.escape(_WS) + r"]+@[^@" + re.escape(_WS) + r"]+\.[a-z]+", re.I | re.A)


def slug(s):
    s = s.lower()
    s = re.sub(r"[^A-Za-z0-9_" + re.escape(_WS) + r"-]", "", s)
    s = s.strip(_WS)
    return re.sub(r"[" + re.escape(_WS) + r"]+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("s.split is not a function")
    return "".join(w[:1] for w in s.split(" ")).upper()


def utf16_len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not name.strip(_WS):
        errors["name"] = ["is required"]
    elif utf16_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    text = "" if email is None or email is UNDEF else js_string(email)
    if not EMAIL.fullmatch(text):
        errors["email"] = ["is not an email address"]
    elif any(c["email"] == email.lower() for c in store.db.customers):
        errors["email"] = ["is taken"]
    age = prop(b, "age")
    if age is not UNDEF and not js_number(age) >= 18:
        errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    name = body["name"]
    c = {
        "id": store.db.next_customer,
        "name": name.strip(_WS),
        "email": body["email"].lower(),
        "slug": slug(name),
        "initials": initials(name.strip(_WS)),
        "age": prop(body, "age"),
        "newsletter": truthy(prop(body, "newsletter")),
        "createdAt": None,
    }
    store.db.next_customer += 1
    c["createdAt"] = store.tick()
    store.db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after"))
    return 200, {"customers": [c for c in lst if c["id"] < after] if truthy(after) else lst}


def get_customer(req):
    ref = req.params[0]
    n = js_number(ref)
    for c in store.db.customers:
        if c["id"] == n or c["slug"] == ref:
            return 200, {"customer": c}
    return 404, {"error": "no such customer"}


def patch_customer(req):
    body = req.body
    n = js_number(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n), None)
    if c is None:
        return 404, {"error": "no such customer"}
    name = prop(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if has(body, "newsletter"):
        c["newsletter"] = truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch_customer],
]
