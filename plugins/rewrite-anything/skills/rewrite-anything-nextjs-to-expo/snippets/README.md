# Snippets

Copy these into your port. The only code in this pack lives here and in `examples/`.

## Flow file with login

`rwa web capture` runs the actions of a state in order, from a fresh page load. A logged-in state types the
credentials into the real form, taps the submit control and waits:

```json
{
  "start": "/en",
  "states": [
    { "name": "home" },
    { "name": "article", "actions": [{ "goto": "/en/article/why-types-help" }] },
    { "name": "home-feed", "actions": [
      { "goto": "/en/login" },
      { "type": { "selector": "input[name=email]", "text": "bob@example.com" } },
      { "type": { "selector": "input[name=password]", "text": "secret123" } },
      { "tap": "Sign in", "nth": 1 },
      { "wait": 2500 },
      { "goto": "/en" }
    ] }
  ]
}
```

`tap` matches a control by its accessible name; `nth` picks among several with the same name (the header link and the
submit button both say "Sign in"). If the original's sign-in redirects to a host the capture browser cannot resolve
(a `NEXTAUTH_URL` that is not the address you open), the page lands on an error page after the tap; the session
cookie is already set, so a `goto` right after it shows the logged-in state.

## Android capture

[`examples/nextjs-realworld-expo/gate/capture-android.mjs`](../../../examples/nextjs-realworld-expo/gate/capture-android.mjs)
runs the same flow on a phone (Expo Go, adb, uiautomator). `goto` becomes an Expo Router deep link, `type` finds the
field by its accessible name, and the launch link carries `?rwa_reset=1` so every state starts logged out.

## Determinism for the port

[`examples/nextjs-realworld-expo/src/determinism.ts`](../../../examples/nextjs-realworld-expo/src/determinism.ts) freezes
`Date` like the web driver does (`EXPO_PUBLIC_RWA_NOW`). The Conduit pages draw no random numbers; if yours do, copy the
seeded `Math.random` from [`packs/react-web-to-expo/examples/shiyi-expo/src/determinism.ts`](../../react-web-to-expo/examples/shiyi-expo/src/determinism.ts).
