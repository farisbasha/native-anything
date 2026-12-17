"""Unit "customers": POST, GET /api/customers, GET /api/customers/{ref}, PATCH /api/customers/{id}."""
import re

import money as js
import store

_S = r"\t\n\r\x0b\x0c \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
_EMAIL = re.compile(rf"^[^@{_S}]+@[^@{_S}]+\.[a-z]+\Z", re.I | re.A)


def slug(s):
    s = s.lower()
    s = re.sub(rf"[^A-Za-z0-9_{_S}-]", "", s)
    s = js.trim(s)
    return re.sub(rf"[{_S}]+", "-", s)


def initials(s):
    return "".join(js.first_unit(w) for w in s.split(" ")).upper()


def validate(b):
    errors = {}
    name = js.prop(b, "name")
    if not isinstance(name, str) or not js.trim(name):
        errors["name"] = ["is required"]
    elif js.utf16_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = js.prop(b, "email")
    probe = "" if email is None or email is js.UNDEFINED else js.to_string(email)
    if not _EMAIL.search(probe):
        errors["email"] = ["is not an email address"]
    else:
        if store.db.customers and not isinstance(email, str):
            raise TypeError("toLowerCase")
        if any(c["email"] == (email.lower() if isinstance(email, str) else None) for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = js.prop(b, "age")
    if age is not js.UNDEFINED:
        n = js.number(age)
        if not (n >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    name = js.prop(body, "name")
    email = js.prop(body, "email")
    if not isinstance(email, str):
        raise TypeError("toLowerCase")
    c = {
        "id": store.db.next_customer,
        "name": js.trim(name),
        "email": email.lower(),
        "slug": slug(name),
        "initials": initials(js.trim(name)),
        "age": js.prop(body, "age"),
        "newsletter": js.truthy(js.prop(body, "newsletter")),
        "createdAt": None,
    }
    store.db.next_customer += 1
    c["createdAt"] = store.iso(store.tick())
    store.db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = list(reversed(store.db.customers))
    after = js.number(req.get("after"))
    return 200, {"customers": [c for c in lst if c["id"] < after] if js.truthy(after) else lst}


def get_customer(req):
    ref = req.params[0]
    n = js.number(ref)
    for c in store.db.customers:
        if c["id"] == n or c["slug"] == ref:
            return 200, {"customer": c}
    return 404, {"error": "no such customer"}


def patch(req):
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = js.prop(body, "name")
    if js.truthy(name):
        c["name"] = name
        if not isinstance(name, str):
            raise TypeError("split")
        c["initials"] = initials(name)
    if not isinstance(body, (dict, list)):
        raise TypeError("in operator")
    if isinstance(body, dict) and "newsletter" in body:
        c["newsletter"] = js.truthy(body["newsletter"])
    c["updatedAt"] = store.iso(store.tick())
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
