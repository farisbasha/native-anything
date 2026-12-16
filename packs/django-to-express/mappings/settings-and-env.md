# Settings and environment

`config/settings.py` is the only place the service reads its configuration. Move each setting to one
`config.ts` that reads `process.env`, and keep the names Django used.

| Source | Target | Why |
|---|---|---|
| `DATABASE_URL` (PostgreSQL form, parsed with `urlparse`) | `DATABASE_URL` passed to Knex `connection` | Same variable, same value. SQLite forms (`:memory:`, `file:`) are DEBUG only: do not port. |
| `SECRET_KEY` | `JWT_SECRET` | jwt-ninja signs with it. Keep the old value to keep old tokens valid. |
| `JWT_*` settings and variables read by jwt-ninja | `JWT_ACCESS_TOKEN_EXPIRE_SECONDS`, `JWT_SESSION_EXPIRE_SECONDS` | Use the names jwt-ninja reads. Check the live expiry with a decoded token. |
| `DEBUG`, `ALLOWED_HOSTS` | Not needed | Express has no host check. Add one in front (proxy) if OLD enforced it. |
| `PASSWORD_HASHERS`, `AUTH_PASSWORD_VALIDATORS` | Default PBKDF2 only; validators are not applied by the sample | The sample never calls `validate_password`. Do not add the rules. |
| `TIME_ZONE = "UTC"`, `USE_TZ = True` | Store and print UTC | The JSON dates are UTC with `Z`. |
| `MIDDLEWARE` list | Read each entry once and decide | Security, CSRF and clickjacking middleware do nothing for a JSON API without cookies. Cors needs a decision (see `routing-and-ninja.md`). |
| `EMAIL_HOST`, `EMAIL_PORT`, `DEFAULT_FROM_EMAIL`, `WEBHOOK_URL` (fixture patch) | `MAIL_HOST`, `MAIL_PORT`, `MAIL_FROM`, `WEBHOOK_URL` | The rig points them at the sinks `rwa parity api` opens. |
| `runserver` (the Dockerfile `CMD`) | `node dist/src/start.js` | `runserver --noreload` is single-process threaded. Do not read timing differences into the report. |

## Calibrated

Evidence: [config.ts](../../../examples/api-django-express/express/src/config.ts) and
[docker-compose.yml](../../../examples/api-django-express/rig/docker-compose.yml).
