---
when: phase=scaffold|port|fix, mode=app
level: should
check: review
evidence: packs/react-web-to-expo/examples/shiyi-expo/src/determinism.ts
---
# Same data on both sides

A structural compare of a page that shows random or dated content fails for the wrong reason unless
both sides draw the same content.

| id | Web original | Expo port | Why |
|---|---|---|---|
| determinism.01 | `Date` frozen by the web driver (default 2026-03-02T09:00Z, UTC) | `installDeterminism()` (`snippets/determinism.ts`) before the first screen is imported, enabled by `EXPO_PUBLIC_RWA_NOW` | Dates on screen change every day otherwise. Real builds leave the variable unset. |
| determinism.02 | `Math.random` seeded (mulberry32) by the web driver | Same generator from `EXPO_PUBLIC_RWA_SEED`, restarted by `reseed()` at every navigation | React draws two random numbers while mounting (instance keys), which moved the web sequence by two. The driver restarts the sequence after load; the port restarts it at each navigation, so the first draw made by app code is draw number one on both sides. |
| determinism.03 | `localStorage` empty on a fresh Chrome profile | `EXPO_PUBLIC_RWA_FRESH=1` clears AsyncStorage at start | Without it, answers saved by a previous capture change the next screen. |
| determinism.04 | Animations off (injected CSS, reduced motion) | None needed for the screens tested | Check screens with entrance animations separately. |
| determinism.05 | Vite `dist/` served from a static server | Metro restarted after every edit when it runs with `CI=1` | `CI=1` turns file watching off, so Metro serves the old bundle and the capture shows stale code. |
| determinism.06 | Every state starts from an empty `localStorage` | In your own debug build the capture script clears the app's data before every state (`pm clear`). In Expo Go it does **not**: have the port clear its own storage at start in the gate build (`determinism.03`). Show nothing that depends on storage before it has loaded | States never build on each other. A list filled by one state would otherwise be there in the next one and in the second capture. |
| determinism.07 | `toLocaleDateString()`, `Intl.NumberFormat` in the driver's locale (`en-US`) and zone (UTC) | Check the string against the web tree. When it can differ, format it by hand from the UTC parts | Hermes uses the phone's locale data and zone. The day can be off by one in another zone. |
| determinism.08 | `crypto.randomUUID()`, `Date.now()` as an id | Any unique id | Ids are not drawn. `crypto.randomUUID` does not exist in Hermes: use a counter or `expo-crypto`. |
| determinism.09 | A timeout of up to 5 s that changes the screen (a toast removed after 3.2 s, a flash message): the web capture waits for it after every load and action (`TIMER_WAIT_MS` in the web driver) | Port the timeout with its delay from the source, nothing else: the Android capture is taken at least 6.5 s after the state's last action or launch | Native capture needs seconds to settle, so it never sees what lives shorter; both sides now capture after it, and such transient UI is not compared. Never lengthen or remove a timeout to get it captured. Tenth sample: the welcome toast (3200 ms in `toast.jsx`) was on 10 web captures and on none of the port's. `setInterval` and longer timeouts are not waited for: a screen that changes on them differs between the sides. |

Seed hooks like `reseed()` are test-build code. Keep them behind the environment variables and out of release builds.
