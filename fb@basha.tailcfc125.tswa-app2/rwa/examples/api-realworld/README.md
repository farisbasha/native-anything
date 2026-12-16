# Example: RealWorld (Conduit) backends, API mode

Three open-source implementations of the same public API spec ([RealWorld](https://github.com/gothinkster/realworld)),
all claiming to be the same backend. Two runs of `rwa parity api`, 15-16 Dec 2026, on a Linux box with Docker:

| old | new | items passing | high / medium / low findings | noise floor |
|---|---|---|---|---|
| Go Gin + GORM + SQLite | Node Express 5 + Sequelize + Postgres | 42 of 385 | 127 / 217 / 3 | 0 of 369 requests differ between two runs of the original |
| Go Gin + GORM + SQLite | Python Flask + SQLAlchemy + SQLite | 18 of 385 | 104 / 371 / 4 | 0 of 369 |

The corpus is the spec repo's own conformance collection (157 Bruno requests) plus 212 generated edge probes
(369 requests per run), the database mapped to six logical tables, and an anonymous and a second-user role for
the access matrix. These are rewrites that nobody asked to be equivalent, so a red result is the point: it shows
what the report says and how an agent would use it. Nothing here is a claim about the quality of these projects
(the Flask one is archived and runs on a patched 2026 dependency set; see `rig/Dockerfile.flask`).

Open the boards: [gin-vs-express](results/gin-vs-express/report.html), [gin-vs-flask](results/gin-vs-flask/report.html).
Agent files: `results/*/findings.json`; schema-v0 reports: `results/*/parity-report.v0.json`.

## What it found that response diffing alone would not

- **Retention** (gin vs express and vs flask): Gin soft-deletes. After the same requests Gin still holds 12 article
  rows, 2 comments, 2 follows and 1 favorite that the others removed, while every DELETE answered the same
  `204`. Same API, different data retention.
- **Invalid stored values**: Express stored a duplicate username and an email without `@`; Flask stored a user
  with an empty username. The responses to those requests were only "different status" in a response diff.
- `null` vs `''`: Gin stores an unset `bio` as `''` (16 rows) while it returns `null` over the API.
- Password hashes: Gin and Express use bcrypt cost 10, Flask a different scheme (compared by cost, never by value).

## What the responses and the matrix showed

- **Flask leaks emails** in every public profile and article author (`profile.email`, `article.author.email`,
  `comments[].author.email`) that Gin never returns: 32 high findings, each with a fix hint.
- **Express crashes** on `PUT /api/user` without a password (`data and salt arguments required`) and on
  article creation without tags; the generated probes find these (for example "`PUT /api/user` (user.password
  omitted) returns 500 on express; gin returns 200"). Flask returns 500 on `POST /api/users/login` with a missing
  or null email where Gin returns 422.
- Three different error envelopes for the same failure; Express adds `followersCount` and article `body` in lists.
- Gin matches the spec's own status assertions; the others follow older spec versions. That is why OLD is the
  reference, not the spec.

A first fix hint, as an agent sees it:

> PUT /api/user returns 500 on express (response: {"message":"data and salt arguments required"}); gin returns 200.
> Make express return 200 here.

## Reproduce

You need Docker, Node 20+ and Python 3 (the SQLite helper in `rig/`). The three backends are built from
their own repositories at the pinned commits, which are not vendored here; the spec repo has no clear licence,
so it is only read at run time.

```bash
export RIG_DIR=$PWD/work SPEC_DIR=$PWD/work/spec
mkdir -p $RIG_DIR/src $RIG_DIR/data && cp -R rig $RIG_DIR/rig
git clone https://github.com/gothinkster/golang-gin-realworld-example-app $RIG_DIR/src/gin     # MIT, de2be2a
git clone https://github.com/TonyMckes/conduit-realworld-example-app    $RIG_DIR/src/express   # MIT, 5e127d8 (uses backend/)
git clone https://github.com/gothinkster/flask-realworld-example-app    $RIG_DIR/src/flask     # MIT, 4b95fb2
git clone --depth 1 https://github.com/gothinkster/realworld $SPEC_DIR                          # collection used at run time only
$RIG_DIR/rig/rig.sh up
npx rewrite-anything parity api --config gin-vs-express.api.json    # results/ in the current folder
$RIG_DIR/rig/rig.sh down && $RIG_DIR/rig/rig.sh clean-images
```

Notes: `rig/rig.sh` expects the layout above (`rig/`, `src/`, `data/` side by side). Base images come from
`mirror.gcr.io` because Docker Hub timed out over IPv6 on the test box; change the `FROM` lines if yours does not.
Gin rejects usernames shorter than 4 characters. The DB mapping SQL in the configs is hand-written per backend
(about 25 lines each); this is the part an agent would propose and a human confirm.

## Limits of this example

Two pairs, one API shape, JSON only. No side effects were captured because none of the three backends sends
mail or calls a webhook (the sinks are proven in unit tests over real sockets). The access matrix ran `GET`
endpoints only, so state created by role requests could not disturb the corpus. The generated probes are generic,
not a test plan.
