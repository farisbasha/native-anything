# Routing and layouts

Next.js App Router files to Expo Router files. Status column: **proven** = a state of the sample port ran through
`rwa web compare` shows it; **docs-only** = used by the port but nothing in the check measures it.

| Next.js | Expo Router | Why | Status |
|---|---|---|---|
| `app/(group)/page.tsx` (home) | `app/(group)/index.tsx` | `page.tsx` is `index.tsx`. Route groups in parentheses exist in both and do not add a URL segment. | proven (home) |
| `app/(browse)/[locale]/...` | no segment; `LocaleProvider` state | A locale in the URL has no meaning on a phone. Keep the message files, drop the segment. Web deep links with `/en/...` become links without it in the capture script. | proven (all states) |
| `article/[slug]/page.tsx` | `article/[slug].tsx`, `useLocalSearchParams<{ slug: string }>()` | A folder with one `page.tsx` becomes one file. Params come from the hook, not from props. | proven (article, article-in) |
| `profile/[username]/page.tsx` with `/profile/@alice` | `profile/[username].tsx`; strip the `@` | The original puts an `@` in the path and strips it in the page. Keep both, so web links keep working. | proven (profile) |
| `[...not_found]/page.tsx` and `not-found.tsx` | `[...not_found].tsx` inside the group | A catch-all inside the group draws the not-found page with the header and footer around it. | proven (not-found) |
| `layout.tsx` (providers, `<Header/>`, `<Footer/>`) | `app/_layout.tsx` (providers, `Stack`) and `app/(browse)/_layout.tsx` (header, `ScrollView`, footer around `<Slot/>`) | A web layout is one long document; a phone needs a scroll container. Put it in the group layout so every page scrolls with the same chrome. | proven |
| `searchParams` prop (`?tag=&feed=&page=`) | `useLocalSearchParams()` | Search params arrive as route params, all strings. Convert with `Number(page) \|\| 1` exactly as the page did. | proven (home-tag) |
| `<Link href={{ pathname, query }}>` (QueryLink) | `<Link href={{ pathname: '/', params }}>` | Same shape. Keep unknown params out of the object: `undefined` values are dropped. | proven (home-tag) |
| `redirect('/')` in a server page for a missing article | `router.replace('/')` after a failed fetch | A server redirect happens before any HTML; on a phone the screen exists first, so render nothing until the fetch answers. | docs-only (not measured) |
| `middleware.ts` (`withAuth`: `/editor`, `/settings` need a session) | `useRequireAuth(path)` hook in each protected screen: `router.replace('/login?callback=<path>')` | There is no request pipeline on a phone. Guard in the screen, or in a group layout if many screens share it. | proven (settings, editor logged in); the redirect itself is docs-only |
| `middleware.ts` (`withFeed`: a signed-in visitor is sent to `?feed=feed`) | an effect on the home screen once the session is known | Wait for the session check to finish (`currentUser === undefined`) before redirecting, or a signed-in user flashes the global feed. | proven (home-feed) |
| `useRouter`, `usePathname`, `useSearchParams` from `next/navigation` (and the next-intl wrappers in `navigation.ts`) | `useRouter`, `usePathname`, `useLocalSearchParams` from `expo-router` | `router.push` and `replace` exist in both. `useSearchParams` becomes `useLocalSearchParams`. The next-intl `createSharedPathnamesNavigation` wrapper is not needed. | proven |
| `next/link` `<Link>` wrapping a block of content | `<Link>` from `expo-router` wrapping `Text` | On Android a `Link` is a `Text`: put block content (a heading and a paragraph) inside it and the nested texts keep their own styles. | proven (home article previews) |

Evidence: [sample port](../../../examples/nextjs-realworld-expo) and the states in [proof](../proof/README.md).
