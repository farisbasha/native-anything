# Snippets

The only code in this pack besides `examples/`. Copy these into your port.

## Flow file for a hash-routed app

Every state starts from a fresh page load at its `start` path. Actions run in order. `tap` matches a control by accessible
name, `nth` picks among several with the same name (the sign-in link and the sign-in button).

```json
{
  "start": "/#/",
  "states": [
    { "name": "home" },
    { "name": "article", "start": "/#/article/sample-article" },
    {
      "name": "home-signed-in",
      "start": "/#/login",
      "actions": [
        { "type": { "selector": "input[aria-label=Email]", "text": "user@example.com" } },
        { "type": { "selector": "input[aria-label=Password]", "text": "secret-password" } },
        { "tap": "Sign in", "nth": 1 }
      ]
    }
  ]
}
```

## Capture and compare, both viewports

```bash
for device in galaxy-a22-5g desktop-1280; do
  npx rewrite-anything web capture ./vue-dist   --flow flow.json --device $device --out out/$device/vue
  npx rewrite-anything web capture ./vue-dist   --flow flow.json --device $device --out out/$device/vue-b
  npx rewrite-anything web capture ./react-dist --flow flow.json --device $device --out out/$device/react
  npx rewrite-anything web compare out/$device/vue out/$device/react --noise out/$device/vue,out/$device/vue-b
  npx rewrite-anything web compare out/$device/vue out/$device/react --pixel --device $device --diff-dir out/$device/diff
done
```

## Mock API

A 60-line Node server that serves fixtures is enough: [examples/conduit/mock-api/server.mjs](../examples/conduit/mock-api/server.mjs).
Point both builds at it with the build-time environment variable the app already reads (`VITE_API_HOST` for Vite apps).
