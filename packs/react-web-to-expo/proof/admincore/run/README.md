# Ninth sample: the run (NO-GO)

Run [50148417059](https://github.com/farisbasha/rewrite-anything/actions/runs/50148417059) of `expo-dev-proof.yml`, dispatched once on main
(`de8641de`, the merged port) with `judge_ref` `53bdd671`, as [pre-registered](../PREREG.md). [`judge.json`](judge.json) shows the registered judge
commit and flow hash (`71029213`), the in-app tree source and the workflow are the judge's. The port passed the no-copying audit before the run
([AUDIT.md](../AUDIT.md)). Both web captures reached all 12 states.

**Result: 0 of 12 states pass. NO-GO.** The port never showed its first screen.

- Every launch of the port opened Expo Router's "Unmatched Route" page for `admincore-expo:///` (the app's own screen, in front, no crash and no
  JavaScript error: see `login.failed.png` in the run's artifact). Cause, read from the port and Metro's log after the run: the port has a folder
  `src/app` (helpers: `ModuleGuard.tsx`, `context.tsx`, `branding.tsx`, ...) next to its routes in `app/`. Expo Router takes `src/app` as the routes
  folder when it exists, so the real routes were never registered (Metro: `Route "./ModuleGuard.tsx" is missing the required default export`, for
  each helper). A port fault: the registration counts a state the port cannot reach as a FAIL.
- Seven states were tried (login, dashboard, customize-scrolled, nav, customize, users, users-no-match), each launched twice; with about three
  minutes per state the capture step reached its 30-minute limit before the other five (user-form-invalid, delete-confirm, activity, settings, viewer)
  and before the comparison. Those five would have opened the same page. This is not an infrastructure stop under the registration: the time went
  on launches of a port that does not open. No `structural.txt` exists for this run.

| State | Verdict |
|---|---|
| login, dashboard, customize-scrolled, nav, customize, users, users-no-match | FAIL, not reached (Unmatched Route, two launches each) |
| user-form-invalid, delete-confirm, activity, settings, viewer | FAIL, not tried (the capture step timed out on the states above) |

The porter could not see this: it ran `tsc` and an Android bundle export, which do not check routes; the brief allowed no device. What the pack
did not tell it is now a rule (`routing.13`). The porter's notes: [PORT-LOG.md](../../../examples/admincore-expo/PORT-LOG.md).
