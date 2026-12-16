---
type: fix
---
iOS proof capture: a one-colour frame (cold-launch black, white flash) is never a valid screen. It is retaken up to 3 times, each retake is recorded in the run metadata (`captureRetakes`), and a frame that stays blank fails the run with `capture failed: <screen>, <side>`, for the original and the port alike. A frame that merely differs is still a result and is never retaken.
