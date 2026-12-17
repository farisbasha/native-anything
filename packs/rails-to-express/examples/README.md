# Example

The sample port lives in [examples/api-rails-to-express](../../../examples/api-rails-to-express): the JSON API of Ruby China
(MIT, commit `0bad08a`) on one side, the Express port on the other, a rig that runs both in Docker, the proof config,
the reports and the defects planted to test the checker.

Reproduce, from the repository root with Docker:

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-rails-to-express out
```

Licence: see [LICENSE.md](LICENSE.md).

## Candidates considered

The sample had to be untouched, permissively licensed (MIT, BSD or Apache-2.0, with the licence file in the repository at the
pinned commit), Rails 7 or 8 with a JSON API on PostgreSQL or SQLite, and run in Docker without paid services.

| Application | Licence | Result |
|---|---|---|
| ruby-china/ruby-china, commit `0bad08a` | MIT | Used. Rails 8.0.3, PostgreSQL, Redis, Doorkeeper, Devise, JSON API v3 |
| rubygems/rubygems.org, commit `45fb63c` | MIT | Rails 8.1, needs Elasticsearch and S3 services for most endpoints |
| spree/spree, solidusio/solidus | BSD-3-Clause | Large commerce engines, far beyond one lane, a gem rather than an application |
| rootstrap/rails_api_base | MIT | A boilerplate with a handful of endpoints, not an application people use |
| hummingbird-me/kitsu-server | Apache-2.0 | Needs Elasticsearch and a large service set |
| huginn/huginn | MIT | No REST API of its own to port |
| postalserver/postal | MIT | MariaDB, mail server, not a REST API application |
| chatwoot/chatwoot | MIT plus an enterprise directory (reported as NOASSERTION) | Hundreds of endpoints, mixed licence |
| lobsters/lobsters, fatfreecrm/fat_free_crm, gitlabhq/gitlabhq | not a single permissive licence (NOASSERTION) | Rejected by the licence rule |
| forem/forem | AGPL-3.0 | Rejected by the licence rule |
