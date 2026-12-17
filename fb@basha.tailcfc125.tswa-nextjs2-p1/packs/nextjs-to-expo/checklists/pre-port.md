---
when: phase=plan|scaffold, mode=app
level: should
check: review
evidence: packs/nextjs-to-expo/proof/README.md
---
# Pre-port checklist

- pre-port.01 `rwa doctor` shows no FAIL lines.
- pre-port.02 Every data read and write of the pages in scope is reachable over HTTP (an API, or route handlers). Server
      components and server actions are listed with the endpoint that replaces each one.
- pre-port.03 The original runs against a database you can reset and seed, and the port's API runs against a second one
      with the same rows.
- pre-port.04 You opened the original in the capture browser and checked which of its stylesheets and fonts really load.
- pre-port.05 The states are written down as a flow file; each starts from a fresh page load, and login states log in with
      typed credentials, not a stored cookie.
- pre-port.06 The device profile matches the phone you will capture on (width in dp, status and navigation bars).
- pre-port.07 You wrote down what you drop (i18n locales, SEO metadata, SSR) and why, in `MAPPING.md`.
- pre-port.08 Reset and seed both databases from the same rows before every capture, and freeze the clock in the port (`examples/nextjs-realworld-expo/src/determinism.ts`; the web driver does it for the original).
