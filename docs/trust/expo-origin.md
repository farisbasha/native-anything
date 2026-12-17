# Origin of the in-app tree: every recorded sample judged again

17 Dec 2026. `calibrateOrigin` places the frames of the in-app React Native tree on the screen: the median offset between the
texts of the dump and the same texts in a `uiautomator` tree. It took the first item with the same words, and that could be a
button named after its own text, whose frame is larger by its padding. The tree of that state then moved by the padding.

The rule now: a text is measured only against a text node with the same words and the same size (1.5 dp, a rounded pixel per edge),
and a text that repeats a different number of times on the two sides is left out. The unit tests were committed before the change
and before any recording was judged again.

## Before and after

`node scripts/rejudge-expo.mjs`, before = the checker of main before the change. The raw files are in `examples/expo-trust`. The committed recordings have no screenshots, so
painted colours are not part of these rows. The two hosted runs were also judged from their full artifacts, with screenshots: same
verdicts, same numbers.

| Sample | State | Before | After | |
|---|---|---|---|---|
| habit-tracker (in-app tree) | dashboard | FAIL 30/30, 4.3 dp | FAIL 30/30, 4.3 dp | same |
| habit-tracker (in-app tree) | habit-detail | FAIL 48/48, 3.8 dp | FAIL 48/48, 3.8 dp | same |
| habit-tracker (in-app tree) | new-habit | FAIL 42/42, 4.4 dp | FAIL 42/42, 4.4 dp | same |
| habit-tracker (in-app tree) | rewards | FAIL 23/25, 1.7 dp | FAIL 23/25, 1.7 dp | same |
| habit-tracker (in-app tree) | stats | FAIL 19/19, 1.7 dp | FAIL 19/19, 1.7 dp | same |
| todomvc | active | FAIL 11/13, 23.3 dp | FAIL 11/13, 23.3 dp | same |
| todomvc | completed | FAIL 10/12, 23.2 dp | FAIL 10/12, 23.2 dp | same |
| todomvc | empty | FAIL 3/4, 23.2 dp | FAIL 3/4, 23.2 dp | same |
| todomvc | todos | FAIL 13/15, 23.1 dp | FAIL 13/15, 23.1 dp | same |
| todomvc rerun | active | PASS 11/11, 1.1 dp | PASS 11/11, 1.1 dp | same |
| todomvc rerun | completed | PASS 10/10, 1.1 dp | PASS 10/10, 1.1 dp | same |
| todomvc rerun | empty | PASS 3/3, 0.4 dp | PASS 3/3, 0.4 dp | same |
| todomvc rerun | todos | PASS 13/13, 1.2 dp | PASS 13/13, 1.2 dp | same |
| gymlog | home | PASS 11/11, 5.3 dp | PASS 11/11, 5.3 dp | same |
| gymlog | lessons | FAIL 15/15, 11.4 dp | FAIL 15/15, 11.4 dp | same |
| gymlog | records | PASS 20/20, 5.3 dp | PASS 20/20, 5.3 dp | same |
| gymlog | workout-detail | FAIL 21/23, 21.6 dp | FAIL 21/23, 21.6 dp | same |
| gymlog | workouts | FAIL 18/18, 5.3 dp | FAIL 18/18, 5.3 dp | same |
| gymlog hosted | home | PASS 11/11, 2.1 dp | PASS 11/11, 2.1 dp | same |
| gymlog hosted | lessons | PASS 15/15, 6.4 dp | PASS 15/15, 3.8 dp | **moves** |
| gymlog hosted | records | PASS 20/20, 5.5 dp | PASS 20/20, 5.5 dp | same |
| gymlog hosted | workout-detail | FAIL 22/22, 21.4 dp | FAIL 22/22, 21.4 dp | same |
| gymlog hosted | workouts | PASS 18/18, 2.9 dp | PASS 18/18, 2.9 dp | same |
| guarita-log | history | PASS 3/3, 0.9 dp | PASS 3/3, 0.9 dp | same |
| guarita-log | home | PASS 6/6, 1.2 dp | PASS 6/6, 1.2 dp | same |
| guarita-log | new-shift | PASS 19/19, 2.0 dp | PASS 19/19, 2.0 dp | same |

Verdicts that change where the raw dump and the `uiautomator` tree were kept (guarita-log, gymlog hosted): **none**. The guarita-log
result (3 of 3 states) stands: its origin was (0, 0) before and after.

shiyi, notes and the first habit-tracker run were read with `uiautomator` only. They have no origin to measure.

## Recordings whose raw `uiautomator` tree was not kept

The older runs on the phone kept only the placed trees, so the origin cannot be measured again. Within one run every state has the
same window, and the other states of these runs measured (0, 23). Three states did not: gymlog `lessons` (-5.5, 19), habit-tracker
`dashboard` and `new-habit` (0, 19). Moving them to (0, 23) is an **inference**, not a measurement:

| Sample | State | As recorded | With the origin of the run's other states |
|---|---|---|---|
| gymlog (phone) | lessons | FAIL, 11.4 dp | PASS, 5.3 dp |
| habit-tracker (in-app tree) | dashboard | FAIL, 4.3 dp, extra 3 | FAIL, 3.4 dp, extra 2 |
| habit-tracker (in-app tree) | new-habit | FAIL, 4.4 dp, extra 5 | FAIL, 3.4 dp, extra 4 |

One state would turn from fail to pass. The recorded verdict stays as it was, and both samples stay NO-GO: gymlog still fails
`workout-detail` and `workouts`, habit-tracker fails every state of that run.
