"""Unit "customers" (old/lib/customers.mjs)."""
import re

import store
from money import UNDEF, WSC, js_number, js_str, prop, truthy, u16len, u16slice

EMAIL = re.compile(rf"^[^@{WSC}]+@[^@{WSC}]+\.[a-z]+\Z", re.I | re.A)


def js_trim(s):
    return re.sub(f"^[{WSC}]+|[{WSC}]+$", "", s)


def slug(s):
    s = s.lower()
    s = re.sub(rf"[^A-Za-z0-9_{WSC}-]", "", s)
    s = js_trim(s)
    return re.sub(f"[{WSC}]+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    out = []
    for w in s.split(" "):
        out.append(u16slice(w, 0, 1))
    return "".join(out).upper()


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    if email is None or email is UNDEF:
        email = ""
    if not EMAIL.match(js_str(email)):
        errors["email"] = ["is not an email address"]
    else:
        if store.db.customers and not isinstance(email, str):
            raise TypeError("toLowerCase")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = prop(b, "age")
    if age is not UNDEF and not (js_number(age) >= 18):
        errors["age"] = ["must be 18 or more"]
    return errors


def out(c):
    d = {k: v for k, v in c.items() if k not in ("created", "updated")}
    d["createdAt"] = store.iso(c["created"])
    if "updated" in c:
        d["updatedAt"] = store.iso(c["updated"])
    return d


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    cid = store.db.next_customer
    store.db.next_customer += 1
    name = body["name"]
    email = body["email"].lower()
    c = {
        "id": cid,
        "name": js_trim(name),
        "email": email,
        "slug": slug(name),
        "initials": initials(js_trim(name)),
        "age": prop(body, "age"),
        "newsletter": truthy(prop(body, "newsletter")),
    }
    c["created"] = store.tick()
    store.db.customers.append(c)
    return 201, {"customer": out(c)}


def list_customers(req):
    items = list(reversed(store.db.customers))
    after = js_number(req.get("after"))
    if truthy(after):
        items = [c for c in items if c["id"] < after]
    return 200, {"customers": [out(c) for c in items]}


def find_ref(ref):
    n = js_number(ref)
    return next((c for c in store.db.customers if c["id"] == n or c["slug"] == ref), None)


def get_customer(req):
    c = find_ref(req.params[0])
    return (200, {"customer": out(c)}) if c else (404, {"error": "no such customer"})


def patch(req):
    n = js_number(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = prop(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if body is None or isinstance(body, (str, int, float)):
        raise TypeError("in")
    if isinstance(body, dict) and "newsletter" in body:
        c["newsletter"] = truthy(body["newsletter"])
    c["updated"] = store.tick()
    return 200, {"customer": out(c)}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
