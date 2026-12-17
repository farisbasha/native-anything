---
type: fix
---
Android app proofs: when the app under test is not the window in front after a launch (the launcher or another app), the screen is opened once more (recorded as `reopened` in result.json); if it is still not in front, the screen fails with a reason naming what was in front (and the last crash log lines are printed), instead of being judged on a picture of another app, and such a reference is never reused.
