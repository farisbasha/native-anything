# Example: RealWorld (Conduit), Spring Boot 2.6 to NestJS 11

A NestJS port of a Spring Boot backend, proven by `rwa parity api` **in this repository's CI on a GitHub-hosted
ubuntu runner**, with nothing run on a maintainer's machine.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Spring Boot 2.6.3 + MyBatis + SQLite (Java 11) | NestJS 11 + `node:sqlite`, same schema and SQL | 516 of 516 (verdict `pass`) | 0 / 0 / 0 (waivers below) | 0 of 495 requests differ between two runs of the original |

The report is [results/parity-report.v0.json](results/parity-report.v0.json), the board
[results/report.html](results/report.html), the agent file `results/findings.json`. The CI run that produced them is
named in [packs/spring-to-nestjs/pack.yaml](../../packs/spring-to-nestjs/pack.yaml) (`proof.ci_run`).

The original is [gothinkster/spring-boot-realworld-example-app](https://github.com/gothinkster/spring-boot-realworld-example-app)
(MIT) at the commit in `pins.env`. **GraphQL is outside the proof boundary:** the original also serves `/graphql` and
`/graphiql` (Netflix DGS); the port does not implement them and no request in the corpus touches them. Only the REST
API (`/users`, `/user`, `/articles`, `/profiles`, `/tags`) is compared.

## What is compared

- 157 requests of the RealWorld conformance collection (Bruno; a copy is rewritten at fetch time because the original
  serves at `/`, not `/api`), 67 `flow/` requests written for this proof (register, login, update, article create,
  read, update and delete with tags, favourite, follow, feed, comments, validation and permission errors, content type
  and method quirks), and 271 generated edge probes: 495 requests per run. With 6 database tables and 15 access-matrix
  endpoint rows that makes the 516 items of the report.
- Status, content type, `www-authenticate`/`allow`/`location` headers and the normalised JSON body of every response.
- Six logical tables (users, articles, comments, follows, favorites, tags) read from the SQLite file of each side
  through `rig/sqlq.py`, with one SQL per table that is identical on both sides because the port runs the original's
  schema.
- An access matrix (anonymous, a second user, as written).

## What it took

The first hosted run scored 447 of 473 (5 high, 5 medium): the original answers 500, not 415, to JSON sent as a form
(Spring Security's firewall refuses the newline in the first field name). The port reads the body itself, so most of
the work was reading Jackson, Bean Validation and Spring Security rules, then confirming them against the original's
real answers in `exchanges/old.jsonl`. After that the runs were 472 of 472 (a corpus of 455 requests), then 474 of 516
with 42 findings after more quirk requests were added (a `%` in a slug, a case-insensitive path, `OPTIONS`), then 515 of
516 (one `Allow` header listed in another order), then 516 of 516. The quirks the port keeps on purpose are listed in
[packs/spring-to-nestjs/mappings/behaviour-to-keep.md](../../packs/spring-to-nestjs/mappings/behaviour-to-keep.md).

### Waiver and normalisation

One waiver, `corpus-cascade-both-sides`: the original answers 500 to an article sent without `tagList` (a
`NullPointerException` in `new HashSet<>(tagList)`), which most of the conformance collection does, so the slugs and
comment ids of 18 later requests are never captured on either side. Those requests go to both sides with the placeholder
and both answer alike; the `flow/` requests cover the same endpoints with a body the original accepts. The waiver is in
the report and excuses a missing variable on both sides only.

One normalisation: `articles[].tagList` is sorted on both sides. The list and feed queries join `tags` and SQLite
returns the tags of one article in a different order from run to run in the original (its noise floor showed this in
the first run). A single article's tag order is the Java `HashSet` order, which the port reproduces (`javaHashSetOrder`).
One request (`GET /articles/feed?limit=1&offset=1`, which picks a random joined row) was dropped from the corpus instead
of waived.

## Reproduce

In CI: Actions tab, workflow "API proof (hosted)", `pair` = `spring-to-nestjs` (or `all`). Locally, with Docker (never
on a machine you care about: the original runs as a container and the corpus writes and deletes):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-spring-to-nestjs out
```

The original is cloned at run time from its pinned commit and built inside its image with Gradle (`./gradlew bootJar`);
the spec repo is only read at run time (no clear licence). Both sides write a SQLite file into `work/data/<side>/`,
mounted into the container and owned by the runner user so the host can read it. Contract of a proof folder:
[docs/api-proofs.md](../../docs/api-proofs.md).

## Limits

REST and JSON only; no GraphQL. One database engine on both sides, and the port keeps the original's schema and SQL
(`node:sqlite` is still marked experimental in Node 22). No side effects were captured (the original sends no mail and
calls no webhook). The access matrix ran `GET` endpoints only. A slug containing `%` cannot be fetched from the
original and the port does not reproduce that. Passwords set through `PUT /user` are stored as sent in the original; the
port copies this on purpose. The probes are generic, not a test plan. Nothing here says NestJS is better or worse than
Spring Boot.

The NestJS port is MIT licensed like the original (`port/LICENSE-original`, copyright Aisensiy); the schema and SQL
are the original's, the code is new.
