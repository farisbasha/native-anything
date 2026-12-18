---
when: phase=port|fix, mode=web
level: must
check: review
evidence: https://nextjs.org/docs/app/guides/migrating/app-router-migration
---
# next/router to next/navigation

Upstream rules (**docs**) until the first application's proof confirms them.

| id | Pages Router | App Router | Why |
|---|---|---|---|
| nav.01 | `useRouter()` from `next/router` | `useRouter()` from `next/navigation` in a client component | "The `useRouter` hook imported from `next/router` is not supported in the `app` directory." |
| nav.02 | `router.query.slug` (a dynamic segment) | `useParams().slug` | "Search parameters and dynamic route parameters are now separate. Use the `useSearchParams` and `useParams` hooks instead." |
| nav.03 | `router.query.newTeam` (a search parameter) | `useSearchParams().get('newTeam')` | Same quote; the value is a string or `null`, never an array. |
| nav.04 | `router.isReady` before reading the query | read the hooks directly | "`isReady` has been removed because it is no longer necessary." |
| nav.05 | `router.asPath`, `router.pathname` | `usePathname()` (plus `useSearchParams()` when the query mattered) | "`asPath` has been removed"; "The new `useRouter` does not return the `pathname` string." |
| nav.06 | `router.locale`, `locales`, `defaultLocale` | the locale from your own i18n set-up | "built-in i18n Next.js features are no longer necessary in the `app` directory." |
| nav.07 | `await router.push(x)` | `router.push(x)` (returns nothing) | "`router.push()` and `router.replace()` no longer return a Promise." |
