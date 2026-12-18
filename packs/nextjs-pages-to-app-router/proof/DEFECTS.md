# Planted defects

The 22 defects (W1 to W12 for the pages, A1 to A10 for the endpoints) were written in [PREREG.md](PREREG.md) before the port. Each goes
into a copy of the finished port, one at a time, with the unchanged port as a control. Endpoints: `scripts/api-proof/mutants.mjs` with
[rig/mutants.json](../../../examples/api-nextjs-pages-to-app-router/rig/mutants.json), `--noise-runs 0`, probes and access matrix on.
Pages: [examples/saas-starter-kit/mutants.sh](../examples/saas-starter-kit/mutants.sh), both viewports, the proof's own capture and
compare scripts.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| A1 | members route without `POST`: Next's own empty 405 | app/api/teams/[slug]/members/route.ts | 405 body and content type | caught | |
| A4 | `DELETE` members without the role check | same | Bob removes Ada | caught | |
| A5 | `memberId` read from the body | same | 422 on the query-string request | caught | |
| A7 | bcrypt cost 10 | lib/auth.ts | `users.password` cost | caught | |
| A8 | guard redirects with 308 | middleware.ts | guard status | caught | |
| A9 | broken JSON escapes the handler | lib/route.ts | `body-bad-json` probes: 500 against 400 | caught | |
| A10 | session lasts one day | lib/nextAuth.ts | none (predicted) | missed | The cookie comparison reads whether `Expires` is present, not its date; the session body's `expires` is a masked timestamp. As pre-registered. |
| A2 | `POST /api/teams` answers 201 | app/api/teams/route.ts | teams/create status | missed | Hosted run 50219293228: the request answered 500 "fetch failed" on both sides before that line (Svix called with the key "undefined"). Setup fixed by amendment 3; to be run again. |
| A3 | team route without `throwIfNoTeamAccess` | app/api/teams/[slug]/route.ts | Cara reads `acme` | missed | Not planted: the patch left an import unused and the build's lint failed (run 50219293228). Patch fixed; to be run again. |
| A6 | invitation mail not sent | app/api/teams/[slug]/invitations/route.ts | mail sink | missed | Not planted: same lint failure. Patch fixed; to be run again. |

How it ran: hosted runner, "API seeded defects (hosted)" run 50219293228, 18 Dec 2026, on the branch before amendment 3. The page
defects (W1 to W12) are written in `mutants.sh`; their first hosted run (50220571718) is not counted: its control row included the state
that fails for the unchanged port and its state column read the wrong field (both fixed), and the rerun was stopped when amendment 3
changed the setup. They run again with the A2, A3 and A6 rerun.
