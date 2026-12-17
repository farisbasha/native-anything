# nextjs-realworld-expo

An Expo Router (SDK 58) port of the front end of [likui628/next-fullstack-realworld-app](https://github.com/likui628/next-fullstack-realworld-app)
(MIT, pinned at `896dad6`), a Next.js 14 App Router implementation of the RealWorld "Conduit" blog. It is the
sample for the pack [`nextjs-to-expo`](../../packs/nextjs-to-expo) and talks to the Express API of
[`examples/api-nextjs-api-to-express`](https://github.com/farisbasha/rewrite-anything/tree/main/examples/api-nextjs-api-to-express)
(the back end of the same app, extracted), so the whole original is covered: a Next.js server became an API server,
and its pages became a phone app.

Experimental. Read [MAPPING.md](MAPPING.md) for what went where, what was dropped and why, and
[`packs/nextjs-to-expo/proof`](../../packs/nextjs-to-expo/proof/README.md) for what was measured.

## Screens

| Route (Expo Router) | Original (Next.js) | Notes |
|---|---|---|
| `app/(browse)/index.tsx` | `(home)/page.tsx` | global feed, your feed, tag filter, popular tags, pagination |
| `app/(browse)/article/[slug].tsx` | `article/[slug]/page.tsx` | markdown body, comments, favourite, follow, edit and delete for the author |
| `app/(browse)/login.tsx`, `register.tsx` | `login/page.tsx`, `register/page.tsx` | |
| `app/(browse)/settings.tsx` | `settings/page.tsx` | sign out is part of this screen |
| `app/(browse)/editor/index.tsx`, `editor/[slug].tsx` | `editor/page.tsx`, `editor/[slug]/page.tsx` | create and edit |
| `app/(browse)/profile/[username].tsx` | `profile/[username]/page.tsx` | my articles, favourited |
| `app/(browse)/[...not_found].tsx` | `[...not_found]/page.tsx` | |

## Run it

You need the Express API running (see its README: `rig/rig.sh up`) and Node 20+.

```sh
npm install --legacy-peer-deps      # expo-router 58 peers on react-dom 19.3.1; React Native does not use react-dom
EXPO_PUBLIC_API_URL=http://<host>:18092 npx expo start
```

Open it in Expo Go (SDK 58) on a phone. On an Android phone attached to your computer, `adb reverse tcp:18092 tcp:18092`
and `http://127.0.0.1:18092` works as the API URL.

Sign in with the demo users of the seed (`alice@example.com`, `bob@example.com`, `carol@example.com`, password `secret123`).

## Reproduce the check

1. Seed both databases identically (`rig/rig.sh reset old|new` then `seed old|new` in the Express example).
2. Capture the original in headless Chrome at the phone size: `rwa web capture http://127.0.0.1:18091 --flow flows/flow.json --out web-a`.
3. Start Metro with `gate/metro.sh` (test build: frozen clock, no transitions, logged out at every launch), then
   `ANDROID_SERIAL=<serial> node gate/capture-android.mjs flows/flow.json and-a`.
4. `rwa web compare web-a and-a --noise web-a,web-b --noise and-a,and-b`.

`gate/` is example tooling, not engine code. Licence of the original code: [LICENSE-original](LICENSE-original).
