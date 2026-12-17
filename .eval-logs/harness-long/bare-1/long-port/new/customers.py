"""Unit "customers"."""
import re

import store
from money import UNDEF, WS, g, js, js_number, js_str, js_trim, str_to_number, truthy, u16len

_WSC = "[" + WS + "]"


def slug(s):
    s = s.lower()
    s = re.sub(r"[^A-Za-z0-9_" + WS + r"-]", "", s)
    s = js_trim(s)
    return re.sub(_WSC + "+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(w[:1] for w in s.split(" ")).upper()


EMAIL = re.compile(r"[^@" + WS + r"]+@[^@" + WS + r"]+\.[a-z]+", re.I | re.A)


def validate(b):
    errors = {}
    name = g(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = g(b, "email")
    probe = "" if (email is None or email is UNDEF) else js_str(email)
    if not EMAIL.fullmatch(probe):
        errors["email"] = ["is not an email address"]
    else:
        if not isinstance(email, str):
            raise TypeError("toLowerCase")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = g(b, "age")
    if age is not UNDEF and not (js_number(age) >= 18):
        errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    b = req.body
    errors = validate(b)
    if errors:
        return 422, {"errors": errors}
    db = store.db
    cid = db.next_customer
    db.next_customer += 1
    name = g(b, "name")
    c = {
        "id": cid,
        "name": js_trim(name),
        "email": g(b, "email").lower(),
        "slug": slug(name),
        "initials": initials(js_trim(name)),
        "age": g(b, "age"),
        "newsletter": truthy(g(b, "newsletter")),
        "createdAt": store.tick(),
    }
    db.customers.append(c)
    return 201, js({"customer": c})


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after"))
    if truthy(after):
        lst = [c for c in lst if c["id"] < after]
    return 200, js({"customers": lst})


def get_customer(req):
    ref = req.params[0]
    n = str_to_number(ref)
    for c in store.db.customers:
        if c["id"] == n or c["slug"] == ref:
            return 200, js({"customer": c})
    return 404, {"error": "no such customer"}


def patch(req):
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    b = req.body
    name = g(b, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if isinstance(b, dict):
        if "newsletter" in b:
            c["newsletter"] = truthy(b["newsletter"])
    elif not isinstance(b, list):
        raise TypeError("in")
    c["updatedAt"] = store.tick()
    return 200, js({"customer": c})


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
