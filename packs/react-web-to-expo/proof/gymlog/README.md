# Fifth sample: gymlog-react, one run, NO-GO

Run on 16 December 2026. Pre-registration: [PREREG.md](PREREG.md) (written before the port and before any Android capture). Original: [training-gear/gymlog-react](https://github.com/training-gear/gymlog-react) at `b729f3364bbb9dd747f444395d0470811fa3ecca` (MIT), built with `vite build --mode mock`. Port: [gymlog-expo](../../examples/gymlog-expo) (PR #234, committed before the first Android capture). Checker frozen at `a0001268e74b` (PR #218).

Setup: web twice in headless Chromium (384 x 762 dp, 2.8125x, frozen clock), Android twice on the SM-A226B in Expo Go 58 with the in-app tree source (text line boxes) plus the `adb` screenshot, from one Metro dev bundle. `android-proof.yml` was not used: it builds an APK from a config and has no path for an Expo Go dev bundle with the in-app tree source. Evidence: [compare.txt](compare.txt), [run](run) (the four captures' trees and the phone's raw tree dump).

## A checker crash, found by this run

The first compare with the frozen checker ended with `error: Cannot read properties of undefined (reading 'bold')` and no verdict. Cause: the styled-run comparison indexed per code point but measured per UTF-16 unit, so a text with an emoji (the brand "🏋️ Gymlog") ran past its style list. It was fixed in PR #236 (tests that fail on main, no tolerance or rule change; inputs that did not crash judge identically) and the same captures were compared again. The verdict below is from that build. This is a change to the checker after registration and is reported as such; it cannot turn a failure into a pass because it only affects a comparison that previously aborted.

## Result (the verdict run)

| State | Verdict | Matched | Coverage | Worst |
|---|---|---|---|---|
| home | PASS | 13 of 13 | 100 % | position 5.3 dp, text size 10 % |
| workouts | FAIL | 17 of 18 | 94 % | position 9.8 dp, text size 55 % |
| workout-detail | FAIL | 20 of 22 | 91 % | position 21.6 dp |
| records | PASS | 20 of 20 | 100 % | position 5.3 dp, text size 8 % |
| lessons | FAIL | 17 of 20 | 85 % | position 11.4 dp, colour dE 37 |

**NO-GO.** 2 of 5 states pass, 3 fail. The criterion was all five.

## Why the three states fail (after the run, nothing was re-captured or changed)

All three are the port, read from the two trees:

- **lessons:** the web draws each lesson title and its grey description as two inline texts; the port joined them into one `Text` ("Components, JSX and props · Functions that return UI...") in one colour. Text differs, colour differs, and the nav entries sit 10 dp left of the web.
- **workout-detail:** the web stacks "Overhead Press" over "SHOULDERS"; the port set them side by side in one row (name at x=34, muscle at x=152). That moved everything below by 10 to 22 dp (summary line, "Add exercise", the form labels), which the report lists as `position`, `missing` and `extra`.
- **workouts:** the list row's date part was joined to the workout name in one `Text`, and the port lists "Name" and "Notes" as texts the web tree does not (an `extra` each); the +55 % wide size finding comes from the same join. Why the web lacks those two (hidden label, other element kind) was not investigated.

Two of these (title and description as inline siblings; a label wrapping an input) are shapes where the checker's text matching compares web inline siblings as separate texts while React Native nests them. That may be a checker design gap to look at, but it is a finding from this run, not a reason to re-judge it. Whether the port should have used two sibling `Text`s is the open question; the pack's mapping does not say.

## Re-read after the run (lane expogate4, report only)

The reading above of the lessons and workouts failures ("title and description joined into one Text") was wrong for the port: it nests. The failures were checker faults (a text with a comma inside a link was never owned by the link; a `<label>` wrapping an input counted as inside the input; relation and order used element boxes). With those fixed and the same Android trees, every text of all five states matches and the three failing states fail on geometry only. Details and numbers: [rerun-inline-runs](../../../../examples/expo-trust/gymlog/rerun-inline-runs/README.md). The verdict of the run itself (NO-GO) is unchanged.

## Claim

None. The web to Expo showcase stays out of the launch set; the pack stays experimental. Passing home and records (13 and 20 matched items, no findings) shows the in-app line-box source and the driver agree on simple screens; the router, forms and lists are where the port fidelity broke. Not measured: iOS, scrolling, adding or editing a workout, the pager.
