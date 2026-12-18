#!/usr/bin/env python3
"""Writes ../babybuddy.api.json, the proof config of this folder: the corpus (requests in the order a user makes them),
roles, the logical database mapping and the comparison options. Standard library only. Run it after every change:

    python3 examples/api-django-to-fastapi-babybuddy/corpus/make_config.py

The requests follow PREREG.md ("What will be compared", R1 to R13). Every time is before the frozen clock
(RWA_CLOCK in rig/rig.sh, 2026-06-15T12:00:00Z) unless a request is about the future on purpose.
"""

import json
import os
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / "babybuddy.api.json"
SQL = HERE / "sql"

# A CSRF cookie the client chooses: Django accepts any well-formed 32-character secret as the cookie and the same
# value as the form field (double submit), so the sign-in needs no HTML page first.
CSRF = "rwaCsrfSecret0123456789abcdefghi"
FORM = "application/x-www-form-urlencoded"
# API keys of the read-only and the caregiver account, written by rig.sh into both sides' authtoken_token after the
# accounts are made: neither account may read /api/profile (no babybuddy.view_settings), so a user of these roles gets
# their key from the web settings page, which is not compared.
READER_KEY = "0000000000000000000000000000000000reader"
CARER_KEY = "00000000000000000000000000000000000carer"

REQ = []


def req(rid, method, path, *, tok=None, json_body=None, body=None, content_type=None, headers=None, captures=None):
    r = {"id": rid, "method": method, "path": path}
    h = {}
    if tok:
        h["Authorization"] = "Token {{%s}}" % tok
    if headers:
        h.update(headers)
    if h:
        r["headers"] = h
    if json_body is not None:
        r["json"] = json_body
    if body is not None:
        r["body"] = body
    if content_type is not None:
        r["contentType"] = content_type
    if captures:
        r["captures"] = [{"var": v, "from": f} for v, f in captures.items()]
    REQ.append(r)


def sign_in(prefix, user, password, who, profile=True):
    """Session sign-in as a browser does it, then (admin) the API key from the profile, read with the session cookie."""
    req(
        f"auth/{prefix}-sign-in",
        "POST",
        "/api/auth/login/",
        body=f"csrfmiddlewaretoken={CSRF}&username={user}&password={password}&next=/api/profile",
        content_type=FORM,
        headers={"Cookie": f"csrftoken={CSRF}"},
        captures={f"sess_{who}": "cookie.sessionid", f"csrf_{who}": "cookie.csrftoken"},
    )
    if not profile:
        return
    req(
        f"auth/{prefix}-profile-by-cookie",
        "GET",
        "/api/profile",
        headers={"Cookie": "sessionid={{sess_%s}}" % who},
        captures={f"tok_{who}": "body.api_key"},
    )


def cookie(who, csrf=True):
    h = {"Cookie": "sessionid={{sess_%s}}; csrftoken={{csrf_%s}}" % (who, who)}
    if csrf:
        h["X-CSRFToken"] = "{{csrf_%s}}" % who
    return h


# R1, R2: authentication -------------------------------------------------------------------------------------------
req("auth/anonymous-root", "GET", "/api/")
req("auth/anonymous-children", "GET", "/api/children/")
sign_in("admin", "admin", "admin", "admin")
sign_in("reader", "reader", "reader-pass-1", "reader", profile=False)
sign_in("carer", "carer", "carer-pass-1", "carer", profile=False)
req("auth/reader-profile-by-cookie", "GET", "/api/profile", headers={"Cookie": "sessionid={{sess_reader}}"})
req("auth/carer-children-by-cookie", "GET", "/api/children/", headers={"Cookie": "sessionid={{sess_carer}}"})
req(
    "auth/sign-in-wrong-csrf",
    "POST",
    "/api/auth/login/",
    body=f"csrfmiddlewaretoken=wrongCsrfSecret0123456789abcdefg&username=admin&password=admin",
    content_type=FORM,
    headers={"Cookie": f"csrftoken={CSRF}"},
)
req("auth/api-root", "GET", "/api/", tok="tok_admin")
req("auth/bad-token", "GET", "/api/children/", headers={"Authorization": "Token 0000000000000000000000000000000000000000"})
req("auth/bearer-keyword", "GET", "/api/children/", headers={"Authorization": "Bearer {{tok_admin}}"})
req("auth/token-no-key", "GET", "/api/children/", headers={"Authorization": "Token"})
req("auth/token-two-parts", "GET", "/api/children/", headers={"Authorization": "Token a b"})
req("auth/profile-admin", "GET", "/api/profile", tok="tok_admin")
req("auth/profile-reader", "GET", "/api/profile", tok="tok_reader")
req("auth/profile-anonymous", "GET", "/api/profile")
req("auth/cookie-get", "GET", "/api/children/", headers=cookie("admin", csrf=False))
req(
    "auth/cookie-post-without-csrf",
    "POST",
    "/api/children/",
    json_body={"first_name": "Nocsrf", "birth_date": "2026-01-02"},
    headers=cookie("admin", csrf=False),
)
req(
    "auth/cookie-post-wrong-csrf",
    "POST",
    "/api/children/",
    json_body={"first_name": "Nocsrf", "birth_date": "2026-01-02"},
    headers={**cookie("admin", csrf=False), "X-CSRFToken": "wrongCsrfSecret0123456789abcdefg"},
)

# R3: children -----------------------------------------------------------------------------------------------------
req(
    "children/create-by-cookie",
    "POST",
    "/api/children/",
    json_body={"first_name": "Ada", "last_name": "Lovelace", "birth_date": "2026-01-10", "birth_time": "08:15:00"},
    headers=cookie("admin"),
    captures={"child_ada": "body.id", "slug_ada": "body.slug"},
)
req(
    "children/create-unicode",
    "POST",
    "/api/children/",
    tok="tok_admin",
    json_body={"first_name": "Zoë", "last_name": "Ünal", "birth_date": "2026-02-01", "due_date": "2026-02-20"},
    captures={"child_zoe": "body.id", "slug_zoe": "body.slug"},
)
req(
    "children/create-temp",
    "POST",
    "/api/children/",
    tok="tok_admin",
    json_body={"first_name": "Temp", "birth_date": "2026-03-01"},
    captures={"child_temp": "body.id", "slug_temp": "body.slug"},
)
req(
    "children/create-duplicate",
    "POST",
    "/api/children/",
    tok="tok_admin",
    json_body={"first_name": "Ada", "last_name": "Lovelace", "birth_date": "2026-01-11"},
)
req("children/create-missing-fields", "POST", "/api/children/", tok="tok_admin", json_body={"last_name": "Only"})
req(
    "children/create-bad-date",
    "POST",
    "/api/children/",
    tok="tok_admin",
    json_body={"first_name": "Bad", "birth_date": "2026-13-40", "birth_time": "25:00"},
)
req("children/create-malformed-json", "POST", "/api/children/", tok="tok_admin", body='{"first_name": "Broken"')
req("children/create-as-reader", "POST", "/api/children/", tok="tok_reader", json_body={"first_name": "R", "birth_date": "2026-01-01"})
req("children/create-as-carer", "POST", "/api/children/", tok="tok_carer", json_body={"first_name": "C", "birth_date": "2026-01-01"})
req("children/list", "GET", "/api/children/", tok="tok_admin")
req("children/list-as-carer", "GET", "/api/children/", tok="tok_carer")
req("children/get", "GET", "/api/children/ada-lovelace/", tok="tok_admin")
req("children/get-unicode", "GET", "/api/children/{{slug_zoe}}/", tok="tok_admin")
req("children/get-by-id", "GET", "/api/children/{{child_ada}}/", tok="tok_admin")
req("children/get-unknown", "GET", "/api/children/nobody/", tok="tok_admin")
req("children/filter-first-name", "GET", "/api/children/?first_name=Ada", tok="tok_admin")
req("children/filter-bad-date", "GET", "/api/children/?birth_date=yesterday", tok="tok_admin")
req("children/order-first-name", "GET", "/api/children/?ordering=first_name", tok="tok_admin")
req("children/order-unknown-field", "GET", "/api/children/?ordering=picture", tok="tok_admin")
req("children/patch", "PATCH", "/api/children/{{slug_ada}}/", tok="tok_admin", json_body={"due_date": "2026-01-20"})
req("children/patch-as-carer", "PATCH", "/api/children/{{slug_ada}}/", tok="tok_carer", json_body={"due_date": "2026-01-21"})
req("children/put", "PUT", "/api/children/{{slug_ada}}/", tok="tok_admin", json_body={"first_name": "Ada", "birth_date": "2026-01-10"})
req("children/delete-as-carer", "DELETE", "/api/children/{{slug_temp}}/", tok="tok_carer")

# Placed early on purpose: an isolated write trial replays the corpus up to the endpoint's first request, so these
# sections come right after the children they need. From here on `hook_1` stays active: every later write queues an event.
# R8: caregivers, app-data, webhook endpoints ----------------------------------------------------------------------
req(
    "caregivers/create",
    "POST",
    "/api/caregivers/",
    tok="tok_admin",
    json_body={"username": "nanny", "first_name": "Nan", "email": "nanny@example.test"},
    captures={"cg_nanny": "body.id", "tok_nanny": "body.api_key"},
)
req(
    "caregivers/create-expired",
    "POST",
    "/api/caregivers/",
    tok="tok_admin",
    json_body={"username": "oldsitter", "access_expires": "2026-06-01T00:00:00Z"},
    captures={"cg_old": "body.id", "tok_old": "body.api_key"},
)
req("caregivers/create-duplicate", "POST", "/api/caregivers/", tok="tok_admin", json_body={"username": "nanny"})
req("caregivers/create-bad", "POST", "/api/caregivers/", tok="tok_admin", json_body={"username": "bad name!", "email": "nope"})
req("caregivers/create-as-carer", "POST", "/api/caregivers/", tok="tok_carer", json_body={"username": "sneaky"})
req("caregivers/list", "GET", "/api/caregivers/", tok="tok_admin")
req("caregivers/list-active", "GET", "/api/caregivers/?is_active=true", tok="tok_admin")
req("caregivers/get", "GET", "/api/caregivers/{{cg_nanny}}/", tok="tok_admin")
req("caregivers/get-admin", "GET", "/api/caregivers/1/", tok="tok_admin")
req("caregivers/new-key-works", "GET", "/api/children/", tok="tok_nanny")
req("caregivers/expired-key", "GET", "/api/children/", tok="tok_old")
req("caregivers/patch-expiry", "PATCH", "/api/caregivers/{{cg_nanny}}/", tok="tok_admin", json_body={"access_expires": "2026-07-01T00:00:00Z", "last_name": "Poppins"})
req("caregivers/deactivate", "PATCH", "/api/caregivers/{{cg_nanny}}/", tok="tok_admin", json_body={"is_active": False})
req("caregivers/inactive-key", "GET", "/api/children/", tok="tok_nanny")
req("caregivers/delete", "DELETE", "/api/caregivers/{{cg_nanny}}/", tok="tok_admin")

req(
    "app-data/create",
    "POST",
    "/api/app-data/",
    tok="tok_admin",
    json_body={"child": "{{child_ada}}", "app": "my-app", "key": "schedule", "value": {"wake": "07:00", "naps": [1, 2]}},
    captures={"appdata_1": "body.id"},
)
req(
    "app-data/create-duplicate",
    "POST",
    "/api/app-data/",
    tok="tok_admin",
    json_body={"child": "{{child_ada}}", "app": "my-app", "key": "schedule", "value": 1},
)
req("app-data/create-null", "POST", "/api/app-data/", tok="tok_admin", json_body={"child": "{{child_ada}}", "app": "my-app", "key": "x", "value": None})
req("app-data/create-bad-slug", "POST", "/api/app-data/", tok="tok_admin", json_body={"child": "{{child_ada}}", "app": "my app", "key": "x/y", "value": "s"})
req("app-data/create-list", "POST", "/api/app-data/", tok="tok_admin", json_body={"child": "{{child_zoe}}", "app": "other", "key": "list", "value": []})
req("app-data/patch", "PATCH", "/api/app-data/{{appdata_1}}/", tok="tok_admin", json_body={"value": "plain text"})
req("app-data/list", "GET", "/api/app-data/", tok="tok_admin")
req("app-data/list-app", "GET", "/api/app-data/?app=other", tok="tok_admin")
req("app-data/as-carer", "GET", "/api/app-data/", tok="tok_carer")

req(
    "webhook-endpoints/create",
    "POST",
    "/api/webhook-endpoints/",
    tok="tok_admin",
    json_body={"name": "Home hub", "url": "http://127.0.0.1:9/hook"},
    captures={"hook_1": "body.id", "hook_secret": "body.secret"},
)
req(
    "webhook-endpoints/create-own-secret",
    "POST",
    "/api/webhook-endpoints/",
    tok="tok_admin",
    json_body={"name": "Another", "url": "https://hooks.example.test/in?x=1", "secret": "a-secret-of-20-chars"},
    captures={"hook_2": "body.id"},  # its secret was sent, so it is not in the answer
)
req(
    "webhook-endpoints/create-bad",
    "POST",
    "/api/webhook-endpoints/",
    tok="tok_admin",
    json_body={"name": "", "url": "ftp://example.test/x", "secret": "short"},
)
req("webhook-endpoints/list", "GET", "/api/webhook-endpoints/", tok="tok_admin")
req("webhook-endpoints/get", "GET", "/api/webhook-endpoints/{{hook_1}}/", tok="tok_admin")
req("webhook-endpoints/as-carer", "GET", "/api/webhook-endpoints/", tok="tok_carer")
req(
    "webhook-endpoints/event-source",
    "POST",
    "/api/notes/",
    tok="tok_admin",
    json_body={"child": "{{child_zoe}}", "note": "Queued for both endpoints", "time": "2026-06-14T16:00:00Z"},
    captures={"note_hooked": "body.id"},
)
req("webhook-endpoints/deactivate", "PATCH", "/api/webhook-endpoints/{{hook_2}}/", tok="tok_admin", json_body={"active": False})
req("webhook-endpoints/event-after-deactivate", "PATCH", "/api/notes/{{note_hooked}}/", tok="tok_admin", json_body={"note": "Only one endpoint now"})
req("webhook-endpoints/event-on-delete", "DELETE", "/api/notes/{{note_hooked}}/", tok="tok_admin")
req("webhook-endpoints/list-active", "GET", "/api/webhook-endpoints/?active=false", tok="tok_admin")
req(
    "webhook-endpoints/create-temporary",
    "POST",
    "/api/webhook-endpoints/",
    tok="tok_admin",
    json_body={"name": "Temporary", "url": "http://127.0.0.1:9/tmp"},
    captures={"hook_tmp": "body.id", "hook_tmp_secret": "body.secret"},
)
req("webhook-endpoints/delete", "DELETE", "/api/webhook-endpoints/{{hook_tmp}}/", tok="tok_admin")

# R3 end, R10: deletes and errors ----------------------------------------------------------------------------------
req("children/delete", "DELETE", "/api/children/{{slug_temp}}/", tok="tok_admin")
req("children/delete-again", "DELETE", "/api/children/{{slug_temp}}/", tok="tok_admin")
req("errors/unknown-route", "GET", "/api/nothing-here/", tok="tok_admin")
req("errors/unknown-route-anonymous", "GET", "/api/children/a/b/")
req("errors/missing-slash", "GET", "/api/children?limit=1", tok="tok_admin")
req("errors/profile-with-slash", "GET", "/api/profile/", tok="tok_admin")
req("errors/wrong-method-on-list", "DELETE", "/api/feedings/", tok="tok_admin")
req("errors/patch-on-list", "PATCH", "/api/children/", tok="tok_admin", json_body={})
req("errors/caregiver-delete-method", "DELETE", "/api/caregivers/{{cg_old}}/", tok="tok_admin")
req("errors/profile-post", "POST", "/api/profile", tok="tok_admin", json_body={})
req("errors/text-body", "POST", "/api/notes/", tok="tok_admin", body="note=plain", content_type="text/plain")
req("errors/form-body", "POST", "/api/notes/", tok="tok_admin", body="child={{child_ada}}&note=From+a+form&time=2026-06-14T17:00:00Z", content_type=FORM)

# R1 end: sign out (the reader's session is not used after this) -------------------------------------------------------------------------------------------------
req("auth/sign-out", "POST", "/api/auth/logout/", headers=cookie("reader"))
req("auth/after-sign-out", "GET", "/api/profile", headers={"Cookie": "sessionid={{sess_reader}}"})



# R7: timers -------------------------------------------------------------------------------------------------------
req("timers/create-empty", "POST", "/api/timers/", tok="tok_admin", json_body={}, captures={"timer_plain": "body.id"})
req(
    "timers/create-for-child",
    "POST",
    "/api/timers/",
    tok="tok_admin",
    json_body={"child": "{{child_ada}}", "name": "Night feed", "start": "2026-06-15T11:20:00Z"},
    captures={"timer_feed": "body.id"},
)
req(
    "timers/create-carer",
    "POST",
    "/api/timers/",
    tok="tok_carer",
    json_body={"child": "{{child_ada}}", "start": "2026-06-15T10:00:00Z"},
    captures={"timer_carer": "body.id"},
)
req(
    "timers/create-in-future",
    "POST",
    "/api/timers/",
    tok="tok_admin",
    json_body={"start": "2026-06-15T13:00:00Z"},
)
req("timers/create-bad-child", "POST", "/api/timers/", tok="tok_admin", json_body={"child": 999})
req("timers/list", "GET", "/api/timers/", tok="tok_admin")
req("timers/list-by-user", "GET", "/api/timers/?user=1", tok="tok_admin")
req("timers/get", "GET", "/api/timers/{{timer_feed}}/", tok="tok_admin")
req("timers/patch-name", "PATCH", "/api/timers/{{timer_plain}}/", tok="tok_admin", json_body={"name": "Nap"})
req("timers/patch-empty-name", "PATCH", "/api/timers/{{timer_plain}}/", tok="tok_admin", json_body={"name": ""})
req("timers/carer-takes-admin-timer", "PATCH", "/api/timers/{{timer_plain}}/", tok="tok_carer", json_body={"user": 3})
req("timers/restart", "PATCH", "/api/timers/{{timer_plain}}/restart/", tok="tok_admin")
req("timers/restart-get", "GET", "/api/timers/{{timer_plain}}/restart/", tok="tok_admin")
req("timers/restart-unknown", "PATCH", "/api/timers/9999/restart/", tok="tok_admin")

# R4: timed entries ------------------------------------------------------------------------------------------------
req(
    "feedings/create",
    "POST",
    "/api/feedings/",
    tok="tok_admin",
    json_body={
        "child": "{{child_ada}}",
        "start": "2026-06-14T06:00:00Z",
        "end": "2026-06-14T06:25:30Z",
        "type": "breast milk",
        "method": "left breast",
        "notes": "calm",
        "tags": ["morning", "calm"],
    },
    captures={"feeding_1": "body.id"},
)
req(
    "feedings/create-bottle",
    "POST",
    "/api/feedings/",
    tok="tok_carer",
    json_body={
        "child": "{{child_ada}}",
        "start": "2026-06-14T09:00:00+02:00",
        "end": "2026-06-14T09:10:00+02:00",
        "type": "formula",
        "method": "bottle",
        "amount": 120.5,
    },
    captures={"feeding_2": "body.id"},
)
req(
    "feedings/create-overlap",
    "POST",
    "/api/feedings/",
    tok="tok_admin",
    json_body={
        "child": "{{child_ada}}",
        "start": "2026-06-14T06:10:00Z",
        "end": "2026-06-14T06:40:00Z",
        "type": "formula",
        "method": "bottle",
    },
)
req(
    "feedings/create-end-before-start",
    "POST",
    "/api/feedings/",
    tok="tok_admin",
    json_body={
        "child": "{{child_ada}}",
        "start": "2026-06-13T06:10:00Z",
        "end": "2026-06-13T05:40:00Z",
        "type": "formula",
        "method": "bottle",
    },
)
req(
    "feedings/create-too-long",
    "POST",
    "/api/feedings/",
    tok="tok_admin",
    json_body={
        "child": "{{child_ada}}",
        "start": "2026-06-10T06:00:00Z",
        "end": "2026-06-11T06:00:01Z",
        "type": "formula",
        "method": "bottle",
    },
)
req(
    "feedings/create-future",
    "POST",
    "/api/feedings/",
    tok="tok_admin",
    json_body={
        "child": "{{child_ada}}",
        "start": "2026-06-15T12:30:00Z",
        "end": "2026-06-15T12:45:00Z",
        "type": "formula",
        "method": "bottle",
    },
)
req("feedings/create-missing", "POST", "/api/feedings/", tok="tok_admin", json_body={"type": "formula"})
req(
    "feedings/create-bad-choice",
    "POST",
    "/api/feedings/",
    tok="tok_admin",
    json_body={
        "child": "{{child_ada}}",
        "start": "2026-06-12T06:00:00Z",
        "end": "2026-06-12T06:20:00Z",
        "type": "juice",
        "method": "cup",
        "amount": "lots",
    },
)
req(
    "feedings/create-bad-datetime",
    "POST",
    "/api/feedings/",
    tok="tok_admin",
    json_body={"child": "{{child_ada}}", "start": "noon", "end": "2026-06-12", "type": "formula", "method": "bottle"},
)
req(
    "feedings/create-with-timer",
    "POST",
    "/api/feedings/",
    tok="tok_admin",
    json_body={"timer": "{{timer_feed}}", "type": "breast milk", "method": "both breasts"},
    captures={"feeding_3": "body.id"},
)
req("feedings/timer-is-gone", "GET", "/api/timers/{{timer_feed}}/", tok="tok_admin")
req(
    "feedings/create-with-unknown-timer",
    "POST",
    "/api/feedings/",
    tok="tok_admin",
    json_body={"timer": 9999, "type": "formula", "method": "bottle"},
)
req(
    "feedings/create-with-null-timer",
    "POST",
    "/api/feedings/",
    tok="tok_admin",
    json_body={"timer": None, "child": "{{child_ada}}", "type": "formula", "method": "bottle"},
)
req(
    "feedings/reader-uses-carer-timer",
    "POST",
    "/api/feedings/",
    tok="tok_reader",
    json_body={"timer": "{{timer_carer}}", "type": "formula", "method": "bottle"},
)
req("feedings/list", "GET", "/api/feedings/", tok="tok_admin")
req("feedings/list-child", "GET", "/api/feedings/?child={{child_ada}}", tok="tok_admin")
req("feedings/list-child-zoe", "GET", "/api/feedings/?child={{child_zoe}}", tok="tok_admin")
req("feedings/list-start-min", "GET", "/api/feedings/?start_min=2026-06-14T07:00:00Z", tok="tok_admin")
req("feedings/list-date-filter", "GET", "/api/feedings/?start_min=2026-06-14", tok="tok_admin")
req("feedings/list-type", "GET", "/api/feedings/?type=formula", tok="tok_admin")
req("feedings/list-bad-type", "GET", "/api/feedings/?type=juice", tok="tok_admin")
req("feedings/list-tags", "GET", "/api/feedings/?tags=calm", tok="tok_admin")
req("feedings/order-amount", "GET", "/api/feedings/?ordering=amount", tok="tok_admin")
req("feedings/order-desc-duration", "GET", "/api/feedings/?ordering=-duration", tok="tok_admin")
req("feedings/order-bogus", "GET", "/api/feedings/?ordering=notes", tok="tok_admin")
req("feedings/page-1", "GET", "/api/feedings/?limit=1", tok="tok_admin")
req("feedings/page-2", "GET", "/api/feedings/?limit=1&offset=1", tok="tok_admin")
req("feedings/page-bad", "GET", "/api/feedings/?limit=x&offset=-3", tok="tok_admin")
req("feedings/page-past-end", "GET", "/api/feedings/?offset=50", tok="tok_admin")
req("feedings/get", "GET", "/api/feedings/{{feeding_1}}/", tok="tok_admin")
req("feedings/get-unknown", "GET", "/api/feedings/9999/", tok="tok_admin")
req("feedings/get-not-a-number", "GET", "/api/feedings/abc/", tok="tok_admin")
req("feedings/patch-amount", "PATCH", "/api/feedings/{{feeding_1}}/", tok="tok_admin", json_body={"amount": 30})
req(
    "feedings/patch-end-before-start",
    "PATCH",
    "/api/feedings/{{feeding_1}}/",
    tok="tok_admin",
    json_body={"end": "2026-06-14T05:00:00Z"},
)
req(
    "feedings/patch-end",
    "PATCH",
    "/api/feedings/{{feeding_1}}/",
    tok="tok_admin",
    json_body={"end": "2026-06-14T06:40:15.250000Z", "tags": ["calm"]},
)
req("feedings/patch-as-reader", "PATCH", "/api/feedings/{{feeding_1}}/", tok="tok_reader", json_body={"amount": 1})
req("feedings/put", "PUT", "/api/feedings/{{feeding_1}}/", tok="tok_admin", json_body={"amount": 1})
req("feedings/delete", "DELETE", "/api/feedings/{{feeding_2}}/", tok="tok_admin")
req("feedings/delete-again", "DELETE", "/api/feedings/{{feeding_2}}/", tok="tok_admin")

req(
    "sleep/create",
    "POST",
    "/api/sleep/",
    tok="tok_carer",
    json_body={"child": "{{child_ada}}", "start": "2026-06-14T13:00:00Z", "end": "2026-06-14T14:30:00Z", "nap": True},
    captures={"sleep_1": "body.id"},
)
req(
    "sleep/create-night",
    "POST",
    "/api/sleep/",
    tok="tok_admin",
    json_body={"child": "{{child_ada}}", "start": "2026-06-13T20:00:00Z", "end": "2026-06-14T05:00:00Z", "notes": ""},
)
req(
    "sleep/create-overlap",
    "POST",
    "/api/sleep/",
    tok="tok_admin",
    json_body={"child": "{{child_ada}}", "start": "2026-06-14T14:00:00Z", "end": "2026-06-14T15:00:00Z"},
)
req(
    "sleep/create-other-child-same-time",
    "POST",
    "/api/sleep/",
    tok="tok_admin",
    json_body={"child": "{{child_zoe}}", "start": "2026-06-14T14:00:00Z", "end": "2026-06-14T15:00:00Z", "nap": None},
)
req(
    "sleep/create-end-future",
    "POST",
    "/api/sleep/",
    tok="tok_admin",
    json_body={"child": "{{child_zoe}}", "start": "2026-06-15T11:00:00Z", "end": "2026-06-15T12:30:00Z"},
)
req("sleep/list", "GET", "/api/sleep/", tok="tok_admin")
req("sleep/list-nap", "GET", "/api/sleep/?nap=true", tok="tok_admin")
req("sleep/list-end-max", "GET", "/api/sleep/?end_max=2026-06-14T10:00:00Z", tok="tok_admin")
req("sleep/patch-nap", "PATCH", "/api/sleep/{{sleep_1}}/", tok="tok_admin", json_body={"nap": False})
req(
    "sleep/patch-into-overlap",
    "PATCH",
    "/api/sleep/{{sleep_1}}/",
    tok="tok_admin",
    json_body={"start": "2026-06-14T04:00:00Z"},
)

req(
    "tummy-times/create",
    "POST",
    "/api/tummy-times/",
    tok="tok_carer",
    json_body={
        "child": "{{child_zoe}}",
        "start": "2026-06-14T10:00:00Z",
        "end": "2026-06-14T10:05:00Z",
        "milestone": "Rolled over",
    },
    captures={"tummy_1": "body.id"},
)
req(
    "tummy-times/create-with-timer-and-child",
    "POST",
    "/api/tummy-times/",
    tok="tok_carer",
    json_body={"timer": "{{timer_carer}}", "child": "{{child_zoe}}", "milestone": ""},
)
req("tummy-times/list", "GET", "/api/tummy-times/", tok="tok_admin")
req("tummy-times/list-milestone", "GET", "/api/tummy-times/?milestone=Rolled%20over", tok="tok_admin")
req("tummy-times/delete-as-carer", "DELETE", "/api/tummy-times/{{tummy_1}}/", tok="tok_carer")

req(
    "pumping/create",
    "POST",
    "/api/pumping/",
    tok="tok_admin",
    json_body={"child": "{{child_ada}}", "amount": 80, "start": "2026-06-14T15:00:00Z", "end": "2026-06-14T15:20:00Z"},
    captures={"pumping_1": "body.id"},
)
req(
    "pumping/create-as-carer",
    "POST",
    "/api/pumping/",
    tok="tok_carer",
    json_body={"child": "{{child_ada}}", "amount": 80, "start": "2026-06-13T15:00:00Z", "end": "2026-06-13T15:20:00Z"},
)
req("pumping/create-no-amount", "POST", "/api/pumping/", tok="tok_admin", json_body={"child": "{{child_ada}}", "start": "2026-06-12T15:00:00Z", "end": "2026-06-12T15:20:00Z"})
req("pumping/list", "GET", "/api/pumping/", tok="tok_admin")
req("pumping/list-as-carer", "GET", "/api/pumping/", tok="tok_carer")

# R5: point entries and growth -------------------------------------------------------------------------------------
req(
    "changes/create",
    "POST",
    "/api/changes/",
    tok="tok_carer",
    json_body={"child": "{{child_ada}}", "time": "2026-06-14T07:00:00Z", "wet": True, "solid": False, "color": "", "amount": 1.25},
    captures={"change_1": "body.id"},
)
req(
    "changes/create-solid",
    "POST",
    "/api/changes/",
    tok="tok_admin",
    json_body={"child": "{{child_zoe}}", "time": "2026-06-14T08:00:00Z", "wet": False, "solid": True, "color": "yellow", "tags": ["night"]},
)
req(
    "changes/create-bad-color",
    "POST",
    "/api/changes/",
    tok="tok_admin",
    json_body={"child": "{{child_ada}}", "time": "2026-06-14T09:00:00Z", "wet": "maybe", "solid": False, "color": "blue"},
)
req("changes/create-missing", "POST", "/api/changes/", tok="tok_admin", json_body={"child": "{{child_ada}}"})
req(
    "changes/create-future",
    "POST",
    "/api/changes/",
    tok="tok_admin",
    json_body={"child": "{{child_ada}}", "time": "2027-01-01T00:00:00Z", "wet": True, "solid": True},
)
req(
    "changes/create-unknown-child",
    "POST",
    "/api/changes/",
    tok="tok_admin",
    json_body={"child": 999, "time": "2026-06-14T09:00:00Z", "wet": True, "solid": True},
)
req("changes/list", "GET", "/api/changes/", tok="tok_admin")
req("changes/list-child", "GET", "/api/changes/?child={{child_zoe}}", tok="tok_admin")
req("changes/list-wet", "GET", "/api/changes/?wet=true", tok="tok_admin")
req("changes/list-color", "GET", "/api/changes/?color=yellow", tok="tok_admin")
req("changes/list-unknown-child", "GET", "/api/changes/?child=999", tok="tok_admin")
req("changes/order-amount", "GET", "/api/changes/?ordering=-amount", tok="tok_admin")
req("changes/patch", "PATCH", "/api/changes/{{change_1}}/", tok="tok_carer", json_body={"solid": True, "color": "green"})
req("changes/delete-as-carer", "DELETE", "/api/changes/{{change_1}}/", tok="tok_carer")

req(
    "notes/create",
    "POST",
    "/api/notes/",
    tok="tok_carer",
    json_body={"child": "{{child_ada}}", "note": "First smile", "time": "2026-06-14T11:00:00Z"},
    captures={"note_1": "body.id"},
)
req("notes/create-no-time", "POST", "/api/notes/", tok="tok_admin", json_body={"child": "{{child_zoe}}", "note": "Hiccups"})
req("notes/create-blank", "POST", "/api/notes/", tok="tok_admin", json_body={"child": "{{child_zoe}}", "note": ""})
req("notes/list", "GET", "/api/notes/", tok="tok_admin")
req("notes/list-tags", "GET", "/api/notes/?tags=milestone", tok="tok_admin")
req("notes/tag-as-admin", "PATCH", "/api/notes/{{note_1}}/", tok="tok_admin", json_body={"tags": ["milestone"]})
req("notes/patch-tags", "PATCH", "/api/notes/{{note_1}}/", tok="tok_admin", json_body={"tags": ["milestone", "smile"]})
req("notes/carer-keeps-tags", "PATCH", "/api/notes/{{note_1}}/", tok="tok_carer", json_body={"note": "First big smile", "tags": ["smile", "milestone"]})
req("notes/carer-changes-tags", "PATCH", "/api/notes/{{note_1}}/", tok="tok_carer", json_body={"tags": ["smile"]})

req(
    "temperature/create",
    "POST",
    "/api/temperature/",
    tok="tok_admin",
    json_body={"child": "{{child_ada}}", "temperature": 37.4, "time": "2026-06-14T12:00:00Z"},
    captures={"temp_1": "body.id"},
)
req("temperature/create-text", "POST", "/api/temperature/", tok="tok_admin", json_body={"child": "{{child_ada}}", "temperature": "warm"})
req("temperature/list", "GET", "/api/temperature/", tok="tok_admin")
req("temperature/list-time-max", "GET", "/api/temperature/?time_max=2026-06-14T11:59:59Z", tok="tok_admin")

req(
    "medication/create",
    "POST",
    "/api/medication/",
    tok="tok_admin",
    json_body={
        "child": "{{child_ada}}",
        "name": "Vitamin D",
        "dosage": 0.5,
        "dosage_unit": "ml",
        "time": "2026-06-14T08:30:00Z",
        "next_dose_interval": "1 00:00:00",
    },
    captures={"med_1": "body.id"},
)
req(
    "medication/create-bad-unit",
    "POST",
    "/api/medication/",
    tok="tok_admin",
    json_body={"child": "{{child_ada}}", "name": "X", "dosage": -1, "dosage_unit": "spoon", "next_dose_interval": "often"},
)
req("medication/create-minimal", "POST", "/api/medication/", tok="tok_carer", json_body={"child": "{{child_zoe}}", "name": "Drops"})
req("medication/list", "GET", "/api/medication/", tok="tok_admin")
req("medication/list-name", "GET", "/api/medication/?name=Vitamin%20D", tok="tok_admin")
req("medication/patch", "PATCH", "/api/medication/{{med_1}}/", tok="tok_admin", json_body={"dosage": "5.0", "notes": "Updated dosage"})

for kind, field, value in (
    ("weight", "weight", 4.2),
    ("height", "height", 54.5),
    ("head-circumference", "head_circumference", 37.25),
    ("bmi", "bmi", 14.1),
):
    req(f"{kind}/list-empty", "GET", f"/api/{kind}/", tok="tok_admin")
    req(
        f"{kind}/create",
        "POST",
        f"/api/{kind}/",
        tok="tok_admin",
        json_body={"child": "{{child_ada}}", field: value, "date": "2026-06-01", "notes": "clinic"},
        captures={f"{kind.replace('-', '_')}_1": "body.id"},
    )
    req(f"{kind}/create-no-date", "POST", f"/api/{kind}/", tok="tok_admin", json_body={"child": "{{child_zoe}}", field: str(value)})
    req(
        f"{kind}/create-future",
        "POST",
        f"/api/{kind}/",
        tok="tok_admin",
        json_body={"child": "{{child_ada}}", field: value, "date": "2026-06-16"},
    )
    req(f"{kind}/create-as-carer", "POST", f"/api/{kind}/", tok="tok_carer", json_body={"child": "{{child_ada}}", field: value, "date": "2026-05-01"})
    req(f"{kind}/list", "GET", f"/api/{kind}/", tok="tok_admin")
    req(f"{kind}/list-date", "GET", f"/api/{kind}/?date=2026-06-01", tok="tok_admin")
    req(f"{kind}/patch", "PATCH", "/api/%s/{{%s_1}}/" % (kind, kind.replace("-", "_")), tok="tok_admin", json_body={field: value + 1, "tags": ["growth"]})

# R6: tags ---------------------------------------------------------------------------------------------------------
req("tags/list", "GET", "/api/tags/", tok="tok_admin")
req("tags/get", "GET", "/api/tags/morning/", tok="tok_admin")
req("tags/create", "POST", "/api/tags/", tok="tok_admin", json_body={"name": "Doctor visit", "color": "#12aB34"},
    captures={"tag_doctor": "body.slug"})
req("tags/create-default-color", "POST", "/api/tags/", tok="tok_admin", json_body={"name": "Bath time"},
    captures={"tag_bath": "body.slug"})
req("tags/create-bad-color", "POST", "/api/tags/", tok="tok_admin", json_body={"name": "Red", "color": "red"})
req("tags/create-duplicate", "POST", "/api/tags/", tok="tok_admin", json_body={"name": "Doctor visit"})
req("tags/patch-color", "PATCH", "/api/tags/{{tag_doctor}}/", tok="tok_admin", json_body={"color": "#000000"})
req("tags/list-ordered", "GET", "/api/tags/?ordering=-name", tok="tok_admin")
req(
    "tags/carer-new-tag",
    "POST",
    "/api/notes/",
    tok="tok_carer",
    json_body={"child": "{{child_ada}}", "note": "Tagged by a caregiver", "time": "2026-06-14T11:30:00Z", "tags": ["brand-new"]},
)
req("tags/reader-create-tag", "POST", "/api/tags/", tok="tok_reader", json_body={"name": "Reader tag"})
req("tags/delete", "DELETE", "/api/tags/{{tag_bath}}/", tok="tok_admin")

def hoist_first_writes(reqs):
    """Move the first request of each write endpoint (method and path template, the key the access matrix uses) up to
    just after the request that captures the last variable it needs. The isolated write trials of the access matrix
    replay the corpus up to that request once per role, so this keeps a proof run inside the hosted job's time limit.
    A request whose path names no captured variable stays where it is (it may depend on state, not on a variable), and
    so does every request that is not the first of its endpoint."""
    import re as _re

    captured_at = {}
    for i, r in enumerate(reqs):
        for c in r.get("captures", []):
            captured_at.setdefault(c["var"], i)
    seen, out = set(), []
    moves = {}
    for i, r in enumerate(reqs):
        key = r["method"] + " " + r["path"].split("?")[0]
        if r["method"] in ("POST", "PUT", "PATCH", "DELETE") and key not in seen:
            seen.add(key)
            path_vars = _re.findall(r"\{\{(\w+)\}\}", r["path"])
            all_vars = _re.findall(r"\{\{(\w+)\}\}", json.dumps(r))
            # a create (POST) depends on its variables only; a change or delete of a literal path may depend on state
            # variables nobody captures are the config's own (`chain.vars`, `uid`): always there
            if (path_vars or r["method"] == "POST") and all(captured_at.get(v, -1) < i for v in all_vars):
                deps = [captured_at[v] for v in all_vars if v in captured_at]
                dep = max(deps) if deps else -1
                if deps and dep + 1 < i:
                    moves[i] = dep
    def emit(i):
        out.append(reqs[i])
        for j in sorted(k for k, d in moves.items() if d == i):
            emit(j)

    for i in range(len(reqs)):
        if i not in moves:
            emit(i)
    assert len(out) == len(reqs)
    return out


REQ[:] = hoist_first_writes(REQ)


def role(name, key):
    return {"name": name, "headers": {"Authorization": "Token %s" % key}}


def sql(name):
    return (SQL / f"{name}.sql").read_text().strip()


def db():
    if not SQL.exists():
        return None
    logical = json.loads((SQL / "logical.json").read_text())
    names = list(logical["tables"]) + list(logical.get("checks", {}))
    side = lambda s: {
        "connection": {"kind": "command", "command": "${PAIR_DIR}/rig/sqlq-pg.sh %s" % s},
        "tables": {t: sql(t) for t in logical["tables"]},
        **({"checks": {c: sql(c) for c in logical["checks"]}} if logical.get("checks") else {}),
    }
    del names
    out = {"logical": logical["tables"], "old": side("old"), "new": side("new")}
    if logical.get("checks"):
        out["checks"] = logical["checks"]
    return out


config = {
    "title": "Baby Buddy: Django REST framework to FastAPI",
    "outDir": "results/babybuddy",
    "headers": {"Accept": "application/json"},
    "old": {
        "name": "django",
        "baseUrl": "http://127.0.0.1:${RWA_RIG_PORT_OLD:-18281}",
        "reset": "${PAIR_DIR}/rig/rig.sh reset old >/dev/null",
        "ready": {"path": "/api/", "timeoutMs": 90000},
    },
    "new": {
        "name": "fastapi",
        "baseUrl": "http://127.0.0.1:${RWA_RIG_PORT_NEW:-18282}",
        "reset": "${PAIR_DIR}/rig/rig.sh reset new >/dev/null",
        "ready": {"path": "/api/", "timeoutMs": 90000},
    },
    "corpus": [{"kind": "requests", "requests": REQ}],
    "probes": {"maxPerRequest": 8},
    "noiseRuns": 1,
    "timeoutMs": 20000,
    "determinism": {"runId": "r1"},
    "chain": {"vars": {"tok_reader": READER_KEY, "tok_carer": CARER_KEY}},
    "roles": [role("reader", READER_KEY), role("carer", CARER_KEY)],
    "matrix": {"isolatedWrites": True},
    "waivers": [],
    # every header Baby Buddy's middleware adds, besides the defaults (PREREG amendment of 18 Dec)
    "normalise": {
        "headers": [
            "content-type", "www-authenticate", "allow", "location", "vary", "x-frame-options",
            "x-content-type-options", "referrer-policy", "cross-origin-opener-policy", "content-language",
            "cache-control", "expires",
        ],
        "cookies": True,
    },
}
d = db()
if d:
    config["db"] = d

OUT.write_text(json.dumps(config, indent=2, ensure_ascii=False) + "\n")
print(f"wrote {os.path.relpath(OUT)}: {len(REQ)} requests")
