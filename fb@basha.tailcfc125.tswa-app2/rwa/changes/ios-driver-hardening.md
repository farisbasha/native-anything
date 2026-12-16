---
type: fix
---
**iOS driver hardening for hosted runners.** `maestro hierarchy` is retried up to 3 times with backoff and the error now carries Maestro's real stderr. Before accepting a capture the driver checks the app's process is alive (`simctl spawn launchctl list`); if it exited or crashed (a stable home screen would otherwise pass as a capture) it relaunches and re-navigates once, then fails with a clear error. Unknown `launchctl` output is treated as running, never as a failure.
