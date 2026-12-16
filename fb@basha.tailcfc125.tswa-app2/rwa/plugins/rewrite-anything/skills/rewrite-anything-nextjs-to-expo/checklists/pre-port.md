# Pre-port checklist

- [ ] `rwa doctor` shows no FAIL lines.
- [ ] Every data read and write of the pages in scope is reachable over HTTP (an API, or route handlers). Server
      components and server actions are listed with the endpoint that replaces each one.
- [ ] The original runs against a database you can reset and seed, and the port's API runs against a second one
      with the same rows.
- [ ] You opened the original in the capture browser and checked which of its stylesheets and fonts really load.
- [ ] The states are written down as a flow file; each starts from a fresh page load, and login states log in with
      typed credentials, not a stored cookie.
- [ ] The device profile matches the phone you will capture on (width in dp, status and navigation bars).
- [ ] You wrote down what you drop (i18n locales, SEO metadata, SSR) and why, in `MAPPING.md`.
