# Before the port

- The original app builds and starts unchanged, and its database can be emptied with one command
- Both services will use the same public URL setting (`NEXTAUTH_URL` or equivalent) and the same secret
- `rwa assess` output is saved; every API route, server action and middleware file is listed in `MAPPING.md`
- Every data function a server component calls is listed with the page that uses it
- The Prisma (or other ORM) schema is copied unchanged and points at its own empty database
- The corpus logs in through the real login flow, not through a shortcut
