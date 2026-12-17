"""Unit "customers"."""
import re

import store
from money import UNDEFINED, WS, get, js_str, js_trim, norm, to_number, truthy

_EMAIL = re.compile(r"^[^@" + re.escape(WS) + r"]+@[^@" + re.escape(WS) + r"]+\.[a-z]+\Z", re.I | re.A)


def slug(s):
    s = s.lower()
    s = re.sub(r"[^A-Za-z0-9_" + re.escape(WS) + r"-]", "", s)
    s = js_trim(s)
    return re.sub("[" + re.escape(WS) + "]+", "-", s)


def initials(s):
    return "".join(w[0] for w in s.split(" ") if w).upper()


def u16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def view(c):
    return store.dates(c)


def validate(b):
    errors = {}
    name = get(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = get(b, "email")
    if email is None or email is UNDEFINED:
        email_s = ""
    else:
        email_s = js_str(email)
    if not _EMAIL.match(email_s):
        errors["email"] = ["is not an email address"]
    else:
        if not isinstance(email, str):
            raise TypeError("toLowerCase is not a function")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = get(b, "age")
    if age is not UNDEFINED:
        a = to_number(age)
        if not (a >= 18):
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
        "name": js_trim(name),
        "email": body["email"].lower(),
        "slug": slug(name),
        "initials": initials(js_trim(name)),
    }
    store.db.next_customer += 1
    if "age" in body:
        c["age"] = norm(body["age"])
    c["newsletter"] = truthy(body.get("newsletter", UNDEFINED))
    c["createdAt"] = store.tick()
    store.db.customers.append(c)
    return 201, {"customer": view(c)}


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = to_number(req.get("after"))
    if after == after and after != 0:
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": [view(c) for c in lst]}


def get_customer(req):
    ref = req.params[0]
    n = to_number(ref)
    for c in store.db.customers:
        if c["id"] == n or c["slug"] == ref:
            return 200, {"customer": view(c)}
    return 404, {"error": "no such customer"}


def patch(req):
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = get(body, "name")
    if truthy(name):
        c["name"] = name
        if not isinstance(name, str):
            raise TypeError("split is not a function")
        c["initials"] = initials(name)
    if not isinstance(body, (dict, list)):
        raise TypeError("cannot use 'in' on a primitive")
    if isinstance(body, dict) and "newsletter" in body:
        c["newsletter"] = truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, {"customer": view(c)}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
