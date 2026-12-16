---
when: phase=port|fix, mode=app, area=forms|auth
level: should
check: review
evidence: examples/nextjs-realworld-expo/src/auth.tsx
---
# Forms, server actions and authentication

| id | Next.js | Expo | Why | Status |
|---|---|---|---|---|
| forms.01 | `<form onSubmit>` with `<input value onChange>` | `TextInput value onChangeText` and a `Pressable` that calls the handler | There is no form element and no Enter-submits. Keep one state object per form like the original. | proven (login-filled) |
| forms.02 | `<input type="password">` | `secureTextEntry` | The check reads a masked field as bullets on Android and as the real text on the web, so a filled password field differs in text by design. | proven (see proof: login-filled) |
| forms.03 | `<input name="email">`, `placeholder` | `TextInput placeholder`, same words | The placeholder is the accessible name of an empty field on both sides. `testID` is only for your own tests. | proven |
| forms.04 | Enter in the tag input adds a tag | `returnKeyType="done"` and `onSubmitEditing` | The soft keyboard has no Enter key; "done" is the same event. | docs-only |
| forms.05 | `<button>` text | `Pressable accessibilityRole="button" accessibilityLabel={title}` | The check taps and matches by accessible name. Without a label React Native joins child texts with ", ". | proven |
| forms.06 | `window.confirm('Are you sure ...')` | `Alert.alert` | There is no `window` in React Native. | docs-only |
| forms.07 | Route handlers `app/api/*` called with `fetchWrapper` | the same endpoints, called by `src/api.ts` with `fetch` | The API is unchanged; only the base URL (`EXPO_PUBLIC_API_URL`) and the way credentials travel differ. | proven (logged-in states) |
| forms.08 | Server actions (`'use server'`) | not used by this app | If yours has some, move each to a route handler first, then call it like any other endpoint. | docs-only |
| forms.09 | `signIn('credentials', ...)` (`next-auth/react`) | `GET /api/auth/csrf` then `POST /api/auth/callback/credentials` (form body with `csrfToken`, `email`, `password`, `json=true`) | These are the two calls the browser makes. React Native's `fetch` does not keep cookies between calls reliably, so the sample passes the csrf cookie by hand and reads `set-cookie` of the answer. | proven (home-feed, article-in, settings, editor) |
| forms.10 | `next-auth.session-token` cookie (httpOnly JWE) | the same token string in `expo-secure-store`, sent as a `Cookie` header with `credentials: 'omit'` | Keeping the NextAuth wire format means the Express API accepts it unchanged and old cookies stay valid. A mobile-only app could use a bearer token instead; that needs an API change. | proven |
| forms.11 | `getServerSession`, `getToken` in server code | `GET /api/data/me` | The phone cannot decode the session (the key is a server secret); it asks the server who it is. | proven |
| forms.12 | `signOut()` | delete the stored token | The sample does not call `/api/auth/signout`: the JWT is stateless, so deleting it is a sign-out on the phone. | docs-only |
| forms.13 | Test hook: every launch is logged out | deep link `?rwa_reset=1` read by test builds only | The capture needs a known start. Never ship this. | proven |

Evidence: [sample port](../../../examples/nextjs-realworld-expo) (`src/api.ts`, `src/auth.tsx`, `src/components/SignForm.tsx`)
and [proof](../proof/README.md).
