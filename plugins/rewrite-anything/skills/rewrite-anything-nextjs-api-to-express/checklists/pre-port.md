---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: packs/nextjs-api-to-express/proof/parity-report.v0.json
---
# Before the port

- pre-port.01 The original app builds and starts unchanged, and its database can be emptied with one command
- pre-port.02 Both services will use the same public URL setting (`NEXTAUTH_URL` or equivalent) and the same secret
- pre-port.03 `rwa assess` output is saved; every API route, server action and middleware file is listed in `MAPPING.md`
- pre-port.04 Every data function a server component calls is listed with the page that uses it
- pre-port.05 The Prisma (or other ORM) schema is copied unchanged and points at its own empty database
- pre-port.06 The corpus logs in through the real login flow, not through a shortcut
- pre-port.07 Keep the database schema: reuse the original ORM schema (Prisma, Drizzle) and the same tables. A data model migration is a second project, after the port passes.
- pre-port.08 Use the same secrets and cookie format. With Auth.js JWT sessions, read and write the same cookie with the same secret, so a user signed in on the old app is signed in on the new one (`auth.*`).
