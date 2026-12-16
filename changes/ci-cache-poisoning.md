---
type: fix
---
Proof workflows no longer cache npm for jobs that can run a pull request's judge or port (`api-proof`, `web-proof`, `pr-evidence`), and install with `npm ci --ignore-scripts`, so a pull request cannot poison the default branch's Actions cache. A test fails if such a job gains a cache or a script-running install.
