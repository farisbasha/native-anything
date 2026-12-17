# Pre-registration: {{id}}

Write this file before any port file exists and commit it on its own: `rwa pack done {{id}}` checks that its commit
comes before the first port commit. After the port starts, never edit a section above "Amendments": add an amendment
instead. Cards: `harness/contrib/pack/1-original.md` and `harness/contrib/pack/2-prereg.md`.

## Application

<!-- The original application, as it is upstream. Keep every line. -->

- Repository: TODO(pack) https://github.com/owner/name
- Commit: TODO(pack) the full 40-character commit you pinned
- Licence: TODO(pack) the SPDX id (MIT, Apache-2.0, BSD-3-Clause, ISC ...) and where it is written (a LICENSE file at that commit, or the licence field of the package manifest)
- What it is and who uses it: TODO(pack) one line; stars, forks or a public deployment show real use
- Size: TODO(pack) endpoints (api) or screens and states (web, app)
- Candidates you looked at and why you did not use them: TODO(pack)

## Proof kind and setup

- Kind: TODO(pack) api, web or app (cards `harness/contrib/pack-api.md`, `pack-web.md`, `pack-app.md`)
- Setup: TODO(pack) how the original runs (database, seed, clock, accounts); for web and app the viewports, light or dark, the device or browser

## What will be compared

<!-- One row per request group (api) or per state (web, app). At least three rows. Errors, empty lists and signed-out
states count: they are where ports differ. -->

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| TODO(pack) | | | |

## Pass criteria

<!-- Fixed now, before any result. The project's default thresholds, never wider ones. -->

- TODO(pack) for example: every item passes with the default thresholds and no waiver; the noise floor is 0; at least 3 planted defects, each caught or missed with a reason

## Not compared

- TODO(pack) what this proof will not look at (and why), so nobody reads the result as more than it is

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->
