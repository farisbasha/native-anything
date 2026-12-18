# Port log: django-to-fastapi, application `babybuddy`

Written while porting Baby Buddy's REST API (Django REST framework) to FastAPI with SQLAlchemy and Alembic. "Local"
means this Mac: the original at its pin on Python 3.12 from `uv` with its own `requirements.txt`, the port in a second
`uv` environment, a private PostgreSQL 17, and the proof folder's `sitecustomize.py` and `hostproxy.py` on both sides.
Hosted runs are named by their id.

## What I read

- The original at its pin: `api/urls.py`, `api/views.py`, `api/serializers.py`, `api/filters.py`,
  `api/permissions.py`, `api/authentication.py`, `api/filter_backends.py`, `core/models.py`, `core/utils.py`,
  `babybuddy/models.py`, `babybuddy/middleware.py`, `babybuddy/apps.py`, `babybuddy/site_settings.py`,
  `babybuddy/settings/base.py`, `babybuddy/management/commands/{createuser,migrate}.py`, `webhooks/{models,signals}.py`,
  the error templates and the percentile migrations.
- The libraries' own source in the original's environment: DRF 3.18 (`views.py`, `generics.py`, `fields.py`,
  `relations.py`, `pagination.py`, `filters.py`, `authentication.py`, `utils/urls.py`), Django 5.2
  (`middleware/csrf.py`, `views/csrf.py`, `core/signing.py`, `contrib/sessions/backends/base.py`,
  `contrib/auth/hashers.py`, `utils/dateparse.py`, `utils/text.py`, `conf/locale/en/formats.py`), django-filter 25.2
  (`filterset.py`, `rest_framework/backends.py`) and django-taggit 6.1 (`managers.py`, `models.py`, `serializers.py`).
- The pack's first application (`examples/api-django-to-fastapi`) and its rules; `packs/django-to-axum`.

## Log

1. **No scaffold for a second application.** `rwa new proof django-to-fastapi-babybuddy` refuses (it wants a pack of
   that name), and `rwa pr ready` reads `examples/api-django-to-fastapi-babybuddy/` as a second pack name. The folder
   was written by hand after `examples/api-django-to-fastapi`, with its own prefix (`rwa-bb`) and ports, and a
   separate pull request makes the API proof scripts carry `app` into the ledger (`proof.json` `app`). Not a rule:
   tooling.
2. **The read-only and caregiver accounts cannot read `/api/profile`** (403 on the original: no
   `babybuddy.view_settings` in either group), so their API keys cannot come from the API. The rig writes one fixed key
   each into `authtoken_token`, the same on both sides (PREREG amendment). Not a rule: setup.
3. **Absolute URLs come from `Host`.** The first A/A run of the original against itself (local, 234 requests) differed
   in 4 items, all absolute URLs naming `127.0.0.1:18281` against `:18282` (API root, `next`, `previous`). Both sides
   now answer behind the same proxy with `Host: babybuddy.test` (PREREG amendment). The port builds every absolute URL
   from the request's `Host` like `HttpRequest.build_absolute_uri()`. Rule `lists.01`.
4. **Second A/A run** (local, 234 requests, DB mapping on): 349 of 353, one finding in the mapping itself: an unusable
   password (`!` + 40 random characters) was split on `$`, so the random part was compared. The mapping now reports
   `!` alone. Three requests were never sent faithfully: a caregiver's create with `tags` is a 403 on the original
   (caregivers have no `core.change_tag`), so nothing was captured from it; the corpus moved those tags to the admin.
   Not a rule: corpus.
5. **The schema from the original's own database.** `sqlacodegen 5.0.0` over a database the original's migrations
   built gives SQLAlchemy models with every table, column type, identity, index (with `varchar_pattern_ops`),
   constraint name and `DEFERRABLE INITIALLY DEFERRED` foreign key; `alembic revision --autogenerate` against an empty
   database turns them into `0001_schema.py`. The catalogue queries of R12 give the same 465 rows on both databases,
   checked before the first run. Rules `orm.01`, `orm.02`.
6. **Data the migrations write.** Content types, permissions (with their ids: `core_tagged.content_type_id` and the
   group permissions point at them), the two groups, the nap settings and the WHO percentile tables come from the
   original's migrations and `post_migrate` handlers; `admin/admin` comes from its overridden `migrate` command.
   `0002_data.py` writes them, ids included, then moves each identity on with `setval`. Rule `orm.03`.
7. **Management commands are part of the API surface.** Deployments make accounts with `manage.py createuser
   --read-only|--caregiver`; the port has `python -m app.manage createuser` with the same options and the same
   account (superuser unless a group is named). Rule `orm.04`.
8. **DRF answers before the method.** `DjangoModelPermissions` runs in `initial()`, before the handler is looked up:
   anonymous gets 403 `Authentication credentials were not provided.` (SessionAuthentication comes first and has no
   `WWW-Authenticate`, so DRF turns every 401 into 403); Baby Buddy's permission map leaves `PUT` out, so `PUT` is
   405 for every signed-in user; `DELETE` on a list needs the delete permission before it is 405. Rules `drf.01`,
   `drf.02`.
9. **`Allow` on every DRF answer**, errors included, in Django's method order with `HEAD` after `GET` and `OPTIONS`
   last. Rule `drf.03`.
10. **`get_object` filters first.** `GenericAPIView.get_object` runs the filter backends, so `?child=` applies to a
    detail URL and a bad filter value is a 400 there too; a non-numeric pk is `{"detail": "Not found."}` (DRF's own
    `Http404`), a missing row `No Feeding matches the given query.` (Django's). Rule `drf.04`.
11. **Model `clean()` from the serializer.** `CoreModelSerializer.validate` builds the instance and calls
    `clean()`: a field dict becomes field errors, a plain message `non_field_errors`; the overlap message carries an
    HTML link with the en locale's `SHORT_DATETIME_FORMAT` ("06/14/2026 6 a.m.") and the web UI's URL. A Django
    `PermissionDenied` raised in `validate` or a `validate_<field>` method is a 403 with its own text. Rule `drf.05`.
12. **Ordering quirks.** `NoteViewSet.ordering_fields = "time"` is a string, which DRF iterates letter by letter: no
    ordering term is valid on notes. `order_by("child")` follows `Child.Meta.ordering`. Rules `lists.02`, `lists.03`.
13. **Filters.** django-filter's form reports all bad values at once; a boolean filter ignores what it cannot read;
    `tags=` is a join, so an entry with two matching tags is listed twice. Rule `lists.04`.
14. **First dev comparison** (local, my own replay of the 242 requests on both sides, status, body, cookies and three
    headers): 74 of 242 differed. Three causes: a `Row` formatted with `%` (permissions), the CSRF page's CSS `60%`
    read as a format directive, and a filter dict that built all three SQL comparisons for a boolean. Fixed; 17 left.
15. **Tags in the order added.** The original listed `["morning", "calm"]`, the port the alphabetical order. Hypothesis:
    the instance manager does not use `Tag.Meta.ordering`. taggit's `_TaggableManager.__init__` orders an instance's
    tags by the through row's pk. Fixed in `core.tag_names`. Rule `tags.01`.
16. **A `url` field is a `Location` header.** `CreateModelMixin.get_success_headers` puts `data["url"]` in `Location`;
    a webhook endpoint has a field named `url`, so its 201 carries the endpoint's own URL. Rule `drf.06`.
17. **Cascades.** Deleting a webhook endpoint was a 500 in the port: Django's collector deletes the queued events
    first (`on_delete=CASCADE`). The port deletes dependents explicitly, and for a child it sends the `post_delete`
    events of every watched row the collector removes. Rule `orm.05`.
18. **A missing slash.** Starlette answered `GET /api/children?limit=1` with 307 and an absolute URL; Django's
    `CommonMiddleware` answers 301 with a relative `Location`. `redirect_slashes` is off and the 404 handler appends the
    slash when the slashed path resolves. Rule `drf.07`. After this, the dev comparison was 0 of 242.

19. **A/A noise from a seeded generator.** The full A/A run (local, 242 requests, 656 probes, matrix, one noise run)
    passed 1021 of 1021, with a noise floor of 14 of 898 requests, all tag colours: the generator is seeded once per
    process and the noise pass continued the sequence. The rig restarts a side whenever a new pass of it begins
    (PREREG amendment). Not a rule: setup.
20. **First hosted run cancelled at the job's 45 minute limit** (run 50126061060): 13 to 15 minutes a pass in the
    isolated write trials. The corpus was reordered so each write endpoint's first request comes early (PREREG
    amendment); a pass now replays 8,220 requests instead of 22,416. The dev comparison stayed 0 of 243. Not a rule:
    corpus. Advice for the next proof of a pair: count the replayed requests (sum of the first-request positions of
    the write endpoints, times the roles plus one) before the first hosted run.
21. **The reorder audited.** The original replayed in both orders (local, 243 requests) differs in status for two:
    `head-circumference/patch`, which never had its id substituted (a `-` in the capture name; now `_`), and the
    added request. A first try had moved the tag delete before the duplicate-tag request and turned its 400 into a
    201; the duplicate now names a tag that stays. Not a rule: corpus.

22. **Second hosted run (50139153339): 121 of 1024, every side answered 502 at the start of its pass.** The rig
    restarted a side at the start of each pass (entry 19), and the proxy answered 502 while the side was still
    starting; "any answer means ready" (the rig's wait and the judge's) took 502 for ready, and a pass of 901 502s takes
    under two seconds, so the port's whole pass fell into its start-up. The artifact did record `app: babybuddy` and
    the Baby Buddy original in `proof-meta.json`. Fix: the rig waits for the side's own port, and the proxy waits for a
    refusing side instead of answering 502. The isolated write trials took about 5 minutes a pass after the reorder.
    Not a rule: rig. For the next rig: never let a proxy in front of a side answer while the side is down.

23. **First full local proof of the port** (local, 243 requests, 658 probes, matrix, one noise run): 974 of 1024,
    0 high, 19 medium, 34 low; noise floor 0 of 901 (the rig's restart per pass fixed the tag colours). Five causes,
    each measured in the findings before any change:
    - a JSON `null` body: the port said "Invalid data. Expected a dictionary, but got NoneType.", DRF "No data
      provided" (`Serializer.errors` turns the root field's `null` error into that text). 30 low findings.
    - a form-encoded PATCH (probe): the port set `wet` and `nap` that the form did not send. DRF's
      `Field.get_value` returns "not sent" for a missing form field on a partial update and the field's
      `default_empty_html` (False for a boolean, None for a nullable one) otherwise. 12 medium findings and two
      database columns.
    - a session POST with a body that does not parse and no CSRF header: the port said 403 "CSRF Failed", DRF 400
      "JSON parse error": `CsrfViewMiddleware` reads `request.POST` on a POST, which makes DRF parse the body first.
    - `DELETE /api/auth/login/` and `/logout/`: the port said 405, Django 403 with its CSRF page:
      `CsrfViewMiddleware.process_view` runs before the view refuses the method.
    - `core_note.image` stored as NULL by the port, '' by Django: an empty `FileField` is saved as '' even with
      `null=True`. The children mapping had hidden the same for `picture` with `coalesce`; it now compares the raw
      column.
    One change per cause. Rules `fields.06`, `fields.07`, `sess.07`, `sess.08`, `orm.08`.
24. **The next local run looked unchanged (958 of 1024) and tag colours differed too.** Hypothesis: the run did not
    reach the new code. It did not: an old port process from an earlier dev loop still held the port's address, the
    fresh one failed to bind ("address already in use"), and the proxy forwarded to the old one. My local rig moved to
    free addresses and kills what it starts by saved PID. Not a rule: my dev loop.
25. **Full local proof: 1024 of 1024, 0 findings, noise floor 0 of 901** (243 requests, 658 probes, 156 isolated
    write trials a pass, 33 logical tables and a named check, the schema included). `rwa report validate`: valid.

26. **Headers the proof did not look at.** A review of the first full local proof: the original's answers carry
    `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Vary`,
    `Content-Language` (and `Expires`, `Cache-Control` on sign-in and sign-out); the port sent none, and the config
    compared only four headers. My replay with every header compared: 243 of 243 differed. The port now adds them as
    the middleware stack does (`Vary: Cookie` first when the CSRF cookie was set; no `X-Frame-Options` on
    `CommonMiddleware`'s redirect, which returns before that middleware), and the config compares them all (PREREG
    amendment). Replay: 0 of 243. Rules `drf.10`, `sess.09`.

27. **Hosted preview 50161914860: 1024 of 1024, noise floor 0 of 901**, the same as the local run, with every
    middleware header compared. `proof-meta.json` names the pack, `app: babybuddy` and the Baby Buddy original.

28. **Ledger run from `main` (50188302219): pass, 1024 of 1024, attested**, entry
    `django-to-fastapi/2026-12-18-50188302219-babybuddy` with `app: babybuddy`; `rwa pack check` says verified, with
    both applications passing.
29. **Planted defects (hosted run 50161922038): 16 of 17 caught, 16 of 17 as predicted.** `page-size-50`, predicted
    missed, was caught by the `previous` link of `?offset=50`; `tag-last-used-kept` was missed as predicted (frozen
    clock). Not a rule: the advice is in DEFECTS.md (a page-size change shows in pagination links even when no list is
    long).

## Turned into rules

- `lists.01`: from entry 3
- `orm.01`, `orm.02`: from entry 5
- `orm.03`: from entry 6
- `orm.04`: from entry 7
- `drf.01`, `drf.02`: from entry 8
- `drf.03`: from entry 9
- `drf.04`: from entry 10
- `drf.05`: from entry 11
- `lists.02`, `lists.03`: from entry 12
- `lists.04`: from entry 13
- `tags.01`: from entry 15
- `drf.06`: from entry 16
- `orm.05`: from entry 17
- `drf.07`: from entry 18
- `fields.06`, `fields.07`, `sess.07`, `sess.08`, `orm.08`: from entry 23
- `drf.10`, `sess.09`: from entry 26

## Not turned into rules

- Entries 1 and 2 (tooling and setup), entries 4 and 14 (corpus and my own slips), entries 19 to 22 (setup, corpus
  and rig), entries 24 to 29 (my dev loop and results).
