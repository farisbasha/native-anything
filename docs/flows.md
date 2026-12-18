# Behavioural flows

A proof run compares still screens. A **flow** compares what happens when someone uses the app: the same Maestro flow
runs on the original and on the port, the screen and the element tree are captured at every checkpoint, and each
checkpoint is judged exactly like a screen. The report gets a **flow match** number (flows that passed on every
checkpoint, out of all flows run) in an optional `flows` block; the screen verdicts and `summary.verdict` are untouched.

## Write a flow

A flow is a normal [Maestro](https://maestro.mobile.dev) file. Add `- takeScreenshot: <name>` wherever the two apps must
look the same; that is a **checkpoint**. Everything else is plain Maestro: `tapOn`, `inputText`, `scroll`,
`scrollUntilVisible`, `back`, `openLink`, `assertVisible`, `waitForAnimationToEnd`.

```yaml
appId: dev.example.original          # rwa replaces it with the app under test, original or port
name: Create a habit and open it
---
- launchApp
- tapOn: "New habit"
- takeScreenshot: 01-empty-form
- tapOn: { point: "50%,35%" }
- inputText: "Stretch"
- takeScreenshot: 02-name-typed
```

The file still runs under `maestro test` unchanged. rwa runs the commands between two checkpoints as one Maestro
invocation, captures the PNG and the element tree itself, and continues without relaunching the app. Checkpoint names
use letters, digits, `-`, `_`, `.`. Selectors that work on both apps are the point: label things the same way in the
port (that is also what makes the accessibility comparison pass).

```
rwa flows check examples/streakly-swiftui/flows/*.yaml     # parse, list checkpoints
rwa flows run <flow.yaml...> --config rewrite-anything.config.json  # run on both apps, compare (simulator/device + Maestro)
rwa flows compare <dir> --report proof-report.v0.json        # compare captures of an earlier run
```

Each run starts from the seeded fixture (the config's `seed` hook runs before every flow and every app), because a flow
changes data. Captures land in `<outDir>/flows/<flow>/{original,native}/` (`run.json`, `<checkpoint>.png`,
`.elements.json`, `.hierarchy.json`).

### Settle conditions

Some states need more than equal frames. Add a settle condition as a Maestro tag in the header. Plain Maestro ignores
tags, so the file still runs unchanged. The condition applies to every capture of the flow, on the original and the
port alike:

```yaml
appId: dev.example.original
tags:
  - rwa-settle-insets
---
```

| Tag | Before each capture | Platforms |
|---|---|---|
| `rwa-settle-insets` | waits up to 10 s until the app's content root (`android:id/content`) starts at the bottom of the status bar, read from `dumpsys window` at run time. After an activity closes, the window under it can lay out for a while under the status bar. When the timeout passes, the capture goes ahead and `run.json` records `"settled": false` for it. It is still judged, never excused. | Android |

## What the result means

- **Checkpoint**: judged by the same comparator as a screen (ink match, solid diff clusters, element frames).
- **A step that fails on the port** is a finding (`step-failed`): a user cannot do what the original allows. Later
  checkpoints are "not reached".
- **A step that fails on the original** makes the flow **invalid** (`flow-invalid`, exit 1): fix the flow first. Nothing is
  compared, so a broken flow can never look like a passing port.
- Exit codes: 0 all flows pass, 2 a difference, 1 an invalid flow or an error.

### When the original varies (A/A)

A checkpoint can be left out of a result only when **the original disagrees with itself**. The rule is the same for every pack:

1. **Measure.** Run the original alone through the same flow, on the same device, settings and settle conditions, at least
   **5 times in each appearance**. The A/A runs must not land in the same state every time: different pixels at the checkpoint,
   or a step that fails on some runs only.
2. **Publish before using it.** Add a dated pre-registration amendment, merged in public, with the A/A table (run ids, the
   state of each run, hashes of the captures) and the data committed next to it. The checkpoint is marked "not judgeable: the
   original varies (A/A x of n)".
3. **Report it.** Results read "N of N judgeable checkpoints, K excluded because the original varies", in the proof README and
   the pull request, next to the A/A table.

An original that is **consistent**, even in a way that looks like a bug, is the behaviour to match: a faithful port reproduces
it, and a difference stays a failure. A checkpoint is never left out because of the port's result, and never per pack without
the A/A data. Settle first: a transient state that a wait in the flow can outlast ([Settle conditions](#settle-conditions)) is
not variation. When later A/A runs agree, the checkpoint is judged again.

## What it does not cover

Only what the listed flows do, on one device and appearance per run. Animations between checkpoints, gestures Maestro
cannot express, network and backend effects, and anything after the last checkpoint are not compared. Dark mode, font
scale and locale are not varied by a flow run.

## How good is the comparison

`rwa conformance flow` plants defects (a wrong screen at a checkpoint, a failed step, a missing or moved element, a dialog
left open) and benign differences (status-bar noise, extra tree nodes) and commits the table in
`docs/trust/comparator-flow.json`. **Those inputs are synthetic**: no recorded flow run exists yet, so the recorded
final-state Streakly screens stand in for checkpoints. The table measures the comparison, not Maestro or the drivers.
The pixel judge's known sensitivity to a +-2 colour dither (see `docs/trust/selftest.md`) is reported there as a probe.

## Evidence

The Streakly flows in `examples/streakly-swiftui/flows/` were written from the recorded hierarchies. `habit-detail` and
`toggle-done` use only labels seen in them; `create-habit` has a best-guess selector for the save control (it sits below
the first viewport) and is marked unverified in the file. Run them on a hosted macOS runner with the **iOS proof**
workflow (`flows` input, for example `examples/streakly-swiftui/flows/habit-detail.yaml`); the board and the
`flows` block are uploaded as the `ios-proof-board` artifact. Results of those runs are recorded in the pull request that
adds them; nothing in the README claims flow match until a committed report shows it.

## Add support for another platform

A platform is a `FlowDriver` (`src/modes/app/flows/run.ts`): `runSegment(yaml)` and `capture(png, hierarchyFile)` returning the
labelled elements. iOS and Android drivers are in `src/modes/app/flows/live.ts`. Everything else (spec, comparison, report)
is platform-neutral. See [writing a comparator](contributing/comparator.md) for the conformance kit the comparison follows.
