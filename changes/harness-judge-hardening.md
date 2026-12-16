---
type: fix
---
Judge lock: only named check lists (API corpus and requests, app screens, web states) and the known tolerances count
as allowed changes; any other judge-config change, including probe settings and anything under a normalise or ignore
key, needs `rwa judge relock`. `rwa judge lock` and `rwa signoff` refuse judged items no unit owns, and a unit whose
pass used a later rejected waiver becomes `stale`.
