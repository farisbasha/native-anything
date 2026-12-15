# Good first issues

Well-scoped ideas. Open an issue or a discussion before you start so we can agree on the shape. See
[CONTRIBUTING.md](../CONTRIBUTING.md) for setup and checks. `rwa docs check` keeps every path below true,
so if one breaks, the doc is wrong: tell us.

Already being built by maintainers, so please do not start them: dark-mode parity (#7) and scrolled-content
parity (#6).

## 1. `rwa parity --watch` (#5)

Context: after each Swift edit you rerun `rwa parity <screen>` by hand. A watch mode would rerun it when sources change.

Files: `src/cli.ts` (flag and help text), `src/modes/app/run.ts`.

Acceptance:
- `--watch` runs parity once, then again when a file under the Swift source directory from the config changes.
- Changes are debounced, and a run in progress is not started twice.
- Ctrl-C exits cleanly and shuts nothing else down.
- A unit test covers the debounce logic without a simulator.

## 2. More native-module mappings (#8)

Context: `rwa inventory` maps npm packages to SwiftUI counterparts and an effort level.

Files: `src/modes/app/profiles/rn-expo/inventory/modules.ts`, `test/inventory.test.ts`.

Acceptance:
- Add entries with useful notes for at least three of: `expo-maps` (MapKit), `react-native-mmkv` (what to use instead, and migrating stored data), `expo-widgets` and WidgetKit (separate target, App Group data sharing), and others you have ported.
- Each entry has an honest effort level.
- A test checks that each new package is matched.

## 3. Warm XCUITest runner (#9)

Context: `maestro hierarchy` takes about 30 seconds per call, which dominates element-frame checks. A small XCUITest runner kept running on the simulator could dump elements in a few seconds.

Files: `src/modes/app/drivers/ios/` (new runner wrapper next to `maestro.ts`), `src/modes/app/run.ts` (use it when available, fall back to Maestro).

Acceptance:
- A runner dumps the same element data the parity code reads today.
- If the runner is unavailable, the Maestro path still works.
- Timing before and after is included in the pull request.

## 4. A migration pack for a pair you know

Context: packs are data (markdown and YAML), so you do not need to write TypeScript. If you have ported an app
between two stacks, you know rules nobody has written down.

Files: `packs/<from>-to-<to>/` created by `rwa new pack <from>-to-<to>`; guide in [docs/packs/WRITING-A-PACK.md](packs/WRITING-A-PACK.md).

Acceptance:
- `rwa pack check <your pack> --strict` passes.
- Every mapping has an evidence link you opened.
- The status stays `experimental` until a proof is reproduced in this repository's CI.

## 5. A wrong-verdict report that becomes a test

Context: the judge is tested by planting defects in recorded captures. A defect it misses is the most valuable
kind of report.

Files: `src/modes/app/selftest/mutations.ts`, `test/selftest.test.ts`.

Acceptance:
- One new planted defect that the judge currently misses, with the capture it applies to.
- `rwa selftest --compare docs/trust/selftest.json` shows the new catch-rate table (regenerate it, do not type it).

## Not for first-timers

These need design discussion first:

- New comparators, or any change to default thresholds (see [docs/trust.md](trust.md)).
- New drivers (Flutter, other platforms).
