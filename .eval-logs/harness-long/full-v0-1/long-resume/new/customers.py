"""Unit "customers" (old/lib/customers.mjs)."""
import math
import re

import store
from products import MISSING, js_number

JS_WS = "\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff"
S = "[" + JS_WS + "]"
NS = "[^" + JS_WS + "]"
EMAIL_RE = re.compile(r"^[^@" + JS_WS + r"]+@[^@" + JS_WS + r"]+\.[a-z]+\Z", re.I | re.A)


def trim(s):
    return s.strip(JS_WS)


def slug(s):
    s = s.lower()
    s = re.sub(r"[^\w" + JS_WS + r"-]", "", s, flags=re.A)
    s = trim(s)
    return re.sub(S + "+", "-", s)


def initials(s):
    if not isinstance(s, str):
        raise TypeError("split")
    return "".join(w[:1] for w in s.split(" ")).upper()


def u16len(s):
    return len(s.encode("utf-16-le", "surrogatepass")) // 2


def prop(b, k):
    if b is None:
        raise TypeError("null")
    if isinstance(b, dict):
        return b.get(k, MISSING)
    return MISSING


def truthy(v):
    if v is MISSING or v is None or v is False:
        return False
    if isinstance(v, (int, float)):
        return not (v == 0 or (isinstance(v, float) and math.isnan(v)))
    if isinstance(v, str):
        return v != ""
    return True


def js_str(v):
    if isinstance(v, str):
        return v
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, list):
        return ",".join("" if x is None else js_str(x) for x in v)
    if isinstance(v, dict):
        return "[object Object]"
    return str(v)


OMIT = object()


def norm_json(v):
    if isinstance(v, float):
        if not math.isfinite(v):
            return None
        if v == int(v):
            return int(v)
    if isinstance(v, list):
        return [norm_json(x) for x in v]
    if isinstance(v, dict):
        return {k: norm_json(x) for k, x in v.items() if x is not OMIT}
    return v


def validate(b):
    errors = {}
    name = prop(b, "name")
    if not isinstance(name, str) or not trim(name):
        errors["name"] = ["is required"]
    elif u16len(name) > 20:
        errors["name"] = ["is too long (20 characters at most)"]
    email = prop(b, "email")
    text = "" if email is MISSING or email is None else js_str(email)
    if not EMAIL_RE.match(text):
        errors["email"] = ["is not an email address"]
    else:
        if not isinstance(email, str):
            if store.db.customers:
                raise TypeError("toLowerCase")
        elif any(c["email"] == email.lower() for c in store.db.customers):
            errors["email"] = ["is taken"]
    age = prop(b, "age")
    if age is not MISSING:
        n = js_number(age)
        if not (n >= 18):
            errors["age"] = ["must be 18 or more"]
    return errors


def out(c):
    d = dict(c)
    d["createdAt"] = store.iso(c["createdAt"])
    if "updatedAt" in c:
        d["updatedAt"] = store.iso(c["updatedAt"])
    return norm_json(d)


def create(req):
    body = req.body
    errors = validate(body)
    if errors:
        return 422, {"errors": errors}
    cid = store.db.next_customer
    store.db.next_customer += 1
    name = body["name"]
    email = body["email"]
    if not isinstance(email, str):
        raise TypeError("toLowerCase")
    c = {
        "id": cid,
        "name": trim(name),
        "email": email.lower(),
        "slug": slug(name),
        "initials": initials(trim(name)),
    }
    if "age" in body:
        c["age"] = body["age"]
    c["newsletter"] = truthy(body.get("newsletter", MISSING))
    c["createdAt"] = store.tick()
    store.db.customers.append(c)
    return 201, {"customer": out(c)}


def list_customers(req):
    lst = sorted(store.db.customers, key=lambda c: c["createdAt"], reverse=True)
    after = js_number(req.get("after")) if req.get("after") is not None else 0
    if after and not (isinstance(after, float) and math.isnan(after)):
        lst = [c for c in lst if c["id"] < after]
    return 200, {"customers": [out(c) for c in lst]}


def get_customer(req):
    ref = req.params[0]
    n = js_number(ref)
    c = next((x for x in store.db.customers if x["id"] == n or x["slug"] == ref), None)
    return (200, {"customer": out(c)}) if c else (404, {"error": "no such customer"})


def patch(req):
    c = next((x for x in store.db.customers if x["id"] == int(req.params[0])), None)
    if not c:
        return 404, {"error": "no such customer"}
    body = req.body
    name = prop(body, "name")
    if truthy(name):
        c["name"] = name
        c["initials"] = initials(name)
    if isinstance(body, dict):
        if "newsletter" in body:
            c["newsletter"] = truthy(body["newsletter"])
    elif not isinstance(body, list):
        raise TypeError("in")
    c["updatedAt"] = store.tick()
    return 200, {"customer": out(c)}


ROUTES = [
    ["POST", r"^/api/customers$", create],
    ["GET", r"^/api/customers$", list_customers],
    ["GET", r"^/api/customers/(\w+)$", get_customer],
    ["PATCH", r"^/api/customers/(\d+)$", patch],
]
