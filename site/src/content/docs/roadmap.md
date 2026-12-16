---
title: Roadmap
description: What works, what is alpha and what does not exist yet. Nothing is claimed until a report in this repository shows it.
sidebar:
  order: 2
---

A direction becomes "supported" only with a published parity report reproduced in CI. Until then it is experimental. This table is the honest state; [the README](https://github.com/farisbasha/rewrite-anything#readme) carries the same.

| Area | Status |
| --- | --- |
| App mode, iOS simulator: React Native / Expo to SwiftUI | Works: 5 of 5 screens of one sample app pass ([report](https://github.com/farisbasha/rewrite-anything/blob/main/examples/streakly-swiftui/parity/parity-report.v0.json)). Light mode, first viewport, still frames. Not yet reproduced in CI. |
| App mode, Android: React Native / Expo to Jetpack Compose | Alpha, one real phone, one sample: 5 of 5 screens pass ([report](https://github.com/farisbasha/rewrite-anything/blob/main/examples/streakly-compose/parity/parity-report.v0.json)). Emulators and CI not done. |
| Web to Expo (structural check) | Experimental: one sample, Chrome against one Android phone ([evidence](https://github.com/farisbasha/rewrite-anything/blob/main/docs/web-to-expo.md)). iOS and Mobile Safari unmeasured. Three samples: one passes, a third app run with the comparator unchanged passes 3 of 5 states (not in the launch set). |
| API mode: HTTP corpus replay on old and new backends | Alpha: three RealWorld backends, two pairs, in Docker. Other stacks, MySQL against a real server and side effects against a real app are unproven. |
| Report format v0 and validator | Alpha: may change before 0.2.0 final. |
| Noise floor and the judge's self-test | Self-test done on recorded Streakly captures. The live iOS noise floor has not been measured yet. |
| Packs (contributed migrations) | The kit works (scaffolder, checker, catalog). Four packs: express-to-fastify is verified (its API proof is reproduced on hosted runners), the three app packs are experimental. See the [pack gallery](/rewrite-anything/packs/). |
| GitHub Action and CI tiers | In the repository, see the [CI guide](/rewrite-anything/guides/ci/). The hosted macOS iOS proof is in the proof ledger (expo-to-swiftui is verified, hosted macOS, shared user). |
| MCP server | Alpha: `rwa mcp` and `rwa init` ship in the npm package since 0.3.0-alpha.1; `npm run smoke:mcp` runs in CI. Live run only for Claude Code (see [agents](https://github.com/farisbasha/rewrite-anything/blob/main/docs/agents.md)). |

## Not built, not promised

- Anything not in the table. In particular: other source frameworks than React Native / Expo and React web, other targets than SwiftUI, Compose and Expo, other API stacks than the ones above.
- Behaviour, animation and gesture comparison in app mode. First viewport and still frames only.
- A hosted service. rewrite-anything is a CLI that runs on your machines.

Want a direction on this list? [Request a migration](https://github.com/farisbasha/rewrite-anything/issues/new?template=request_migration.yml) or [write the pack](/rewrite-anything/packs/writing-a-pack/).
