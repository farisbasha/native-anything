## Adapter: driver / profile / comparator / API adapter

- [ ] It lives where the contributing guide says, and needed no edit to core files beyond the registration line
- [ ] A template and a contributor note ("how to add another one") are included or updated
- [ ] A test runs in one command locally: `npm test`
- [ ] Every external call has a timeout; it restores device or database state; no network calls beyond those documented
- [ ] A new runtime dependency has a reason here and a core maintainer's approval

Fixture or reference it was tested against:

<!-- rwa:contrib:checklist:start -->
`rwa pr ready` shows no TODO or FAIL line (paste its output above or below). It ran:

Add or fix a stack detector (`detector`):
- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm test`
- [ ] `UPDATE_DETECT_DOC=1 npm test -- detect`

Add an API importer, database adapter or sink (`adapter`):
- [ ] `rwa conformance <kind> -- <command>`
- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm test`
<!-- rwa:contrib:checklist:end -->
