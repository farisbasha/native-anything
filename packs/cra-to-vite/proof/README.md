# Proof

One application so far: Koa-React-Notes (Create React App 3.4 with CRACO), pre-registered in [PREREG.md](PREREG.md) before the
port was written. The pack's status comes from the proof ledger (`rwa ledger show cra-to-vite`), written only by the hosted run on
`main`. No result yet: the port and its runs come next.

## Not covered

From the pre-registration:

- the dev server (hot reload; the original has no proxy) and the tests (run under Vitest and logged separately);
- the service worker files react-scripts 3 writes (nothing registers them), the favicon, manifest and document title;
- Google Analytics (off), the forgot-password request body (`REACT_APP_URL`), the refresh-token path;
- the toasts' auto-close, the pixels below the first screen (structure only there), hover and focus;
- Storybook, the lint steps of the original's build script, the real API, other browsers, dark mode.
