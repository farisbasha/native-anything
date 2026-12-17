"""Unit "customers"."""
import re

import store
from money import (UNDEF, WS, WSC, clean, has, is_nan, js_number, js_string, js_trim, js_truthy, nullish, prop,
                   u16len)

EMAIL = re.compile(r"^[^@" + re.escape(WS) + r"]+@[^@" + re.escape(WS) + r"]+\.[a-z]+\Z", re.I | re.A)


def slug(s):
    s = re.sub(r"[^\w" + re.escape(WS) + r"-]", "", s.lower(), flags=re.A)
    return re.sub(WSC + "+", "-", js_trim(s))


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(w[0] for w in s.split(" ") if w).upper()


def iso_view(c):
    out = dict(c)
    for k in ("createdAt", "updatedAt"):
        if k in out:
            out[k] = store.iso(out[k])
    return out


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    email = "" if nullish(email) else email
    if not EMAIL.match(js_string(email)):
        errors["email"] = ["is not an email address"]
    else:
        for c in store.db.customers:
            if not isinstance(email, str):
                raise TypeError("toLowerCase")
            if c["email"] == email.lower():
                errors["email"] = ["is taken"]
                break
    age = prop(b, "age")
    if age is not UNDEF:
        n = js_number(age)
        if is_nan(n) or not n >= 18:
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
        c["age"] = body["age"]
    c["newsletter"] = js_truthy(body.get("newsletter", UNDEF))
    c["createdAt"] = store.tick()
    store.db.customers.append(c)
    return 201, clean({"customer": iso_view(c)})


def lst(req):
    cs = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after"))
    if js_truthy(after):
        cs = [c for c in cs if c["id"] < after]
    return 200, clean({"customers": [iso_view(c) for c in cs]})


def get(req):
    ref = req.params[0]
    n = js_number(ref)
    for c in store.db.customers:
        if c["id"] == n or c["slug"] == ref:
            return 200, clean({"customer": iso_view(c)})
    return 404, {"error": "no such customer"}


def patch(req):
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = prop(body, "name")
    if js_truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if has(body, "newsletter"):
        c["newsletter"] = js_truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, clean({"customer": iso_view(c)})


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", lst],
    ["GET", r"^/api/customers/(\w+)$", get],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
