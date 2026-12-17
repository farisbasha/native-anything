"""Unit "customers"."""
import re

import store
from money import UNDEF, WS, has_key, js_len, js_number, js_str, js_trim, prop, res, truthy

_EMAIL = re.compile(rf"^[^@{WS}]+@[^@{WS}]+\.[a-z]+\Z", re.I | re.A)


def slug(s):
    s = s.lower()
    s = re.sub(rf"[^\w{WS}-]", "", s, flags=re.A)
    s = js_trim(s)
    return re.sub(rf"[{WS}]+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(w[0] for w in s.split(" ") if w).upper()


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif js_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    text = "" if email is None or email is UNDEF else js_str(email)
    if not _EMAIL.match(text):
        errors["email"] = ["is not an email address"]
    else:
        if store.db.customers and not isinstance(email, str):
            raise TypeError("toLowerCase")
        if any(c["email"] == (email.lower() if isinstance(email, str) else None) for c in store.db.customers):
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
        return res(422, {"errors": errors})
    cid = store.db.next_customer
    store.db.next_customer += 1
    email = body["email"]
    if not isinstance(email, str):
        raise TypeError("toLowerCase")
    name = body["name"]
    c = {
        "id": cid,
        "name": js_trim(name),
        "email": email.lower(),
        "slug": slug(name),
        "initials": initials(js_trim(name)),
        "age": prop(body, "age"),
        "newsletter": truthy(prop(body, "newsletter")),
        "createdAt": store.tick(),
    }
    store.db.customers.append(c)
    return res(201, {"customer": c})


def list_customers(req):
    items = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after"))
    if truthy(after):
        items = [c for c in items if c["id"] < after]
    return res(200, {"customers": items})


def get_customer(req):
    ref = req.params[0]
    n = js_number(ref)
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == ref), None)
    return res(200, {"customer": c}) if c else res(404, {"error": "no such customer"})


def patch(req):
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return res(404, {"error": "no such customer"})
    body = req.body
    name = prop(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if has_key(body, "newsletter"):
        c["newsletter"] = truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return res(200, {"customer": c})


ROUTES = [
    ["POST", r"^/api/customers\Z", create],
    ["GET", r"^/api/customers\Z", list_customers],
    ["GET", r"^/api/customers/(\w+)\Z", get_customer],
    ["PATCH", r"^/api/customers/(\d+)\Z", patch],
]
