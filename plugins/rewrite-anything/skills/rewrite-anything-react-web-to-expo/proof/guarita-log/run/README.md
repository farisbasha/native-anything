# Sixth sample: the run (GO, 3 of 3 states)

The one run of `.github/workflows/expo-dev-proof.yml` on `proof/guarita-log/ci.json` (workflow run 49904163199, commit
`eaf080048d84dd50cf16ee379c23991c77f35bd6`, whose src, scripts and workflow are identical to the frozen commit `74e763b` named in
`../PREREG.md`). First run of the finished port, no retry, no port or checker change in between. Dispatched on main after the port was merged.

| State | Verdict | Matched | Coverage | Worst position | Worst text size | Worst box size | Worst colour | Findings |
|---|---|---|---|---|---|---|---|---|
| home | PASS | 6 of 6 | 100 % | 1.2 dp | 1 % | 0.1 % | dE 0 | 0 |
| new-shift | PASS | 19 of 19 | 100 % | 2.0 dp | 1 % | 1.5 % | dE 0 | 0 |
| history | PASS | 3 of 3 | 100 % | 0.9 dp | 1 % | 0.7 % | dE 0 | 0 |

Default tolerances (position 8 dp, text size 15 %, control size 10 %, +4 dp slack, colour dE 14), text frames `lines` on both sides,
in-app tree source on the native side, noise floor from web twice and native twice (9 noise runs, no unmatched item, no note). Registered
criteria 1 to 3 all hold: every state PASS, coverage >= 95 %, no waiver, no widened tolerance, 0 findings, 0 notes. **Verdict: GO.**

Files: `structural.txt` (the comparator's output as printed), `structural-report.json`, trees and screenshots of the web (`web-a`, `web-b`)
and of the emulator (`native-a`, `native-b`).

What this is and is not:
- One 3-route app, 3 static first-viewport states, one emulator (API 34 google_apis x86_64, 1080 x 2408 at 450 dpi, no cutout), Chrome
  against Android only. Not a physical phone, not iOS, no scrolling, dark mode, behaviour or filled history.
- The web original is drawn in Roboto on the runner (a fix to the workflow made before this run, after the pre-check found Chrome measuring
  `system-ui` in another font). Without it the same port would have been compared against wider text.
- The port was written by a fresh agent that followed only the pack; its unedited log is `examples/guarita-log-expo/PORT-LOG.md` (the places
  where the pack was silent: Tailwind, checkboxes, text-transform, placeholder colours, forward navigation).
- The checkbox is not compared as a drawn glyph (the web's native checkbox against a View with a border); the tree only says that a control
  named "on" with the checkbox role is there. Listed as unmeasured, not waived.
- Seeded defects (a mutation table) were not run for this sample.
