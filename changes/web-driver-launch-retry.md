---
type: fix
---
Web driver: Chrome start is tried twice, the first DevTools connect waits 60 s on CI, and a failed start prints the tail of Chrome's stderr (the "CDP Target.getTargets timed out" flake on hosted runners).
