# Snippets

Copy these into your port. The only code in this pack lives here and in `examples/`.

## Flow file for `rwa web capture` and the Android capture

Every state starts from a fresh page load. Actions are applied in order.

```json
{
  "start": "/",
  "states": [
    { "name": "home" },
    { "name": "daily", "actions": [{ "tap": "Daily practice 10 questions" }] }
  ]
}
```

`tap` matches a control by its accessible name (aria-label, else its text without `aria-hidden` parts). The
same names must exist in the port: the Android capture in `examples/shiyi-expo/gate` taps by the same string.

## Determinism for the port

[`examples/shiyi-expo/src/determinism.ts`](../examples/shiyi-expo/src/determinism.ts) mirrors the web driver:
frozen `Date`, seeded `Math.random`, and `reseed()` to call at each navigation. Install it in `index.ts` before
`registerRootComponent`, and keep it behind `EXPO_PUBLIC_RWA_SEED` and `EXPO_PUBLIC_RWA_NOW`.

## Seeded defects

[`examples/shiyi-expo/src/rwa-defects.ts`](../examples/shiyi-expo/src/rwa-defects.ts) and its uses in
`HomePage.tsx` show how to plant known defects behind `EXPO_PUBLIC_RWA_DEFECT` to test the check.
