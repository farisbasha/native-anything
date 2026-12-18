---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: https://github.com/boxyhq/saas-starter-kit/blob/abc9b686823cbfb4973c79bc36fea37a3244be6c/prisma/seed.ts
---
# Before the port

- pre-port.01 The original builds and runs on this machine.
- pre-port.02 Tests of the original pass, or the failing ones are listed.
- pre-port.03 The same seed data is available to both sides.
- pre-port.04 Seed both sides with fixed SQL (fixed ids, dates and bcrypt hashes), not with a seed script that uses faker or random passwords.
- pre-port.05 Give both sides the same environment at build time and at start: `NEXT_PUBLIC_*` values are baked into the browser bundle by `next build`, and feature switches that default to on when a variable is missing must be set the same.
- pre-port.06 Run both sides on the same port inside their containers (and the same `NEXTAUTH_URL`/`APP_URL`): Next.js writes its own host and port into redirect URLs (`callbackUrl`), not the request's.
- pre-port.07 Search `node_modules` for `__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED` before the port: a library that inlines React 18's runtime breaks under the App Router (`deps.02`).
