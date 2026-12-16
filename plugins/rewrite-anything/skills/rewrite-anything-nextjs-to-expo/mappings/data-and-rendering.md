---
when: phase=port|fix, mode=app, area=data|lists
level: should
check: review
evidence: examples/nextjs-realworld-expo/src/api.ts
---
# Server components, data fetching and rendering

The big difference: a Next.js page is an async server function that reads the database and sends HTML. An Expo
screen only runs on the phone, so every server-side read needs an HTTP endpoint, and every page needs a loading state.

| id | Next.js | Expo | Why | Status |
|---|---|---|---|---|
| data.01 | Server component that awaits Prisma (`getArticles`, `getArticle`, `getUserProfile`, `getCurrentUser`, `PopularTags`) | Client component: `useEffect` + `fetch` to a read endpoint (`/api/data/articles`, `/api/data/articles/:slug`, `/api/data/profiles/:username`, `/api/data/me`, `/api/data/tags`) | The functions in `src/actions/*.ts` had no HTTP route, so the extraction step added read routes under `/api/data/*` with the same Prisma calls. Do this step first; it is the real cost of the migration. | proven (every data state) |
| data.02 | `await getTranslations()` (server) / `useTranslations()` (client) | one `useTranslations(ns)` hook over the same `messages/*.json` | next-intl has no React Native build for the server API. A 20-line provider covers `t('key')`, namespaces and dates. | proven |
| data.03 | `useFormatter().dateTime(date, { month: 'long' ... })` | a small formatter on `getUTC*` and a month list | `Intl.DateTimeFormat` options differ between Hermes builds. Format in UTC: the web test run pins the zone to UTC too. | proven (article dates) |
| data.04 | `export const dynamic = 'force-dynamic'`, `revalidate`, `revalidatePath` (the API routes call it after favouriting) | nothing: every screen mount fetches again | No server cache on the phone side. If you need one, use a query library (TanStack Query) and invalidate by key. Not used here. | docs-only |
| data.05 | `Suspense` / streaming RSC | `null` until the data arrives (`if (!data) return null`) | The original sends complete HTML; a blank first frame is what the capture waits through. Use a skeleton in a real app. | docs-only (streaming not measured) |
| data.06 | `loading.tsx`, `error.tsx` | not present in the original; failures show an empty list | `catch` the fetch and set an empty result instead of leaving the screen blank forever. | docs-only |
| data.07 | `next/image` `<Image src alt width height>` | `Image` from `expo-image`, `source={{ uri }}`, same width and height, `accessibilityLabel={alt}` | `alt` is the accessible name the check reads. An empty `src` (the seed users have no avatar) draws nothing on both sides but keeps the box. | proven (avatars in previews, article, comments) |
| data.08 | `marked.parse(body)` then `dangerouslySetInnerHTML` | `marked.lexer(body)` and a small renderer to `Text` and `View` | React Native has no HTML. The same `marked` runs on the phone; draw paragraphs, headings, lists, code, quotes, emphasis, links. Raw HTML in an article is not supported. | proven (article body: paragraph and bold) |
| data.09 | `generateMetadata`, `metadata`, `<html lang>` | dropped | SEO and the document title have no phone equivalent. Use `Stack.Screen options={{ title }}` if a header is wanted. | dropped |
| data.10 | Fonts (`@import` of Google fonts in a global stylesheet) | system fonts | See [styling.md](styling.md). | proven |
| data.11 | `sharp` (image optimisation) | `expo-image` caching | Not needed on the phone. | docs-only |

Evidence: [sample port](../../../examples/nextjs-realworld-expo) (`src/api.ts`, `src/i18n/index.tsx`, `src/markdown.tsx`),
the read routes in the Express extraction, and the states in [proof](../proof/README.md).
