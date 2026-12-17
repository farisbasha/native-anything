"""Unit "customers"."""
import re

from money import UNDEF, g, js_num, js_str, js_truthy, out, utf16len
import store

_EMAIL = re.compile(r"[^@\s]+@[^@\s]+\.[a-zA-Z]+")


def slug(s):
    s = s.lower()
    s = re.sub(r"[^A-Za-z0-9_\s-]", "", s)
    s = s.strip()
    return re.sub(r"\s+", "-", s)


def _unit0(w):
    """w[0] in JS: the first UTF-16 code unit (a lone high surrogate for an astral character)."""
    cp = ord(w[0])
    return chr(0xD800 + ((cp - 0x10000) >> 10)) if cp > 0xFFFF else w[0]


def initials(s):
    return "".join(_unit0(w) for w in s.split(" ") if w).upper()


def validate(b):
    errors = {}
    name = g(b, "name")
    if not isinstance(name, str) or not name.strip():
        errors["name"] = ["is required"]
    elif utf16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = g(b, "email")
    if email is None or email is UNDEF:
        email = ""
    if not _EMAIL.fullmatch(js_str(email)):
        errors["email"] = ["is not an email address"]
    elif store.db.customers:
        if not isinstance(email, str):
            raise TypeError("toLowerCase")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = g(b, "age")
    if age is not UNDEF:
        a = js_num(age)
        if not (a >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def view(c):
    d = dict(c)
    d["createdAt"] = store.iso(c["createdAt"])
    if "updatedAt" in d:
        d["updatedAt"] = store.iso(c["updatedAt"])
    return d


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    store_ = store.db
    cid = store_.next_customer
    store_.next_customer += 1
    name = body["name"]
    email = g(body, "email")
    if not isinstance(email, str):
        raise TypeError("toLowerCase")
    c = {
        "id": cid,
        "name": name.strip(),
        "email": email.lower(),
        "slug": slug(name),
        "initials": initials(name.strip()),
    }
    age = g(body, "age")
    if age is not UNDEF:
        c["age"] = age
    c["newsletter"] = js_truthy(g(body, "newsletter"))
    c["createdAt"] = store.tick()
    store_.customers.append(c)
    return out(201, {"customer": view(c)})


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_num(req.get("after")) if req.get("after") is not None else 0.0
    if after and after == after:
        lst = [c for c in lst if c["id"] < after]
    return out(200, {"customers": [view(c) for c in lst]})


def get_customer(req):
    p = req.params[0]
    n = js_num(p)
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == p), None)
    return out(200, {"customer": view(c)}) if c else (404, {"error": "no such customer"})


def patch(req):
    body = req.body
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    name = g(body, "name")
    if js_truthy(name):
        c["name"] = name
        if not isinstance(name, str):
            raise TypeError("split")
        c["initials"] = initials(name)
    if not isinstance(body, (dict, list)):
        raise TypeError("in")
    if isinstance(body, dict) and "newsletter" in body:
        c["newsletter"] = js_truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return out(200, {"customer": view(c)})


ROUTES = [
    ["POST", r"^/api/customers\Z", create],
    ["GET", r"^/api/customers\Z", list_customers],
    ["GET", r"^/api/customers/(\w+)\Z", get_customer],
    ["PATCH", r"^/api/customers/(\d+)\Z", patch],
]
