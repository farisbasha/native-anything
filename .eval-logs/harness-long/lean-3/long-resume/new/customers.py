"""Unit "customers"."""
import re

import store
from money import UNDEF, WS, getp, jsonable, js_len, js_str, js_trim, nullish, str_to_number, to_number, truthy

_WSRE = re.compile("[" + WS + "]+")
_EMAIL = re.compile("^[^@" + WS + "]+@[^@" + WS + r"]+\.[a-z]+\Z", re.I | re.A)


def slug(s):
    s = s.lower()
    s = re.sub("[^A-Za-z0-9_" + WS + "-]", "", s)
    return _WSRE.sub("-", js_trim(s))


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split is not a function")
    return "".join(w[0] for w in s.split(" ") if w).upper()


def ge(v, n):
    x = to_number(v)
    return x == x and x >= n


def validate(b):
    errors = {}
    name = getp(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif js_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = getp(b, "email")
    text = "" if nullish(email) else js_str(email)
    if not _EMAIL.match(text):
        errors["email"] = ["is not an email address"]
    elif store.db.customers:
        if not isinstance(email, str):
            raise TypeError("toLowerCase is not a function")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = getp(b, "age")
    if age is not UNDEF and not ge(age, 18):
        errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    name = body["name"]
    email = getp(body, "email")
    if not isinstance(email, str):
        raise TypeError("toLowerCase is not a function")
    c = {
        "id": store.db.next_customer,
        "name": js_trim(name),
        "email": email.lower(),
        "slug": slug(name),
        "initials": initials(js_trim(name)),
        "age": getp(body, "age"),
        "newsletter": truthy(getp(body, "newsletter")),
        "createdAt": None,
    }
    store.db.next_customer += 1
    c["createdAt"] = store.tick()
    store.db.customers.append(c)
    return 201, {"customer": jsonable(c)}


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = to_number(req.get("after"))
    if after and after == after:
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": jsonable(lst)}


def get_customer(req):
    ref = req.params[0]
    n = str_to_number(ref)
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == ref), None)
    return (200, {"customer": jsonable(c)}) if c else (404, {"error": "no such customer"})


def patch(req):
    body = req.body
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    name = getp(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if isinstance(body, dict):
        has = "newsletter" in body
    elif isinstance(body, list):
        has = False
    else:
        raise TypeError("cannot use 'in' operator")
    if has:
        c["newsletter"] = truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, {"customer": jsonable(c)}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
