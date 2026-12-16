## Django to Express (rewrite-anything pack `django-to-express`)

Paste this block into your project's `AGENTS.md` / `CLAUDE.md` / Cursor rules / Codex instructions.

- Method: follow `packs/django-to-express/SKILL.md`. Read `mappings/validation-pydantic.md`,
  `auth-jwt-ninja.md` and `errors-and-serialisation.md` before the first endpoint.
- Port ONE route group at a time. It is done when `rwa parity api` shows no counted finding for it, or each
  remaining difference is a waiver with a reason.
- Do not edit the original Django app. It is the reference.
- Send the failing requests to the original first (no body, bad JSON, wrong type, bad token). Copy what it
  answers, HTML 404 and 500 pages included.
- Fix the new service from `findings.json` (`nextActions` first). Copy quirks before you improve anything.
- Keep Django's table names; map every logical table in the config so retention and values are compared.
- Never run the replay against production.
