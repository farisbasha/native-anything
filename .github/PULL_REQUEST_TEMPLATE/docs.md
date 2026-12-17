## Docs change

- [ ] `rwa docs check` is green (links, anchors, repo paths)
- [ ] Claims match a committed report; no "coming soon"
- [ ] Screenshots only from registered or owned sample apps
- [ ] English is the source; translations live under `docs/i18n/<lang>/` and name the source commit

<!-- rwa:contrib:checklist:start -->
`rwa pr ready` shows no TODO or FAIL line (paste its output above or below). It ran:

Translate a docs page (`translation`):
- [ ] `rwa docs check`

Add or fix a stack playbook (`stack`):
- [ ] `rwa docs check`
- [ ] `npm test -- stacks`

Fix or improve the docs (`docs`):
- [ ] `rwa docs check`
- [ ] `rwa agents sync --check`
- [ ] `rwa wanted --check`
<!-- rwa:contrib:checklist:end -->
