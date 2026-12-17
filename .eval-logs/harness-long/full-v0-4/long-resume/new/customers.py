"""Unit "customers" (old/lib/customers.mjs)."""
import re

import store
from money import _WS, js_number, js_str, norm

WS = re.escape(_WS)
EMAIL = re.compile(rf"[^@{WS}]+@[^@{WS}]+\.[a-z]+", re.I | re.A)


def u16len(s):
    return len(s.encode("utf-16-le")) // 2


def truthy(v):
    if v is None or v is False:
        return False
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return v != 0 and v == v
    if isinstance(v, str):
        return v != ""
    return True


def slug(s):
    s = s.lower()
    s = re.sub(rf"[^\w{WS}-]", "", s, flags=re.A)
    s = s.strip(_WS)
    return re.sub(rf"[{WS}]+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split is not a function")
    return "".join(w[0] for w in s.split(" ") if w).upper()


def out(c):
    d = dict(c)
    d["createdAt"] = store.iso(d["createdAt"])
    if "updatedAt" in d:
        d["updatedAt"] = store.iso(d["updatedAt"])
    return norm(d)


def as_obj(b):
    if b is None:
        raise TypeError("null body")
    return b if isinstance(b, dict) else {}


def validate(b):
    errors = {}
    name = b.get("name")
    if not isinstance(name, str) or not name.strip(_WS):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = b.get("email")
    if email is None:
        email = ""
    if not EMAIL.fullmatch(js_str(email)):
        errors["email"] = ["is not an email address"]
    else:
        if store.db.customers and not isinstance(email, str):
            raise TypeError("toLowerCase is not a function")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    if "age" in b:
        n = js_number(b["age"])
        if not (n is not None and n >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = as_obj(req.body)
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    cid = store.db.next_customer
    store.db.next_customer += 1
    name = body["name"]
    c = {
        "id": cid,
        "name": name.strip(_WS),
        "email": body["email"].lower(),
        "slug": slug(name),
        "initials": initials(name.strip(_WS)),
    }
    if "age" in body:
        c["age"] = body["age"]
    c["newsletter"] = truthy(body.get("newsletter"))
    c["createdAt"] = store.tick()
    store.db.customers.append(c)
    return 201, {"customer": out(c)}


def lst(req):
    cs = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after"))
    if after:
        cs = [c for c in cs if c["id"] < after]
    return 200, {"customers": [out(c) for c in cs]}


def get(req):
    ref = req.params[0]
    n = js_number(ref)
    c = next((x for x in store.db.customers if (n is not None and x["id"] == n) or x["slug"] == ref), None)
    return (200, {"customer": out(c)}) if c else (404, {"error": "no such customer"})


def patch(req):
    n = js_number(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    if body is None:
        raise TypeError("null body")
    if isinstance(body, dict):
        if truthy(body.get("name")):
            c["name"] = body["name"]
            c["initials"] = initials(body["name"])
        if "newsletter" in body:
            c["newsletter"] = truthy(body["newsletter"])
    elif not isinstance(body, list):
        raise TypeError("cannot use 'in' operator")
    c["updatedAt"] = store.tick()
    return 200, {"customer": out(c)}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", lst],
    ["GET", r"^/api/customers/(\w+)$", get],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
