# Card: pack, proof kind app (native screens)

For an original or a port that runs as a phone application. Guides: `docs/flows.md`, `docs/appearance-matrix.md`. Gold
pack: `packs/expo-to-swiftui/`.

## contrib.pack-app.01 Pre-register device, appearance and states
- when: type=pack, step=scaffold
- level: must
- check: rwa pack done <id>

Name in PREREG.md the device or simulator, the system version, light or dark, the font scale, and each state with the flow that reaches it. Compare one runtime with itself only.
Do:    one table row per state and appearance.
Don't: mix captures from two system versions in one comparison.
Why:   a runtime change moves text and pixels by itself.

## contrib.pack-app.02 Reject blank and unsettled captures
- when: type=pack, step=prove
- level: must
- check: review

Capture only when three frames in a row are identical and not blank (`packs/expo-to-compose/checklists/prove-loop.md`). Look at each capture of the original before you trust a match.
Do:    retake a capture taken during a transition.
Don't: accept a match between two blank screens.
Why:   a blank screen on both sides matches and hides the state.

## contrib.pack-app.03 Copy the layout engine, not the look
- when: type=pack, step=implement
- level: must
- check: review

React Native lays out with Yoga, which keeps float sizes and rounds to the pixel grid at the end; `StyleSheet.hairlineWidth` is one device pixel. Port with the pixel helpers of the gold packs (`packs/expo-to-flutter/mappings/pixel-snapping.md`, layout.10).
Do:    round where Yoga rounds.
Don't: tune a margin by one point until it matches.
Why:   rounding differences add up down a list and fail the whole screen.

## contrib.pack-app.04 Text rules depend on the version
- when: type=pack, step=implement
- level: must
- check: review

Line height, font padding and text measuring changed between React Native versions: read the rules for the version of your original (`packs/expo-to-compose/mappings/layout-rules.md` has separate tables for 0.88 and 0.81.5). Write the version next to each text rule you add.
Do:    name the version in `tested_versions` and in the rule.
Don't: apply a text rule measured on another version.
Why:   a text rule from the wrong version shifts every label.

## contrib.pack-app.05 Launch your port before the registered run
- when: type=pack, step=implement
- level: must
- check: review

Before the registered run, open every registered route and reach every registered state on the run's kind of device, looking only at your port. Fix what does not open, then record the table as `LAUNCH.md` in the proof folder.
Do:    Expo: dispatch `port-launch.yml` with your `ci.json`; native ports: launch on a local simulator and fill the same table.
Don't: compare, run the proof, or open the original's captures.
Why:   the ninth web-to-Expo port never opened; `tsc` and a bundle export cannot see that.
