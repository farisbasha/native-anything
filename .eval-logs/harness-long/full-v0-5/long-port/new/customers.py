"""Unit "customers" (old/lib/customers.mjs)."""
import re

import store
from money import UNDEF, WS_CLASS, js_len, js_number, js_str, js_trim, js_truthy, norm, prop

_EMAIL = re.compile(
    r"^[^@" + WS_CLASS[1:-1] + r"]+@[^@" + WS_CLASS[1:-1] + r"]+\.[a-z]+\Z", re.I | re.A
)
_NOT_SLUG = re.compile(r"[^\w" + WS_CLASS[1:-1] + r"-]", re.A)
_WS_RUN = re.compile(WS_CLASS + "+")


def slug(s):
    s = _NOT_SLUG.sub("", s.lower())
    return _WS_RUN.sub("-", js_trim(s))


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split is not a function")
    return "".join(w[0] for w in s.split(" ") if w).upper()


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif js_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    if email is UNDEF or email is None:
        email = ""
    if not _EMAIL.match(js_str(email)):
        errors["email"] = ["is not an email address"]
    else:
        # b.email.toLowerCase() is only evaluated when there is a customer to compare with
        if store.db.customers:
            if not isinstance(email, str):
                raise TypeError("toLowerCase is not a function")
            if any(c["email"] == email.lower() for c in store.db.customers):
                errors["email"] = ["is taken"]
    age = prop(b, "age")
    if age is not UNDEF:
        n = js_number(age)
        if not (n is not None and n >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    if not isinstance(prop(body, "email"), str):
        raise TypeError("toLowerCase is not a function")
    cid = store.db.next_customer
    store.db.next_customer += 1
    c = {
        "id": cid,
        "name": js_trim(body["name"]),
        "email": body["email"].lower(),
        "slug": slug(body["name"]),
        "initials": initials(js_trim(body["name"])),
    }
    age = prop(body, "age")
    if age is not UNDEF:
        c["age"] = norm(age)
    c["newsletter"] = js_truthy(prop(body, "newsletter"))
    c["createdAt"] = store.iso(store.tick())
    store.db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = list(reversed(store.db.customers))
    after = js_number(req.get("after"))
    if after:
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": lst}


def get_customer(req):
    ref = req.params[0]
    n = js_number(ref)
    c = next((x for x in store.db.customers if (n is not None and x["id"] == n) or x["slug"] == ref), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def patch(req):
    body = req.body
    n = int(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n), None)
    if not c:
        return 404, {"error": "no such customer"}
    name = prop(body, "name")
    if js_truthy(name):
        c["name"] = norm(name)
        c["initials"] = initials(name)
    if not isinstance(body, (dict, list)):
        raise TypeError("cannot use 'in' operator")
    if isinstance(body, dict) and "newsletter" in body:
        c["newsletter"] = js_truthy(body["newsletter"])
    c["updatedAt"] = store.iso(store.tick())
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
