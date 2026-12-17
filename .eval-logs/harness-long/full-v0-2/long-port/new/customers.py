"""Unit "customers" (old/lib/customers.mjs)."""
import re

from store import _WS, UNDEF, db, js_number, js_str, js_truthy, prop, tick

_W = re.escape(_WS)
_EMAIL = re.compile(r"^[^@" + _W + r"]+@[^@" + _W + r"]+\.[a-z]+\Z", re.I | re.A)


def slug(s):
    s = s.lower()
    s = re.sub(r"[^\w" + _W + r"-]", "", s, flags=re.A)
    s = s.strip(_WS)
    return re.sub(r"[" + _W + r"]+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split is not a function")
    return "".join(w[0] if w else "" for w in s.split(" ")).upper()


def _u16len(s):
    return len(s.encode("utf-16-le")) // 2


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not name.strip(_WS):
        errors["name"] = ["is required"]
    elif _u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    if email is None or email is UNDEF:
        email = ""
    if not _EMAIL.search(js_str(email)):
        errors["email"] = ["is not an email address"]
    else:
        if db.customers and not isinstance(email, str):
            raise TypeError("toLowerCase is not a function")
        if any(c["email"] == email.lower() for c in db.customers if isinstance(email, str)):
            errors["email"] = ["is taken"]
    age = prop(b, "age")
    if age is not UNDEF:
        n = js_number(age)
        if not (n >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def _create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    name, email = body["name"], body["email"]
    if not isinstance(email, str):
        raise TypeError("toLowerCase is not a function")
    c = {
        "id": db.next_customer,
        "name": name.strip(_WS),
        "email": email.lower(),
        "slug": slug(name),
        "initials": initials(name.strip(_WS)),
        "age": prop(body, "age"),
        "newsletter": js_truthy(prop(body, "newsletter")),
        "createdAt": tick(),
    }
    db.next_customer += 1
    db.customers.append(c)
    return 201, {"customer": c}


def _list(req):
    lst = sorted(db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after"))
    if after and after == after:
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": lst}


def _get(req):
    ref = req.params[0]
    n = js_number(ref)
    c = next((x for x in db.customers if x["id"] == n or x["slug"] == ref), None)
    return (200, {"customer": c}) if c else (404, {"error": "no such customer"})


def _patch(req):
    n = js_number(req.params[0])
    c = next((x for x in db.customers if x["id"] == n), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    nm = prop(body, "name")
    if js_truthy(nm):
        c["name"] = nm
        c["initials"] = initials(nm)
    if not isinstance(body, (dict, list)):
        raise TypeError("cannot use 'in' operator")
    if isinstance(body, dict) and "newsletter" in body:
        c["newsletter"] = js_truthy(body["newsletter"])
    c["updatedAt"] = tick()
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", _create],
    ["GET", r"^/api/customers$", _list],
    ["GET", r"^/api/customers/(\w+)$", _get],
    ["PATCH", r"^/api/customers/(\d+)$", _patch],
]
