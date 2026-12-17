# API mode (alpha)

`rwa prove api` answers one question about a backend rewrite: **does NEW behave like OLD**, measured by
replaying the same requests against both and diffing what comes back, **what ended up in the database** and
**what left the process** (emails, webhooks), in a report an agent can loop on.

Diffing responses alone is not new: [Diffy](https://github.com/opendiffy/diffy), Keploy and GoReplay do
versions of it. What this adds is the combination: a DB-state diff through a logical mapping, side-effect
capture, an access matrix ("did the rewrite open a door?"), a noise floor, and fix hints per finding in an
open report format (`rewrite-anything/proof-report@0`, boundary `api`).

Status: alpha. Proven so far on the RealWorld/Conduit backends, see [examples/api-realworld](../examples/api-realworld).
Read [Limits](#limits-honestly) before you trust a green result.

## How a run works

1. Import the corpus (Bruno, Postman v2.1, OpenAPI 3, or requests written in the config; for a Next.js app `rwa routes --requests` writes a starter list, see [assess-frameworks.md](assess-frameworks.md)) and generate edge
   probes from it.
2. Run it on **OLD**, then **NEW**, then **OLD again** (the noise floor), each time starting from the side's
   `reset` command (a fresh database). Variables (ids, slugs, tokens) are captured from each side's own
   responses, so a rewrite that makes different slugs still gets correlated.
3. After every run, snapshot the database through the per-side logical mapping.
4. Compare. Findings that also differ between the two OLD runs are marked **noise** and not counted.
5. Write `proof-report.v0.json`, `findings.json`, `report.html` and the raw `exchanges/*.jsonl`.

OLD is always the reference. A spec (OpenAPI, the collection's own assertions) only breaks ties: a rewrite
that matches the spec but not OLD is reported, and you waive it deliberately.

Exit codes: `0` everything matches, `2` differences at or above `--fail-on` (default `low`), `1` the tool could not run
(bad config, a backend that never came up).

```bash
rwa prove api --config rewrite-anything.api.json            # run
rwa prove api --plan                                        # show what would run, touch nothing
rwa prove api --fail-on high                                # only high findings fail CI
rwa prove api --no-probes --noise-runs 0 --out ./out        # fast loop while fixing
rwa prove api --json                                        # findings.json on stdout
```

Run it on Linux or in CI, in containers. Never point it at production: it sends writes and, with the access
matrix, requests that may delete data. The database queries are read-only (`SELECT`/`WITH` only), but give
the connection a read-only role anyway.

## The corpus

| source | what is read |
|---|---|
| `bruno` | a collection folder: method, URL, headers, JSON/text/form body, `bearer` auth, `res.status` asserts, `vars:post-response` and `bru.setVar(...)` captures, environment variables, `seq` order |
| `postman` | collection v2.1 JSON (folders, request auth inheritance, raw/urlencoded bodies, `pm.environment.set(...)` captures from `pm.response.json()` and headers, status asserts), optional environment file |
| `openapi` | OpenAPI 3 JSON/YAML: one valid-looking request per operation (examples, enums, formats), path and required query parameters, bearer/apiKey security headers, auth first and DELETE last |
| `requests` | requests written in the config |

`{{name}}` is substituted per side. Built-ins: `{{runId}}` and `{{uid}}` (both the configured run id, equal
on both sides), `{{host}}`/`{{baseUrl}}` (the side's base URL). A variable that was never captured on a side
turns the request into a **cascade**: it is reported once, as "fix the earlier request", not as its own
difference.

Chaining: explicit captures from the source collection, plus **auto-capture** of the keys in
`chain.autoCaptureKeys` (default `id, slug, uuid, token, accessToken, access_token`) from every 2xx JSON
response, shallowest match first.

Capture sources (`captures: [{ "var": "...", "from": "..." }]` on a request): `body.a.b[0].c` (a JSON body), `header.<name>`,
`cookie.<name>` (the value of a `Set-Cookie`), `status`, and `match:<regex>`, the first group of a regular expression run on the
raw body text (the whole match when it has no group). `match:` is for values a server-rendered page carries in its HTML, such as a
form's CSRF token: `{ "var": "tok", "from": "match:name=\"token\" value=\"([^\"]+)\"" }`. A captured value is masked in later
comparisons like every other captured value.

### Generated probes

From each distinct endpoint (its first request): `auth-missing`, `auth-garbage`, `auth-wrong-scheme`,
`body-empty-object`, `body-null`, `body-bad-json`, `body-wrong-content-type`, `body-no-content-type`,
`field-missing`, `field-null`, `field-wrong-type`, `field-empty-string`, `field-too-long` (per leaf field of a
JSON body), `unknown-id` (every `{{var}}` in the path replaced), `pagination` (`limit` 0, -1, abc, 1000000),
`method-unsupported` (405: another method on a route without path variables), `media-type-unsupported` (415: the
JSON body sent as `text/plain`), plus one `unknown-route`. Each probe names what it changed, so a finding reads
"`PUT /api/user` (user.password omitted) returns 500 on express; gin returns 200". Probes run after the main
corpus and do not feed captures into later requests. `probes.maxPerRequest` (default 12) caps them per endpoint; the
405 and 415 probes are outside the cap, so a full cap of body and field probes never crowds them out.

## Comparators

- **Status**, **content type** (the media type is its own finding; its parameters, such as `charset`, are compared too:
  `boundary` is dropped because it is random per response, charset names are compared without case;
  `application/json; charset=utf-8` and `application/json` differ).
- **Behaviour headers**, on every response: the headers a browser, a cache or an HTTP client acts on. Navigation and
  auth (`location`, `refresh`, `www-authenticate`), how the body is handled (`content-disposition`, `content-language`),
  what the server accepts (`allow`, `accept`, `accept-patch`, `accept-post`, `accept-ranges`, `retry-after`), CORS
  (`access-control-allow-origin`, `-allow-credentials`, `-allow-methods`, `-allow-headers`, `-expose-headers`,
  `-max-age`, `-allow-private-network`), caching (`cache-control`, `expires`, `pragma`, `vary`) and browser protections
  (`strict-transport-security`, `content-security-policy` and its report-only twin, `x-content-type-options`,
  `x-frame-options`, `referrer-policy`, `permissions-policy`, `cross-origin-opener-policy`,
  `cross-origin-embedder-policy`, `cross-origin-resource-policy`). Canonical forms remove only what carries no
  behaviour: the order and case of list tokens (`vary`, CORS lists, `cache-control` directives), a CSP nonce, and an
  absolute date (`expires`, `retry-after`), which is compared as its distance from the response's own `Date` in whole
  minutes. Not compared: `date`, `server`, `x-powered-by`, `content-length`, `content-encoding`, `etag`,
  `last-modified`, request ids and timings (the full list with reasons: [comparator-api-headers](trust/comparator-api-headers.md)).
  Category `header`; a lost CORS or browser-protection header is medium, the others low. `normalise.headers` **adds**
  names; it cannot remove a behaviour header. A name the config lists is compared as text after the usual masking,
  without the canonical form, exactly as before (with no list, `content-type`, `www-authenticate`, `allow` and
  `location` stay text). A difference a pair must keep
  is waived with a reason, never dropped from the list.
- **Cookies** (on by default; `normalise.cookies: false` switches it off): the `Set-Cookie` headers of each response,
  compared by cookie name, attribute set and lifetime: `HttpOnly`, `Secure`, `Partitioned`, `SameSite=<v>`, `Path=<v>`,
  `Domain=<v>`, `Max-Age=<seconds>` (0 or less is a deletion), and `Expires` as its distance from the response's `Date`
  in whole minutes (the epoch or a past date is a deletion; without a `Date` header only its presence). Values are
  masked, the order of attributes does not matter, repeated cookies of one response are compared in the order sent.
  Category `cookie`: a missing cookie or a dropped `HttpOnly`/`Secure`/`SameSite` is high, any other attribute
  difference medium.
- **Body** (JSON): normalised, then diffed structurally. Categories: `field-added` (a leaked `email` is
  high), `field-removed`, `field-type`, `value`, `error-shape` (different envelope) vs `error-text` (different
  wording, low). When the status already differs, the status finding carries the bodies.
- **Normalisation**: ids, timestamps (the value is masked, the shape is kept: `<ts:9999-99-99T99:99:99.999Z>` is a
  different token from `<ts:9999-99-99T99:99:99Z>`, and epoch seconds, milliseconds and fractions are told apart),
  JWTs/opaque tokens, UUIDs, and every value captured from that side's
  responses (replaced by `<name>`), plus your `mask`, `ignore` and `sortArrays` paths (`articles[].slug`,
  `*`, `**`), float tolerance, `nullEqualsMissing`, `allowExtraFields`.
- **Database**: per side, SQL maps the physical schema to one logical table keyed by natural keys. Reported:
  rows stored by one side only (high), changed columns, `null` vs `''`, soft-delete retention, duplicate keys
  and invalid stored values (same predicate on both sides: `notEmpty`, `pattern`), and named count checks.
- **Side effects**: an SMTP sink and an HTTP sink capture outbound mail and calls per request. Reported:
  missing or extra effects (high), changed subject or recipient, changed payload or body.
- **Access matrix**: before each endpoint's first request, the same request is sent anonymously and as each
  configured role. Allowed (2xx/3xx), denied (401/403), rejected (other 4xx), error (5xx) are compared:
  `door-opened` (NEW allows what OLD denied) is high. Write methods are safe with `matrix.isolatedWrites`
  (below): each endpoint and role gets its own reset, and the corpus is replayed up to that request first.
- **Noise floor**: OLD is run `noiseRuns` more times (default 1). Anything that differs there is not
  attributable to the rewrite and is listed under "Not counted".
- **Waivers**: a finding is excused only by a listed waiver (area, step glob, category, text). Waivers are
  in the report, and waivers that match nothing are reported as stale.

## Adding an importer, database adapter or sink

Importers, database adapters and sinks are extension points: a `command` corpus source, a `"kind": "adapter"` database
connection and `sinks.commands` run a program you name in the config, in any language, over a small JSON-lines protocol.
Built-ins sit in registries. See [contributing/adapters.md](contributing/adapters.md).

## Config reference (`rewrite-anything.api.json`, or an `api` section in `rewrite-anything.config.json`)

String values can use `${ENV}` and `${ENV:-default}`. Relative paths resolve against the config file.

```jsonc
{
  "title": "Conduit: gin to express",
  "outDir": ".rewrite-anything/api",
  "headers": { "Accept": "application/json" },     // added to every request that does not set it (any case); "" sends an empty value
  "old": {
    "name": "gin",
    "baseUrl": "http://127.0.0.1:18081",
    "start": "docker compose up -d gin",          // optional, run once before the runs
    "stop": "docker compose stop",                  // optional, run once after
    "reset": "./rig.sh reset gin",                  // required in practice: fresh DB, service running
    "ready": { "path": "/api/tags", "timeoutMs": 60000 },
    "env": { "KEY": "value" }                       // extra env for the three commands
  },
  "new": { "name": "express", "baseUrl": "http://127.0.0.1:18083", "reset": "./rig.sh reset express" },
  "corpus": [
    { "kind": "bruno", "path": "spec/specs/api/bruno" },
    { "kind": "openapi", "path": "openapi.yml" },
    { "kind": "postman", "path": "collection.json", "environment": "env.json" },
    { "kind": "command", "command": "node ./importers/har.mjs", "source": "traffic.har" },
    { "kind": "requests", "requests": [
      { "id": "health", "method": "GET", "path": "/health", "expectStatus": 200 },
      { "method": "POST", "path": "/api/users", "json": { "user": { "email": "{{uid}}@x.com" } },
        "captures": [{ "var": "tok", "from": "body.user.token" }] }
    ] }
  ],
  "probes": { "enabled": true, "kinds": ["auth-missing", "field-missing"], "maxPerRequest": 12 },
  "chain": { "autoCaptureKeys": ["id", "slug", "token"], "vars": { "tenant": "acme" },
             "varsFile": "rig-vars.json" },          // JSON file of variables written by the rig, read once after `start` (below `vars`)
  "determinism": {
    "runId": "r1",                                  // {{runId}} / {{uid}}, same on both sides and in noise runs
    "clockHeader": "X-Fake-Time", "clock": "2026-01-01T00:00:00Z",   // only if the app honours a header
    "env": { "TZ": "UTC", "SEED": "1" }             // extra env for start/reset (seed, frozen time, ...)
  },
  "normalise": {
    "headers": ["x-action-redirect"],               // ADDED to the behaviour headers compared on every response (see Comparators)
    "cookies": true,                                // default; false: do not compare Set-Cookie names, attributes and lifetimes
    "body": {
      "ids": true, "timestamps": true, "tokens": true, "uuids": true, "captured": true,
      "flight": false,                                // read text/x-component (React Flight) bodies as the JSON they carry, see below
      "mask": ["user.token"], "ignore": ["meta.*"],
      "sortArrays": [{ "path": "articles", "by": ["slug"] }],
      "floatTolerance": 1e-9, "nullEqualsMissing": false, "allowExtraFields": false
    }
  },
  "db": {
    "logical": {
      "users": {
        "key": ["username"], "ignore": ["id"], "softDelete": "deleted",
        "columns": { "email": { "pattern": "@" }, "username": { "notEmpty": true }, "password": { "as": "bcrypt-cost" } }
      }
    },
    "old": {
      "connection": { "kind": "sqlite", "path": "data/gin.db" },
      "tables": { "users": "select username, email, password, deleted_at is not null as deleted from user_models" },
      "checks": { "orphan_tags": "select count(*) from tag_models where ..." }
    },
    "new": {
      "connection": { "kind": "postgres", "args": "-h 127.0.0.1 -U app appdb", "exec": "docker exec -i pg" },
      "tables": { "users": "select username, email, password, false as deleted from \"Users\"" },
      "checks": { "orphan_tags": "select count(*) from \"Tags\" t where ..." }
    },
    "checks": { "orphan_tags": { "description": "tags on no live article" } }
  },
  "sinks": { "smtp": {}, "http": {}, "commands": [{ "id": "outbox", "command": "node ./sinks/outbox.mjs" }], "settleMs": 50 },
  "roles": [
    { "name": "bob",
      "setup": [{ "method": "POST", "path": "/api/users", "json": { "user": { "username": "bob{{uid}}", "email": "bob{{uid}}@x.com", "password": "pw" } },
                  "captures": [{ "var": "tok_bob", "from": "body.user.token" }] }],
      "headers": { "Authorization": "Token {{tok_bob}}" } }
  ],
  "matrix": { "enabled": true, "authHeaders": ["authorization", "cookie", "x-api-key"], "methods": ["GET", "POST", "PUT", "PATCH", "DELETE"],
             "isolatedWrites": true },               // POST/PUT/PATCH/DELETE: one reset per endpoint and role, see below
  "waivers": [
    { "id": "login-422", "area": "response", "step": "auth/*", "category": "status", "match": "login", "reason": "ADR 7: login failures return 422" }
  ],
  "noiseRuns": 1,
  "timeoutMs": 30000
}
```

Environment of the `start`/`stop`/`reset` commands: `RWA_SIDE` (`old`/`new`), `RWA_NAME`, `RWA_BASE_URL`,
`RWA_RUN_ID`, `RWA_CLOCK`, and with sinks `RWA_SMTP_HOST`, `RWA_SMTP_PORT`, `RWA_HTTP_SINK_URL`. Point the
application's SMTP host and webhook URL at those (an env var in your compose file is enough).

Database connections: `sqlite` (the `sqlite3` CLI, opened read-only), `postgres` (`psql`), `mysql` (`mysql
--batch`), or `command` (any shell command that reads SQL on stdin and prints a JSON array of row objects).
`exec` is a prefix such as `docker exec -i <container>` so the CLI runs where the database is. Column
treatments: `ignore`, `bcrypt-cost` (compare the cost, not the hash), `timestamp`, `presence`, `lower`, `trim`.
Cells are compared as text, so make booleans and dates comparable in the SQL (`case when ... then 1 else 0 end`).

## Server actions, per-side requests and uploads

A port often moves a mutation to a different route: a Next.js server action is `POST <page path>` with a `Next-Action`
header, a multipart or text body and a `text/x-component` answer; the port has `POST /api/files` taking multipart and
answering JSON. The judge sends the two as **one logical request** (one corpus entry, one id, one finding stream). These
features are generic, nothing in them is specific to Next.js.

**Per-side override** (`sides`, on a `requests` entry): `method`, `path`, `headers`, `json`, `body`, `contentType`, `form`.
A field given for a side replaces the shared field for that side only, after `{{variable}}` substitution. `headers` replace
the shared headers as a whole (the config-level `headers` still apply), `json`/`body`/`form` replace the body as a whole.
`path` may be an absolute URL (`http://127.0.0.1:4000/api/files`), sent as written. The exchange, the report and a finding's
`repro` show what each side really got (`repro` is NEW's request, `repro.old` is OLD's).

```jsonc
{ "id": "files/upload", "method": "POST", "path": "/files",
  "sides": {
    "old": { "headers": { "Next-Action": "{{act_upload}}" },
             "form": { "fields": { "1_title": "Report {{uid}}" },
                       "files": [{ "field": "1_file", "filename": "a.txt", "contentType": "text/plain", "text": "hello {{uid}}" }] } },
    "new": { "path": "/api/files",
             "form": { "fields": { "title": "Report {{uid}}" },
                       "files": [{ "field": "file", "filename": "a.txt", "contentType": "text/plain", "text": "hello {{uid}}" }] } } } }
```

**Multipart** (`form`, on a request or on a side): `{ fields: {name: value}, files: [{field, filename, contentType?, text | base64}] }`.
The body is built as raw bytes: boundary derived from the request id (so every run sends identical bytes), CRLF exact, fields
first and files after, in the order written; `base64` carries binary content. `{{variables}}` work in field values and text
files (not in names or base64). `trailingFields` (same shape as `fields`) are sent after the files: a Next.js server action reads its
FormData arguments when its root part `0` arrives, so `0` must come after the parts it points at. A form sets its own `Content-Type`; giving one yourself, or `form` together with `json`/`body`,
is a config error. Reports show binary parts as `<N bytes binary>`.

**Probes:** requests with `sides` or `form` are excluded from probe generation (a field-by-field mutation of two different
bodies cannot be kept correct); plain requests are probed as before. The access matrix does use them: role headers are applied
to the shared and to each side's headers.

**Flight decoder** (`normalise.body.flight: true`, off by default): a `text/x-component` body is read as rows
(`<hex-id>:<json>`); row 0 of an action answer (`{"a":"$@1",...}`) points at the result row, which becomes the JSON that is
compared, after the usual normalisers (ids, timestamps, ...). Tags: `$undefined` omitted (a result that is `undefined`, such as a
redirect-only action, reads as `null`), `$D<iso>` the ISO string, `$n<digits>` a number when it is a safe integer and the digit
string otherwise, `$$` a literal `$`, `$@<id>` / `$<id>` the referenced row, `$L...` and hint/import rows (`HL[`, `I[`) ignored,
anything else kept as written. A decoded body counts as `application/json` in the content-type check, so Flight on one side and
JSON on the other is comparable. A body that is not Flight is left alone. Not decoded: `Map`/`Set`/`FormData` tags and streamed
(still open) rows; captures (`body.x`) still read real JSON bodies only. Headers of a server action (`x-action-redirect`,
`x-action-revalidated`, `x-nextjs-*`) are compared only if you add them to `normalise.headers`.

**`chain.varsFile`:** a JSON file (path relative to the config) of variables, read once when the runs start (after the `start`
commands, so the rig may write it while starting the sides). It is merged below `chain.vars`. A missing or malformed file stops
the run with a message naming the file. Rig contract: when the build produces ids that change per build (server-action ids,
asset hashes), `rig.sh up` writes `$RIG_DIR/vars.json` as `{ "act_upload": "7f3a..." }` and the config says
`"chain": { "varsFile": "vars.json" }` (use `{{act_upload}}` in the request).

### Adding a body decoder

`normalise.body.<id>` switches are registered normalisers (`normalisers/registry.ts`). Besides `string`/`number`/`text`, a
normaliser may have `decode(text, mediaType, ctx)` returning `{ value }` to turn a non-JSON wire format into JSON; `flight` is
the worked example (`normalisers/flight.ts`, test `test/api/flight.test.ts`). Copy the scaffold from
`rwa new normaliser <id> --builtin`, add a `decode`, register it in `builtin.ts`, and keep a test where a changed field in the
decoded body still produces a finding.

## Output

- `proof-report.v0.json`: [schema v0](../src/core/schema/proof-report.v0.json), boundary `api`. One result
  per corpus request, logical table (`db:<table>`, `db:checks`) and endpoint (`permission:<METHOD path>`);
  `reasons` are the fix hints; `metrics.findings` lists the findings. Validate with `rwa report validate`.
- `findings.json`: `rewrite-anything/api-findings@0`. Everything above plus `nextActions` (top fixes in order),
  evidence, a redacted repro request per finding, the access matrix, DB table counts and checks, side-effect
  totals. Stable finding ids: the same defect keeps its id until fixed, so an agent can tell progress from churn.
- `report.html`: the board for people.
- `exchanges/<run>.jsonl`: every request and response of each run, credentials and password/token fields redacted.

The agent loop: run, read `findings.json`, fix NEW (never OLD), restart NEW, run again, repeat until
`verdict: pass`; add waivers for differences that are intended and record why.

## Limits, honestly

- It only proves what the corpus reaches. A thin collection gives a thin proof; the generated probes widen it
  but they are generic.
- OLD must be runnable, with a reset that really gives a fresh database. That environment is often the
  hardest part.
- Writes by probes change state. Writes by the access matrix do too, unless `matrix.isolatedWrites` is on: then
  every write endpoint is tried per role in its own trial (reset, role setup, the corpus replayed up to that
  request, then the role's request), so a non-owner that is wrongly allowed to delete an item deletes it only in
  its own trial. The cost is one reset per write endpoint and role on each of the OLD, NEW and noise runs.
  Without it, restrict `matrix.methods` (for example to `GET`) when your corpus depends on resources that role
  requests could create or remove.
- The DB mapping is hand-written SQL per side (an agent can propose it; you confirm it against the report).
  Unmapped tables are not compared.
- Normalisation is policy. A value masked by the captured-value rule or `mask` cannot differ. The noise floor
  shows whether it was enough for your app, not that it is correct.
- Not covered: live traffic, performance, streaming and websockets, uploads, background jobs, OAuth flows,
  password-hash portability, gRPC, queues. Boundary and exclusions are written into every report.
- Auto-capture and the keys `id`, `slug`, `token` fit common JSON APIs; unusual APIs need explicit captures.
- `openapi` input generates one request per operation and best-effort bodies; it is a starting corpus, not a
  test plan.
