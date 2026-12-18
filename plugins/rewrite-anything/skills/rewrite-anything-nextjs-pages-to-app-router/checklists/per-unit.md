---
when: phase=port|fix, mode=api
level: should
check: review
evidence: https://nextjs.org/docs/app/guides/migrating/app-router-migration
---
# Per unit

- per-unit.01 Read the original unit and everything it calls.
- per-unit.02 Port the logic (formatters, derived values), not only the look.
- per-unit.03 Run the check for this unit and fix one cause per iteration.
- per-unit.04 Note every rule you used in `MAPPING.md`.
- per-unit.05 For each page: list what its `getServerSideProps` or `getStaticProps` returned (props, `redirect`, `notFound`) and reproduce each result in the server `page.tsx` (`data.01`, `data.04`, `data.05`).
- per-unit.06 For each component that imports `next/router`: split `query` into `useParams` and `useSearchParams` (`nav.02`, `nav.03`).
- per-unit.07 For each API route: one exported function per method of its `req.method` switch, and the switch's default answer for every other method (`api.01`).
