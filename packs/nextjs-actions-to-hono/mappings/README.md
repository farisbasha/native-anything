# Mappings and their evidence

Every mapping points at evidence: a request of the sample corpus and a line of the proof report.

| Mapping | What it covers | Evidence |
|---|---|---|
| [actions-to-routes.md](actions-to-routes.md) | Action ids, the call format, Flight answers, failure answers, redirects | Sample [routes](../../../examples/api-nextjs-actions-to-hono/port/src/routes/api.ts), [config](../../../examples/api-nextjs-actions-to-hono/nextjs-actions-vs-hono.api.json), [proof report](../proof/proof-report.v0.json) |
| [cookies-and-sessions.md](cookies-and-sessions.md) | better-auth login, cookie attributes, proxy redirect, sign out | Sample [auth.ts](../../../examples/api-nextjs-actions-to-hono/port/src/lib/auth.ts), [proof report](../proof/proof-report.v0.json), [better-auth docs](https://www.better-auth.com/docs/concepts/cookies) |
| [uploads-multipart.md](uploads-multipart.md) | Multipart in React's encoding, stored bytes, owner checks, the upload folder query | Sample [actions/files.ts](../../../examples/api-nextjs-actions-to-hono/port/src/actions/files.ts), [proof report](../proof/proof-report.v0.json), [React Flight source](https://github.com/facebook/react/tree/main/packages/react-server) |
| [old-behaviour-kept.md](old-behaviour-kept.md) | Quirks of the original the port keeps | Sample corpus and [report](../proof/proof-report.v0.json) |
