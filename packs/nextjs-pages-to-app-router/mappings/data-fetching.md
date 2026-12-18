---
when: phase=port|fix, mode=web
level: must
check: review
evidence: https://nextjs.org/docs/app/guides/migrating/app-router-migration
---
# Data fetching on the server

Upstream rules (**docs**) until the first application's proof confirms them.

| id | Pages Router | App Router | Why |
|---|---|---|---|
| data.01 | `getServerSideProps` returning `{ props }` | an `async` server `page.tsx` that computes the same values and passes them to the client component | "`getServerSideProps`, `getStaticProps` and `getInitialProps` have been replaced with a simpler API." |
| data.02 | `getServerSideProps({ req, query })` reading cookies, headers, the query | `cookies()`, `headers()` from `next/headers` (awaited), and the page's `params` and `searchParams` props (awaited in Next.js 15) | "The `app` directory exposes new read-only functions to retrieve request data." |
| data.03 | `getStaticProps` without data (only translations) | a plain server page; nothing to fetch | A page that only loaded translations needs no data function at all. |
| data.04 | `return { notFound: true }` | `notFound()` from `next/navigation`, before anything renders | The visitor must see the same 404 page and status. |
| data.05 | `return { redirect: { destination, permanent } }` | `redirect(destination)` or `permanentRedirect(destination)` | `permanent: true` is a 308, `false` a 307; keep the one the original used. |
| data.06 | `getServerSideProps` that reads the session (`getServerSession(req, res, opts)`) | `getServerSession(opts)` in the server page | NextAuth 4 reads the request through `next/headers` when it gets only the options. |
