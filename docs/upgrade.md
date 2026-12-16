# Upgrade check

Frameworks change under you: Express 4 to 5, Django minor releases, an Expo SDK, a React Native version. The question
is the same as for a rewrite: **is it still the same product?** `rwa upgrade` answers it by running the same
service before and after the upgrade through the same replay and the same comparators as `rwa prove api`.
OLD is the build before the upgrade, NEW the build after. The script decides, no model is involved.

Status: **API mode works** (alpha) and has one real example. App mode (Expo SDK n to n+1, RN versions) is **not
implemented**; see the end.

## Use

```bash
rwa upgrade --config rewrite-anything.upgrade.json [--out <dir>] [--fail-on high|medium|low|none] [--plan] [--json]
```

The config is an API-mode config ([docs/api-mode.md](api-mode.md)) with one extra block:

```json
{
  "title": "Notes service: Express 4.21.2 to 5.1.0",
  "outDir": "results/upgrade",
  "upgrade": { "framework": "express", "from": "4.21.2", "to": "5.1.0" },
  "old": { "name": "express-4.21.2", "baseUrl": "http://127.0.0.1:18201", "reset": "./svc.sh restart before 18201", "ready": { "path": "/health" } },
  "new": { "name": "express-5.1.0", "baseUrl": "http://127.0.0.1:18203", "reset": "./svc.sh restart after 18203", "ready": { "path": "/health" } },
  "corpus": [{ "kind": "openapi", "path": "openapi.yaml" }]
}
```

Everything else (corpus from Bruno, Postman, OpenAPI or hand-written requests, generated edge probes, DB mapping,
side-effect sinks, waivers, noise floor) is API mode. Differences:

- The report's `direction` names the framework and both versions (`from.version`, `to.version`), so boards and
  the leaderboard can tell an upgrade from a rewrite. The report validates against the same v0 schema.
- The two builds are the same project at two dependency versions, usually in two folders or two images. Run them
  side by side on two ports, like any API-mode pair.
- Exit codes: 0 everything matches, 2 differences at or above `--fail-on`, 1 error. Use it as a CI gate on the upgrade PR.

Run the **original twice first**: the report's noise floor (a second run of OLD, on by default) tells you which
differences are the service's own nondeterminism and not the upgrade.

## Worked example: Express 4.21.2 to 5.1.0

[`examples/upgrade-express`](../examples/upgrade-express/README.md) has a small notes service, the committed reports and
the commands. Measured on a Linux box, 15 Dec 2026:

- Bare dependency bump: **43 of 74 items pass; 20 high and 27 medium findings.** The report points at
  `req.param()` (500), a missing body (`req.body` undefined, 500 instead of 422), `res.send(status, body)` (200 instead of
  202), and the two parser defaults (`?filter[tag]=` ignored, form arrays lost).
- After the few small edits the findings ask for: **74 of 74 pass, noise floor 0 of 74.**

This proves the loop works on one toy service. It does not say Express 5 breaks every service in these ways, and
the corpus was written to touch the changed APIs.

## What it catches and what it does not

Catches what the replay can see: status, content type and selected headers, JSON bodies (after normalising ids,
timestamps, tokens), with the DB and side-effect comparators when you configure them. It does not catch what the
corpus does not exercise, performance changes, startup or shutdown behaviour, or anything outside the HTTP boundary.
A service that no longer starts ends the run with an error before any request is replayed (that is already your answer).

## App mode (roadmap, not built)

Expo SDK n to n+1 and React Native upgrades need the app driver to build and capture the **same** app twice (before
and after), on the same simulator or device, and compare the two with the replica comparator. Today app mode
captures the original once and compares it with a native port, so it cannot do this without changes to the driver and
config. `rwa upgrade` rejects `"mode": "app"` with an error saying so. Nothing in the README claims it.
