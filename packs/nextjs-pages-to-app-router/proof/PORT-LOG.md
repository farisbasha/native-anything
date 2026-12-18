# Port log: nextjs-pages-to-app-router

Written while you port, not after. Each time the original surprised you, the pack was silent or wrong, or a proof run
found a difference, add one entry. Then turn the entries that will happen again into rules (card
`harness/contrib/pack/3-port.md`). `rwa pack done nextjs-pages-to-app-router` checks this file.

## What I read

- Before the port: every file under `pages/` of boxyhq/saas-starter-kit at `abc9b686`, `middleware.ts`, `next.config.js`,
  `next-i18next.config.js`, `lib/env.ts`, `lib/auth.ts`, `lib/svix.ts`, `lib/retraced.ts`, `lib/email/sendEmail.ts`,
  `hooks/useTeam.ts`, `components/layouts/`, `components/team/TeamTab.tsx`, `prisma/seed.ts`, `package.json`, `.env.example`,
  `docker-compose.yml`, `components/shared/shell/Brand.tsx`, `components/account/UploadAvatar.tsx`, `lib/permissions.ts`,
  `prisma/schema.prisma` and the method switches of the API routes the corpus calls; the Next.js guide "How to migrate from Pages to the App Router" (linked in `mappings/README.md`); this
  repository's `packs/nextjs-to-laravel`, `packs/nextjs-api-to-hono`, `packs/react-vite-to-nextjs`, `docs/web-proofs.md`,
  `docs/api-proofs.md`, `docs/api-mode.md`.

## Log

<!-- At least three entries. One line each is enough: what happened, the evidence (a file, a finding, a run), what you did. -->

- 1. Before the port: the original's seed (`prisma/seed.ts`) creates users with faker names and random passwords, so two runs
  never hold the same rows. The proof seeds both sides with its own SQL. Rule: `pre-port.04`.
- 2. Before the port: `lib/env.ts` turns features on when a variable is missing (`FEATURE_TEAM_WEBHOOK !== 'false'`) and payments on
  only when Stripe keys exist; `NEXT_PUBLIC_DARK_MODE` is read in the browser, so it is fixed at build time. Both sides get the same
  environment at build and at start. Rule: `pre-port.05`.
- 3. Before the port: the original runs Next.js 15.5.14 with React 18.3.1. The Next.js 15 upgrade guide says "The minimum versions of `react` and
  `react-dom` is now 19" (https://nextjs.org/docs/app/guides/upgrading/version-15), while `next@15.5.14`'s `peerDependencies` still accept `^18.2.0` (`npm view`), the range the
  original's Pages Router runs on; the move upgrades React too; every other library keeps its version. Written into the pass
  criteria (PREREG.md) and the guardrails of `SKILL.md`; it becomes a rule once the port shows what the upgrade touched.

## Turned into rules

<!-- The rule ids (as in mappings/ or checklists/) that these entries became, one per line: `routing.03: from entry 2`. -->

- pre-port.04: from entry 1
- pre-port.05: from entry 2

## Not turned into rules

- None yet.
