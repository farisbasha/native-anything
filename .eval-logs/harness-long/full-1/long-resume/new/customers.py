"""Unit "customers": POST, GET /api/customers, GET /api/customers/{ref}, PATCH /api/customers/{id}."""
import math
import re

import store
from products import js_number

# JS \s and String.prototype.trim use the same set of characters.
WS = "\t\n\x0b\x0c\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
EMAIL = re.compile("[^@" + WS + "]+@[^@" + WS + r"]+\.[a-z]+", re.I | re.A)


def js_trim(s):
    return re.sub("^[" + WS + "]+|[" + WS + "]+$", "", s)


def u16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def truthy(v):
    if v is None or v is False:
        return False
    if isinstance(v, (int, float)):
        return not (v == 0 or (isinstance(v, float) and math.isnan(v)))
    if isinstance(v, str):
        return v != ""
    return True


def norm(v):
    """A JSON value as JS would print it: 36.0 is 36."""
    if isinstance(v, float) and math.isfinite(v) and v == math.floor(v) and abs(v) < 1e21:
        return int(v)
    if isinstance(v, list):
        return [norm(x) for x in v]
    if isinstance(v, dict):
        return {k: norm(x) for k, x in v.items()}
    return v


def to_string(v):
    if v is None:
        return ""
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, list):
        return ",".join(to_string(x) for x in v)
    if isinstance(v, dict):
        return "[object Object]"
    return str(norm(v))


def slug(s):
    s = s.lower()
    s = re.sub("[^A-Za-z0-9_" + WS + "-]", "", s)
    s = js_trim(s)
    return re.sub("[" + WS + "]+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(w[0] for w in s.split(" ") if w).upper()


def fields(b):
    """The body as an object whose properties are read: null throws, other non-objects have none."""
    if b is None:
        raise TypeError("null body")
    return b if isinstance(b, dict) else {}


def validate(body):
    b = fields(body)
    errors = {}
    name = b.get("name")
    if not isinstance(name, str) or not js_trim(name):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = b.get("email")
    if email is None:
        email = ""
    if not EMAIL.fullmatch(to_string(email)):
        errors["email"] = ["is not an email address"]
    else:
        for c in store.db.customers:
            if not isinstance(email, str):
                raise TypeError("toLowerCase")
            if c["email"] == email.lower():
                errors["email"] = ["is taken"]
                break
    if "age" in b:
        n = js_number(b["age"])
        if not (n >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    c = {
        "id": store.db.next_customer,
        "name": js_trim(body["name"]),
        "email": None,
        "slug": slug(body["name"]),
        "initials": initials(js_trim(body["name"])),
    }
    store.db.next_customer += 1
    if not isinstance(body["email"], str):
        raise TypeError("toLowerCase")
    c["email"] = body["email"].lower()
    if "age" in body:
        c["age"] = norm(body["age"])
    c["newsletter"] = truthy(body.get("newsletter"))
    c["createdAt"] = store.iso(store.tick())
    store.db.customers.append(c)
    return 201, {"customer": c}


def listing(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after"))
    if not (after == 0 or (isinstance(after, float) and math.isnan(after))):
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": lst}


def get_one(req):
    ref = req.params[0]
    n = js_number(ref)
    for c in store.db.customers:
        if c["id"] == n or c["slug"] == ref:
            return 200, {"customer": c}
    return 404, {"error": "no such customer"}


def patch(req):
    n = js_number(req.params[0])
    c = next((x for x in store.db.customers if x["id"] == n), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    if body is None:
        raise TypeError("null body")
    obj = body if isinstance(body, dict) else {}
    if truthy(obj.get("name")):
        c["name"] = norm(obj["name"])
        c["initials"] = initials(obj["name"])
    if not isinstance(body, (dict, list)):
        raise TypeError("in")
    if "newsletter" in obj:
        c["newsletter"] = truthy(obj["newsletter"])
    c["updatedAt"] = store.iso(store.tick())
    return 200, {"customer": c}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", listing],
    ["GET", r"^/api/customers/(\w+)$", get_one],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
