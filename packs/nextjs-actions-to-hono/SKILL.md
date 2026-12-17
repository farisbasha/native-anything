---
name: rewrite-anything-nextjs-actions-to-hono
description: Port the server actions, upload handling, better-auth cookie sessions and file routes of a Next.js App Router application to explicit HTTP routes on a Hono service in TypeScript, and prove with `rwa prove api` that responses, cookies, database rows and uploaded files match. Use when asked to move server actions out of a Next.js application, serve a mobile client from a Next.js backend that has no route handlers, or replace a Next.js backend that takes multipart uploads.
---

# rewrite-anything pack: Next.js server actions to Hono

You move the server half of a Next.js application that talks through server actions, not route handlers. The original keeps
running as the reference. `rwa prove api` replays one request list against both: on the original as a server action call
(`POST <page path>` with a `Next-Action` header), on Hono as an explicit route. It decodes the React Flight answer and compares
status, headers, JSON, cookies, database rows and the bytes of uploaded files.

Status: shown by `rwa pack check` (computed from the proof ledger). Proven on one sample (see `proof/README.md`): TaxHacker,
Next.js 16, better-auth 1.7, Prisma 7. Not proven: actions that return React elements, streamed results, edge runtime, the
actions the sample's README lists under "not covered". Say so in your report.

Requirements: Node 20+, Docker, a PostgreSQL the original can use, a Linux machine. Run the proof against a throw-away database.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the Next.js application, a tolerance or a waiver to get a pass (K2, K4).

## Method

1. **Inventory.** List every `"use server"` function and the page that imports it. Read `proxy.ts` or `middleware.ts`, the auth setup and the upload code.
2. **Name the routes.** One explicit route per action (`mappings/actions-to-routes.md`). Keep the action's return value as the body.
3. **Read the action ids.** They change per build: take them from `.next/server/server-reference-manifest.json` of the image the rig builds, write them to a vars file, and let the corpus read it (`chain.varsFile`).
4. **Probe the original with `curl`.** Success, validation failure, no cookie, bad cookie, other user's id, empty upload.
5. **Copy the action bodies.** Models, zod schemas and Prisma calls verbatim. Replace only `cookies()`, `headers()`, `redirect()` and `revalidatePath()` (`mappings/cookies-and-sessions.md`).
6. **Write the corpus.** Per action: success, validation failure, other user. Uploads: single, several, empty, none (`mappings/uploads-multipart.md`).
7. **Seed through the original.** Users cannot be created over HTTP in a hosted-mode application: insert them by SQL, then run the original's own default-data function.
8. **Run, read `findings.json`, fix the port, run again.** One cause per loop.
9. **Plant defects** in the port and confirm the run catches them; list the ones it cannot.

## Rules in this pack

Full id is `nextjs-actions-to-hono/<id>`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` |
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` |
| [mappings/actions-to-routes.md](mappings/actions-to-routes.md) | plan, port | routing | `route.*` |
| [mappings/cookies-and-sessions.md](mappings/cookies-and-sessions.md) | port, fix | auth | `cookie.*` |
| [mappings/uploads-multipart.md](mappings/uploads-multipart.md) | port, fix | uploads | `upload.*` |
| [mappings/old-behaviour-kept.md](mappings/old-behaviour-kept.md) | port, fix | all | `keep.*` |

## What the check can and cannot see

- It sees status, selected headers, decoded action results, cookie attributes (with `normalise.cookies`), rows through your SQL, and the path, size and hash of every uploaded file.
- It does not see: React Server Component output, cache revalidation, timing, anything the corpus never sends.
