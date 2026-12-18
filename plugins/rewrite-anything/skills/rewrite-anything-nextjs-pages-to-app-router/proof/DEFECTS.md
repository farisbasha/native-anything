# Planted defects

The 22 defects (W1 to W12 for the pages, A1 to A10 for the endpoints) were written in [PREREG.md](PREREG.md) before the port. Each goes
into a copy of the finished port, one at a time, with the unchanged port as a control. Endpoints: `scripts/api-proof/mutants.mjs` with
[rig/mutants.json](../../../examples/api-nextjs-pages-to-app-router/rig/mutants.json), `--noise-runs 0`, probes and access matrix on.
Pages: [examples/saas-starter-kit/mutants.sh](../examples/saas-starter-kit/mutants.sh), both viewports, the proof's own capture and
compare scripts.

## Endpoints

Two hosted runs, both counted as they came:

- **50219293228** (branch, before amendment 3): baseline clean. Caught A1, A4, A5, A7, A8, A9; missed A10 (predicted) and A2 (setup:
  team creation failed on both sides, amendment 3); A3 and A6 not planted (the build's lint failed on an unused import; patches fixed).
- **50258991795** (`main`, after #623): the baseline is **not clean**: the unchanged port already differs on `Vary` (221 results,
  `api.12`, open) and, in this run, on the charset of 12 405 answers (fixed later in #626). The runner therefore marks every defect
  caught; a defect counts below only when the run names a finding that the defect itself causes.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| A1 | members route without `POST`: Next's own empty 405 | app/api/teams/[slug]/members/route.ts | 405 body and content type | caught | |
| A2 | `POST /api/teams` answers 201 | app/api/teams/route.ts | teams/create status | caught | |
| A3 | team route without `throwIfNoTeamAccess` | app/api/teams/[slug]/route.ts | Cara reads `acme` | missed | Run 50258991795 names only a cookie and `Vary` difference for it: not attributable while the baseline differs; run 50219293228 could not plant it. Undecided, counted as missed. |
| A4 | `DELETE` members without the role check | same | Bob removes Ada | caught | Caught in run 50219293228 (clean baseline); in 50258991795 masked by `Vary`. |
| A5 | `memberId` read from the body | same | 422 on the query-string request | caught | |
| A6 | invitation mail not sent | app/api/teams/[slug]/invitations/route.ts | mail sink | caught | Run 50258991795: `POST /api/teams/acme/invitations` 204 against 500: the original's invitation fails while sending the mail in this setup, the port without the send does not. Caught, not by the mail sink. |
| A7 | bcrypt cost 10 | lib/auth.ts | `users.password` cost | caught | |
| A8 | guard redirects with 308 | middleware.ts | guard status | caught | |
| A9 | broken JSON escapes the handler | lib/route.ts | `body-bad-json` probes: 500 against 400 | caught | |
| A10 | session lasts one day | lib/nextAuth.ts | none (predicted) | missed | Run 50219293228: missed as pre-registered (the cookie comparison reads whether `Expires` is present, not its date). Run 50258991795 names a session-cookie attribute difference, which the baseline may share; not attributable. |

8 of 10 caught with defect-specific evidence (A4 from the clean-baseline run), A3 and A10 counted as missed.

## Pages

Hosted run **50279223706** ("Web seeded defects (hosted)", `main`, 18 Dec 2026). The control (the unchanged port over the eight
states the defects touch, `dashboard-redirect` left out because it fails for the unchanged port, `check.01`) passes. An earlier run
(50220571718) is not counted: its control included `dashboard-redirect` and its state column read the wrong field.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| W1 | landing rendered only after mount | app/home-page.tsx | `landing` without JavaScript | caught | |
| W2 | `data-theme="boxyhq"` dropped from `<html>` | app/layout.tsx | every state | missed | `tailwind.config.js` defines the daisyUI themes `corporate` and `black` only, so `boxyhq` selects no theme on either side: the attribute changes nothing that is drawn, and the element tree does not record attributes of `<html>`. |
| W3 | `h-full` dropped from `<html>` and `<body>` | app/layout.tsx | shell and auth layout states | caught | Only `team-members` on the phone. |
| W4 | `useTeam` reads `params.teamSlug` | hooks/useTeam.ts | team pages | caught | |
| W5 | `newTeam` search parameter ignored | components/team/Teams.tsx | `teams-new-modal` | caught | |
| W6 | billing page renders when payments are off | app/(account)/teams/[slug]/billing/page.tsx | `billing-off` | caught | |
| W7 | server access check of the audit log looser | app/(account)/teams/[slug]/audit-logs/page.tsx | `audit-logs-member-denied` | caught | |
| W8 | `<Toaster />` dropped | app/providers.tsx | toast states | caught | |
| W9 | translations missing | lib/i18n.ts | every state | caught | |
| W10 | `/en/...` no longer rewritten | middleware.ts | `login-en-prefix` | missed | Without the rewrite the middleware does not recognise `/en/auth/login` as a public path and sends the visitor to `/auth/login`: the same sign-in page. The capture compares the settled page, not the address it ends on. |
| W11 | login stops reading `?error=` | app/auth/login/login-page.tsx | none (predicted) | missed | No state opens the page with `?error=`, as pre-registered. |
| W12 | login page title is the landing page's | app/auth/login/page.tsx | none (predicted) | missed | The document title is not drawn and not compared, as pre-registered. |

8 of 12 caught; 2 of the 4 misses were predicted.

How it ran: GitHub-hosted ubuntu runners (Docker, Chrome of the image), 18 Dec 2026; endpoints with `--noise-runs 0`.
