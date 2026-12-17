---
type: fix
---
Android app proofs: a capture is taken only when the app under test is the window in front. A launch that ends on the launcher or another app is opened once more, then the proof stops with an error naming what is in front (and the last crash log lines) instead of judging a picture of the launcher.
