# Port log: django-to-go

Written while porting. Each entry: what happened, the evidence, what was done. Every build and run below is a hosted
GitHub run named by its id; nothing was built or run on a maintainer's machine (the Mac and the Linux box were at
their disk floors). Locally only `gofmt` ran.

## What I read

- The original at its pin with the fixture patch: `config/urls.py` (NinjaAPI and its four exception handlers),
  `config/settings.py` (`MIDDLEWARE`), `helpers/` (`jwt_utils.py`, `exceptions.py`, `effects.py`, `empty.py`),
  `apps/*/api.py`, `apps/*/schemas.py`, `apps/*/models.py`.
- The three proven ports of the same original: `examples/api-django-to-axum/port/src` (the map for the order of checks
  and the pydantic decisions) and its pack (`routing.*`, `ninja.*`, `data.*`, `auth.*`, `effects.*`, `headers.md`,
  PORT-LOG, DEFECTS); `packs/django-to-fastapi/mappings/headers.md` and `validation.md`;
  `packs/django-to-express/mappings/headers.md` and `validation-pydantic.md`, with
  `examples/api-django-express/port/src/validation.ts` (`strOrEmpty`).
- The Go side: `packs/spring-to-go/mappings/routing.md`, `headers.md` and `requests.md`, the module files and
  Dockerfiles of `examples/api-spring-to-go` and `examples/api-express-to-go`, `packs/express-to-go/mappings/README.md`,
  and the Go stack playbooks `stacks/go/ARRIVING.md` and `LEAVING.md`.
- Go 1.26 sources: `net/http/server.go` (`ServeMux.findHandler`: the 307 to a cleaned path, the plain-text 405 with
  `Allow`, `NotFoundHandler`; `chunkWriter.writeHeader`), `net/http/transfer.go` (`suppressedHeaders`: a 204 keeps
  its `Content-Type`), `crypto/pbkdf2` (`Key`).
- `docs/api-proofs.md`, the header comparison of #502 (`src/modes/api/compare/headers.ts`: `allow` and `vary` are
  compared as sets) and the timestamp shape of `src/modes/api/normalisers/builtin.ts` (digits masked, precision kept).

## Log

1. **The router, read before the port.** Go 1.26 `ServeMux.findHandler` answers a method mismatch with
   `Error(w, "Method Not Allowed", 405)` and `Allow` (plain text), an unknown path with `NotFoundHandler`
   (`404 page not found`), and a path that is not clean (`//`, `.` segments) with a 307 to the cleaned path; it
   matches the escaped path, so `%2F` stays inside a segment. Django resolves the decoded path to one pattern first
   (so `PUT /api/articles/feed` is the feed pattern's 405, not the `{slug}` route), never cleans it, and answers HTML
   pages. The port registers method-less patterns, dispatches the method in the pattern's handler, and puts a resolver
   in front of the mux that answers Django's 404 for an unclean or unmatched path and clears `URL.RawPath`. One trap
   found while writing it: `mux.Handler(r)` tells whether a pattern matches but does not fill `r.PathValue`; the
   resolver asks it, then calls `mux.ServeHTTP`. Rules `routing.01` to `routing.03`.
2. **Django's middleware as one net/http middleware.** The security headers and `Vary: origin` must reach the 404 page
   the resolver answers outside the mux, so the wrapper sits outside the resolver, and it sets the headers in
   `WriteHeader` (set-if-absent, as `setdefault` does) so a view's own `Vary: Cookie` comes first. Rules
   `headers.01` to `headers.03`.
3. **The first hosted build compiled and passed `go vet`** (run 50404204112, port commit 6beddf44): the module set is
   the express-to-go one (pgx 5.13) plus golang-jwt 5.4.0 from spring-to-go, so `go.sum` could be assembled from the
   two proven ports without a local `go mod tidy`. Rule `build.01`, `build.02`.
4. **First judged run, the fast loop: 219 of 219** (run 50404204112, `--no-probes --noise-runs 0`, before the rebase
   on `main`). Checked by hand that it compared something: 166 requests per side with the same status on both
   (59 x 200, 37 x 201, 20 x 422, 15 x 204, 14 x 404, 13 x 401, 5 x 403, 3 x 409), the security headers and
   `vary: origin` on the Go side's answers, 16 side effects captured on each side, and the six tables and the two
   named checks compared. Rules `ninja.01` to `ninja.07`, `auth.01` to `auth.04`, `data.01` to `data.10`,
   `effects.01` to `effects.04`, `routing.04` to `routing.06`, `build.03`.
5. **The full run after the rebase on `main`: 470 of 470, noise floor 0 of 417** (run 50408695627, judge = port =
   213341e0, `fail_on: any`): 166 requests and 251 generated probes per side, 6 tables and the named checks, 46
   access-matrix rows, 31 side effects captured on each side, no waiver. The probes reached what the fast loop could
   not: 29 answers are Django's 500 page on both sides (bad tokens on required routes, negative `limit` and
   `offset`), 9 are the 405 page with `Allow`, 9 the 400 for a body that is not JSON, and the `text/plain` and form
   bodies were read as JSON on both sides. No finding had to be fixed: the order of checks came from the Axum port and
   the original's schemas, the Go-specific traps from the Go sources read in entries 1 and 3.

6. **Before the planted defects: one body reader** (port commit 213341e0, before run 50408695627). The views called
   `bodyRoot(readBody(r), ...)`; the body is now read inside `bodyRoot(r, ...)`, so the content-type gate of the
   planted defect `json-content-type-gate` is a patch in one place, as a port that gates would have it. No answer
   changes: the run after it gave 470 of 470.
7. **Reading the sibling packs after the run: the union error had one key too many.** For a number in a field of
   `PUT /api/user` (`Email | None | _Empty`), the Axum port answers three keys (`str`, `none`, `_Empty`);
   `packs/django-to-fastapi` `validation.06` (whose port runs the original's own schema with pydantic) and
   `packs/django-to-express` (`strOrEmpty`) answer two, `str` and `_Empty`: pydantic folds `None` into a nullable
   schema around the union. The Go port now answers the two. The corpus never sends such a body, so no run shows
   either; the row stays under "Not covered" in `ninja.md`. Also seen there: `packs/spring-to-go` `routing.06` says
   the mux answers 301 for `//`; Go 1.26's `findHandler` answers 307 (`StatusTemporaryRedirect`), which is what
   `routing.02` here says. Rule `ninja.03`.

8. **Every cited source opened before the merge.** At their tags: Django 5.2.1 (`views/defaults.py`,
   `middleware/security.py`, `middleware/clickjacking.py`, `conf/global_settings.py`, `contrib/sessions/middleware.py`,
   `core/serializers/json.py`, `contrib/auth/hashers.py`), django-ninja v1.4.1 (`ninja/operation.py`),
   django-cors-headers 4.3.1 (`corsheaders/middleware.py`), PyJWT 2.10.1 (`jwt/utils.py`), Go 1.26 `net/smtp`. Two
   findings. ninja's `_not_allowed` builds `Allow` from a Python `set`, so the original's order is not fixed; the judge
   compares `allow` as a set, and `routing.01` says so instead of "the order the original declares". Go's
   `smtp.SendMail` sends STARTTLS whenever the server offers it, which Django's backend without `EMAIL_USE_TLS` never
   does; the proof's sink offers none, so no run showed it. The port now drives `net/smtp`'s `Client` itself (port
   commit 23e88162); run 50421048354 on that commit: 470 of 470, noise floor 0 of 417, 31 side effects on each side,
   the report committed in `results/`. jwt-ninja's source was not opened: the
   session row is the Axum port's, matched by the named check `sessions`. Rules `routing.01`, `effects.02`.

## Turned into rules

- `routing.01` to `routing.03`: from entry 1 (`routing.02` also from entry 7)
- `headers.01` to `headers.03`: from entry 2
- `build.01`, `build.02`: from entry 3
- `ninja.01` to `ninja.07`, `auth.01` to `auth.04`, `data.01` to `data.10`, `effects.01` to `effects.04`,
  `routing.04` to `routing.06`, `build.03`: from entries 4 and 5 (each held on the first judged runs; the requests and
  planted defects that show each one are named in its row)

- `ninja.03`: also from entry 7
- `routing.01`, `effects.02`: also from entry 8

## Not turned into rules

- Entry 5 is a result, not a rule; entry 6 is a change of the port's shape for the planted defects.
