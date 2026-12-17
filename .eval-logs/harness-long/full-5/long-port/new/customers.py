"""Unit "customers"."""
import re

import store
from money import JS_WS, UNDEF, WS_CLASS, bget, js_number, js_str, js_trim, truthy

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[a-z]+\Z", re.I)


def u16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def slug(s):
    s = s.lower()
    s = re.sub(r"[^A-Za-z0-9_" + JS_WS.replace("\\", "\\\\") + r"-]", "", s) if False else re.sub(
        r"(?:(?!" + WS_CLASS + r")[^A-Za-z0-9_-])", "", s)
    s = js_trim(s)
    return re.sub(WS_CLASS + "+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(w[0] for w in s.split(" ") if w).upper()


def validate(b):
    errors = {}
    name = bget(b, "name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = bget(b, "email")
    e = "" if (email is None or email is UNDEF) else js_str(email)
    if not EMAIL.match(e):
        errors["email"] = ["is not an email address"]
    elif any(c["email"] == email.lower() for c in store.db.customers):
        errors["email"] = ["is taken"]
    age = bget(b, "age")
    if age is not UNDEF:
        n = js_number(age)
        if not (n >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    b = req.body
    errors = validate(b)
    if errors:
        return 422, {"errors": errors}
    name = b["name"]
    c = {
        "id": store.db.next_customer,
        "name": js_trim(name),
        "email": b["email"].lower(),
        "slug": slug(name),
        "initials": initials(js_trim(name)),
        "age": b.get("age", UNDEF),
        "newsletter": truthy(b.get("newsletter", UNDEF)),
        "createdAt": None,
    }
    store.db.next_customer += 1
    c["createdAt"] = store.tick()
    store.db.customers.append(c)
    return 201, {"customer": c}


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after"))
    return 200, {"customers": [c for c in lst if c["id"] < after] if truthy(after) else lst}


def get_customer(req):
    p = req.params[0]
    n = js_number(p)
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == p), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def patch(req):
    c = next((x for x in store.db.customers if x["id"] == js_number(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = bget(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if isinstance(body, dict):
        has = "newsletter" in body
    elif isinstance(body, list):
        has = False
    else:
        raise TypeError("in")
    if has:
        c["newsletter"] = truthy(body["newsletter"])
    c["updatedAt"] = store.tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
