"""Unit "customers" (old/lib/customers.mjs)."""
import re

import money
import store
from money import UNDEF, js_truthy

_WS = money._WS
_WSC = re.escape(_WS)
_EMAIL = re.compile(r"[^@" + _WSC + r"]+@[^@" + _WSC + r"]+\.[a-z]+\Z", re.I | re.A)


def _trim(s):
    return s.strip(_WS)


def slug(s):
    s = s.lower()
    s = re.sub(r"[^\w" + _WSC + r"-]", "", s, flags=re.A)
    s = _trim(s)
    return re.sub("[" + _WSC + "]+", "-", s)


def _first_unit(w):
    if not w:
        return ""
    c = w[0]
    if ord(c) > 0xFFFF:
        return chr(0xD800 + ((ord(c) - 0x10000) >> 10))
    return c


def initials(s):
    if not isinstance(s, str):
        raise TypeError("s.split is not a function")
    return "".join(_first_unit(w) for w in s.split(" ")).upper()


def validate(b):
    errors = {}
    name = money.get(b, "name")
    if not isinstance(name, str) or not _trim(name):
        errors["name"] = ["is required"]
    elif money.js_len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = money.get(b, "email")
    text = "" if email is None or email is UNDEF else money.js_str(email)
    if not _EMAIL.match(text):
        errors["email"] = ["is not an email address"]
    else:
        if store.db.customers and not isinstance(email, str):
            raise TypeError("toLowerCase is not a function")
        if any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = money.get(b, "age")
    if age is not UNDEF and not (money.js_number(age) >= 18):
        errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    cid = store.db.next_customer
    store.db.next_customer += 1
    name = money.get(body, "name")
    email = money.get(body, "email")
    if not isinstance(email, str):
        raise TypeError("toLowerCase is not a function")
    c = {
        "id": cid,
        "name": _trim(name),
        "email": email.lower(),
        "slug": slug(name),
        "initials": initials(_trim(name)),
        "age": money.get(body, "age"),
        "newsletter": js_truthy(money.get(body, "newsletter")),
        "createdAt": store.tick(),
    }
    store.db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = money.js_number(req.get("after"))
    return 200, {"customers": [c for c in lst if c["id"] < after] if money.truthy(after) else lst}


def get_customer(req):
    n = money.js_number(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == req.params[0]), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def patch(req):
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = money.get(body, "name")
    if js_truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if isinstance(body, dict):
        has = "newsletter" in body
    elif isinstance(body, list):
        has = False
    else:
        raise TypeError("cannot use 'in' operator")
    if has:
        c["newsletter"] = js_truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
