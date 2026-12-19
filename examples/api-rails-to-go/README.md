# Example: Ruby China (Rails 8) JSON API to Go (net/http, pgx)

A Go port (standard library `net/http`, the `pgx/v5` native interface with hand-written SQL, `golang.org/x/crypto/bcrypt`)
of the JSON API of [ruby-china/ruby-china](https://github.com/ruby-china/ruby-china) (MIT, commit `0bad08a`, Rails 8.0.3,
Ruby 3.4, Doorkeeper, Devise, CanCan, jbuilder), proven by `rwa prove api` on a GitHub-hosted ubuntu runner against Ruby
China itself. The port covers `/api/v3/*` and `POST /oauth/token`; the web pages, uploads and WebSocket are not ported.

The result, the hosted runs and the planted defects are filled in from the runs; see
[packs/rails-to-go/proof](../../packs/rails-to-go/proof).

## Reproduce

In CI: Actions tab, workflow "API proof (hosted)", `pair` = `rails-to-go`; planted defects: "API seeded defects
(hosted)", `pair` = `api-rails-to-go`. Locally, with Docker (bash 4: run it on Linux):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-rails-to-go out
```

Containers are named `rwa-rg-*`; the host ports are 18321 (original), 18322 (port), 15321 (PostgreSQL), 16321 and
16322 (Redis).

The Go port is MIT licensed like the original (`port/LICENSE-original`); `port/src/public/*.html` are the original's pages.
