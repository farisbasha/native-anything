"""Unit "customers"."""
import re

import store
from money import UNDEF, WSC, getp, has, js_number, js_str, truthy, u16, u16slice, utf16_len

EMAIL = re.compile(r"^[^@" + WSC + r"]+@[^@" + WSC + r"]+\.[a-zA-Z]+\Z")


def slug(s):
    s = re.sub(r"[^A-Za-z0-9_" + WSC + r"-]", "", s.lower())
    s = s.strip(__import__("money").WS)
    return re.sub(r"[" + WSC + r"]+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(u16slice(w, 0, 1) for w in s.split(" ")).upper()


def trim(s):
    return s.strip(__import__("money").WS)


def validate(b):
    errors = {}
    name = getp(b, "name")
    if not isinstance(name, str) or not trim(name):
        errors["name"] = ["is required"]
    elif utf16_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = getp(b, "email")
    s = "" if email is None or email is UNDEF else js_str(email)
    if not EMAIL.match(s):
        errors["email"] = ["is not an email address"]
    else:
        if not isinstance(email, str):
            raise TypeError("toLowerCase")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = getp(b, "age")
    if age is not UNDEF:
        n = js_number(age)
        if not n >= 18:
            errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    b = req.body
    errors = validate(b)
    if errors:
        return 422, {"errors": errors}
    db = store.db
    c = {"id": db.next_customer, "name": trim(b["name"]), "email": b["email"].lower(), "slug": slug(b["name"]),
         "initials": initials(trim(b["name"]))}
    db.next_customer += 1
    c = {k: v for k, v in c.items()}
    if "age" in b:
        c["age"] = b["age"]
    c["newsletter"] = truthy(getp(b, "newsletter"))
    c["createdAt"] = store.tick()
    db.customers.append(c)
    return 201, {"customer": c}


def lst(req):
    items = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after"))
    if after and after == after:
        items = [c for c in items if c["id"] < after]
    return 200, {"customers": items}


def one(req):
    ref = req.params[0]
    n = js_number(ref)
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == ref), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def patch(req):
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    name = getp(req.body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if has(req.body, "newsletter"):
        c["newsletter"] = truthy(req.body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", lst],
    ["GET", r"^/api/customers/(\w+)$", one],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
