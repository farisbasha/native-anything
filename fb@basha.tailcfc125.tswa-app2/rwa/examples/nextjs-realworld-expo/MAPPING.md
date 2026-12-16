# MAPPING: Next.js (App Router) to Expo Router

Original: `likui628/next-fullstack-realworld-app` at `896dad6` (Next.js 14.0.3, next-auth 4, next-intl 3, Prisma, marked).
Port: this folder (Expo SDK 58, Expo Router 58, React Native 0.88). Every row says what the check showed:
**proven** = a state of the capture and compare run shows it, **docs-only** = the port does it, nothing measured it,
**dropped** = not ported, with the reason. Numbers and states: [proof](../../packs/nextjs-to-expo/proof/README.md).

## Files

| Original (`src/`) | Port | Notes | Status |
|---|---|---|---|
| `app/layout.tsx`, `app/(browse)/[locale]/layout.tsx` | `app/_layout.tsx` (providers, `Stack`), `app/(browse)/_layout.tsx` (header, `ScrollView`, `Slot`, footer) | A web page is one document that scrolls; here the group layout is the scroll container. | proven |
| `(home)/page.tsx`, `FeedToggle`, `ArticleList`, `PopularTags` | `app/(browse)/index.tsx` | Three server components became one client screen with two fetches. | proven (home, home-tag, home-feed) |
| `article/[slug]/page.tsx`, `_components/*` | `app/(browse)/article/[slug].tsx` | Banner, meta (twice, as in the original), body, tags, comments. | proven (article, article-in) |
| `login/page.tsx`, `register/page.tsx`, `SignForm.tsx` | `login.tsx`, `register.tsx`, `src/components/SignForm.tsx` | `signIn()` of next-auth became the csrf + callback calls in `src/api.ts`. | proven (login, register, login-filled, logged-in states) |
| `settings/page.tsx`, `SettingForm.tsx`, `SignOutButton.tsx` | `settings.tsx` | Sign out deletes the stored token. | proven (settings) |
| `editor/page.tsx`, `editor/[slug]/page.tsx`, `EditorForm.tsx` | `editor/index.tsx`, `editor/[slug].tsx`, `src/components/EditorForm.tsx` | Enter in the tag field is the keyboard's "done". | proven (editor); editing an article is docs-only |
| `profile/[username]/page.tsx`, `ProfileTab.tsx` | `profile/[username].tsx` | `@` in the path is stripped as in the original. | proven (profile) |
| `[...not_found]/page.tsx`, `NotFound.tsx`, `BackHome.tsx` | `[...not_found].tsx` | Uses the two rules of the app's own `global.css`. | proven (not-found) |
| `middleware.ts`, `withAuth.ts`, `withFeed.ts` | `useRequireAuth` in `src/auth.tsx`, an effect in `index.tsx` | No request pipeline on a phone: guard in the screen. | proven (home-feed, settings, editor); the redirect to /login is docs-only |
| `libs/auth.ts`, `AuthProvider.tsx`, `UserProvider.tsx` | `src/auth.tsx`, `src/api.ts` | The provider restores the token and asks `GET /api/data/me`. | proven |
| `actions/*.ts`, `PopularTags` (Prisma in server components) | `/api/data/*` routes in the Express API, called from `src/api.ts` | The one real cost of the migration. | proven |
| `utils/fetch.ts` | `src/api.ts` | Base URL `EXPO_PUBLIC_API_URL`; `credentials: 'omit'` and a manual `Cookie` header. | proven |
| `messages/en.json`, `zh.json`, `navigation.ts`, `i18n.ts`, `LocaleSelector.tsx` | `src/i18n/*` | Same message files, a 20-line provider; the locale lives in state, not in the URL. English is the default. | proven (en); zh docs-only |
| `utils/dateTime.ts` (`useFormatter`) | `useFormatDateTime` in `src/i18n/index.tsx` | UTC, long month, no `Intl` dependence. | proven |
| `ArticleBody.tsx` (`marked` + `dangerouslySetInnerHTML`) | `src/markdown.tsx` (`marked.lexer` + `Text`/`View`) | Raw HTML in an article is not rendered. | proven (one paragraph with bold) |
| `app/global.css`, `style.css`, `tailwind.config.ts` | `src/html.tsx` | See "CSS" below. | proven |
| `next/image` | `expo-image` (real avatars), a drawn box for an empty `src` | See "Images". | proven |
| `next/link`, `next/navigation`, `@/navigation` | `Link`, `useRouter`, `useLocalSearchParams` of `expo-router` | | proven |
| `FavoriteButton`, `FollowButton`, `FollowProvider`, `ArticleProvider` | `Article.tsx`, `FollowButton.tsx`, local state | The context providers held one value each; local state does the same here. | proven (rendering); the tap behaviour is docs-only |

## CSS: port what is drawn

The original imports `//demo.productionready.io/main.css` (the Conduit theme) from its `global.css`. That host answers
404, so the original draws with the browser's default styles, plus the app's own two small rules (`.not-found-container`,
`.back-home-btn`, `.mr-1`). The first compare run of this port used Conduit-like styling from the class names; every
finding was a difference from what the browser really draws. The port therefore reproduces the browser defaults:

| Browser default | Port |
|---|---|
| `font-family: serif` (Times New Roman, 16 px, line 22) | `fontFamily: 'serif'`, `fontSize: 16`, `lineHeight: 22`; the capture browser is pointed at the phone's own Noto Serif (see the proof) |
| `<a>`: blue, underlined | `A` in `src/html.tsx`: a `Pressable` with `accessibilityRole="link"` around a blue underlined `Text`; a card link passes the colour down to its texts through context |
| `<h1>` 2em bold, `<h4>` 1em bold, margins 0.67em | `H1`, `H2`, `H4`; margins are given at the call site |
| Margin collapsing between blocks | Not in React Native. Each gap in the port is `max(bottom margin, top margin)`, read from the original's computed layout |
| `<ul>` disc markers, 40 px padding, 16 px margins | `Ul`/`Li`: a drawn dot (no text glyph), `paddingLeft: 40`; an empty `<li>` still takes a 22 dp line |
| `<fieldset>` 2 px groove border | `Fieldset` (a bordered `View`; boxes are not in the Android tree, only the fields inside) |
| `<input>` 199 x 21, `<textarea>` 170 x 126 / 51, monospace | `Field`, with the same sizes |
| `<button>` 21 dp high, in a 24 dp line | `Btn` in a `ButtonLine` |
| `<select>` 66 x 33 | a pressable with no name (its options are not text in the web tree) |

Ionicons (`<i class="ion-heart">`) are glyphs from an icon font drawn by a pseudo element, so they are not text in the
element tree; the port keeps only their width (`Icon`) and draws no glyph. That is a visual difference the structural
check cannot see.

## Images

`next/image` with `src=""` (the seed users have no avatar) makes Chrome draw a broken image: a 16 px icon and the alt
text on one line. The port draws an equally sized empty box and keeps the alt text out of the accessibility tree (the
web driver's tree also leaves an image's alt out of the name of the link around it). Real avatars use `expo-image`
at 26 x 26 (docs-only: the sample has none).

## Authentication

NextAuth v4 credentials with JWT sessions. The Express API keeps the NextAuth wire format, so the phone uses the same
calls as the browser: `GET /api/auth/csrf` (token and csrf cookie), then `POST /api/auth/callback/credentials` (form body,
`json=true`), which sets `next-auth.session-token`. React Native has no dependable cookie jar, so `src/api.ts` keeps the csrf
cookie for that one call, reads `set-cookie` of the answer, stores the token in `expo-secure-store` and sends it as a `Cookie`
header with `credentials: 'omit'`. A token issued by the original is accepted by the API and the other way round.
Chosen over a bearer-token endpoint because it needs no change to the API.

Test hook (not for release builds): with `EXPO_PUBLIC_RWA_FRESH=1` a launch link ending in `?rwa_reset=1` clears the stored
session, so each captured state starts logged out.

## Dropped, with the reason

| Dropped | Reason |
|---|---|
| `[locale]` URL segment, locale redirects of the middleware | A phone app has no URL bar. The locale is state. |
| `generateMetadata`, `metadata`, `<html lang>` | Title and SEO have no phone equivalent. |
| Chinese messages on screen | The files ship (`src/i18n/zh.json`) and the locale picker works, but no state of the check shows them. |
| `window.confirm` on delete | `Alert.alert`, behaviour only. |
| `revalidatePath` calls in the API | Each screen fetches again on mount. |
| Ionicons glyphs | Width kept, glyph not drawn. |
| Tailwind | Configured in the original, no class of it is used by any page. |
| Server-side rendering, streaming | Nothing to port: the screen draws after its fetch (`null` until then). |
| Comments, favourite, follow, register on the original side of the rig | The original calls the API with a base URL from `NEXT_PUBLIC_API_URL`, inlined at build time. The repo's `.env.docker` sets `/api`; the rig builds without it, so its client-side calls go to `/articles/...` and `/users` (HTML, not JSON) and fail. No compared state depends on them (the `article-in` state uses an article without comments); behaviour was exercised against the Express API directly. The port always calls `/api/...`. |

## Learned rules (with the run that showed each)

See the table of findings in [proof](../../packs/nextjs-to-expo/proof/README.md).
