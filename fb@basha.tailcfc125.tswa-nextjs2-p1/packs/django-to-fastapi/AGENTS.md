## Django to FastAPI (rewrite-anything pack `django-to-fastapi`)

Paste this block into your project's `AGENTS.md` / `CLAUDE.md` / Cursor rules / Codex instructions.

- Method: follow `packs/django-to-fastapi/SKILL.md`.
- Run `rwa doctor` first.
- Keep the pydantic schemas of the original and Django's table names; port ONE route group at a time.
- A group is done when `rwa prove api` shows no finding for it and its database rows match.
- Do not edit the original; it is the reference. Never waive a difference you do not understand.
- Send the failing requests to the original first (no body, bad JSON, wrong type, bad token) and copy what it answers,
  HTML 404 and 500 pages included.
- Read `mappings/validation.md`, `auth.md` and `routing.md` before the first endpoint.
