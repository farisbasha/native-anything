import re

from js import UNDEF, WSC, has, jsstr, jstrim, nullish, prop, route, tonumber, truthy, u16len
from store import db, tick

EMAIL = re.compile(rf"[^@{WSC}]+@[^@{WSC}]+\.[a-z]+\Z", re.I | re.A)


def slug(s):
    s = s.lower()
    s = re.sub(rf"[^A-Za-z0-9_{WSC}-]", "", s)
    s = jstrim(s)
    return re.sub(rf"[{WSC}]+", "-", s)


def first_unit(w):
    if w and ord(w[0]) > 0xFFFF:
        return chr(0xD800 + ((ord(w[0]) - 0x10000) >> 10))
    return w[:1]


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(first_unit(w) for w in s.split(" ")).upper()


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not jstrim(name):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    email_s = "" if nullish(email) else jsstr(email)
    if not EMAIL.match(email_s):
        errors["email"] = ["is not an email address"]
    else:
        if db.customers and not isinstance(email, str):
            raise TypeError("toLowerCase")
        if isinstance(email, str) and any(c["email"] == email.lower() for c in db.customers):
            errors["email"] = ["is taken"]
    age = prop(b, "age")
    if age is not UNDEF and not (tonumber(age) >= 18):
        errors["age"] = ["must be 18 or more"]
    return errors


def do_create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    cid = db.next_customer
    db.next_customer += 1
    email = prop(body, "email")
    if not isinstance(email, str):
        raise TypeError("toLowerCase")
    name = prop(body, "name")
    c = {"id": cid, "name": jstrim(name), "email": email.lower(), "slug": slug(name), "initials": initials(jstrim(name))}
    age = prop(body, "age")
    if age is not UNDEF:
        c["age"] = age
    c["newsletter"] = truthy(prop(body, "newsletter"))
    c["createdAt"] = tick()
    db.customers.append(c)
    return 201, {"customer": c}


def do_list(req):
    lst = sorted(db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = tonumber(req.get("after"))
    return 200, {"customers": [c for c in lst if c["id"] < after] if truthy(after) else lst}


def do_get(req):
    n = tonumber(req.params[0])
    for c in db.customers:
        if c["id"] == n or c["slug"] == req.params[0]:
            return 200, {"customer": c}
    return 404, {"error": "no such customer"}


def do_patch(req):
    c = next((x for x in db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    name = prop(req.body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if has(req.body, "newsletter"):
        c["newsletter"] = truthy(req.body["newsletter"]) if isinstance(req.body, dict) else False
    c["updatedAt"] = tick()
    return 200, {"customer": c}


ROUTES = [
    route("POST", r"^/api/customers$", do_create),
    route("GET", r"^/api/customers$", do_list),
    route("GET", r"^/api/customers/(\w+)$", do_get),
    route("PATCH", r"^/api/customers/(\d+)$", do_patch),
]
