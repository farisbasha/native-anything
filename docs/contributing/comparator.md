# Writing a comparator

A comparator looks at one thing about original and port (pixels, element frames, accessibility, a flow checkpoint...)
and reports findings. Comparators are built into the tool and reviewed in this repository; they do not load outside
code. They add findings next to the replica judge and never back a `verified` pack on their own
(see [judge changes](../policies/judge-changes.md)).

## Start

```
rwa new comparator my-check          # src/modes/app/my-check/{compare,kit}.ts, README.md, test/comparator-my-check.test.ts
```

Fill every `TODO(comparator)`, add one line to `src/modes/app/comparators/registry.ts`, then run:

```
npm test                                               # includes the conformance test for every registered comparator
node dist/src/cli.js conformance my-check --out docs/trust   # writes the committed table
```

## The interface (small, versioned: `src/modes/app/comparators/kit.ts`)

| Part | Rule |
|---|---|
| `Comparator<In>.compare(input)` | pure: recorded data in, `{verdict, findings, metrics, skipped}` out. No device, network, clock or randomness |
| `Finding` | stable `rule` id, `severity`, one-sentence `message`, one-sentence fix `hint`, `scope` (`regression` or `inherited`) |
| `ComparatorKit<In>` | `clean` recorded inputs, `planted` defects, `benign` probes, `clone`, and honest `limits` |
| `Case.apply(input)` | edits a clone, returns what it did, or `null` when the input has no suitable target (reported as not-applicable) |

## What the conformance run enforces

- every clean recorded input passes, and every benign probe passes (a faithful port is never failed);
- every planted defect is caught where it applies; a case that is a judgement call is marked `sensitivity` and counted in neither rate;
- the run is deterministic and equals the committed `docs/trust/comparator-<id>.json` (CI fails on a stale table);
- the catch rate never goes down against the committed table (ratchet).

## Reviewer checklist

1. Were thresholds tuned on one sample? Name the second, held-out input, or say it is missing in `limits`.
2. Are planted magnitudes fixed and written down, and were they chosen before looking at what the comparator catches?
3. Does every check say what it cannot see (`skipped`, `capabilities`) instead of passing silently?
4. Is a problem the original already has reported as `inherited`, not as a regression?
5. PR labelled `judge-change`, with the table before and after, and a `changes/` fragment.
