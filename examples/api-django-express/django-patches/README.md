# Fixture patch for the Django Ninja app

`0001-side-effects.patch` applies to [c4ffein/realworld-django-ninja](https://github.com/c4ffein/realworld-django-ninja)
at commit `33b88f1` (MIT). The original app sends no mail and calls no webhook, so there was nothing for the
SMTP and HTTP sinks to catch, and it deletes comments for good. The patch adds the smallest behaviour that
exercises the sinks and the retention check:

| Change | Django feature | What it does |
|---|---|---|
| `helpers/effects.py`, `author_followed` | `django.core.mail.send_mail` over SMTP | follow (first time only): mail to the followed author |
| `helpers/effects.py`, `comment_posted` | same | new comment: mail to the article author, none for their own comment |
| `helpers/effects.py`, `article_published` | `urllib.request` | article created: POST `{event, slug, title, author}` to `WEBHOOK_URL` |
| `Comment.deleted_at`, `LiveCommentManager`, `delete()` override, migration `0002` | model manager, soft delete | a deleted comment stays in the table and drops out of normal queries |
| `EMAIL_HOST`, `EMAIL_PORT`, `DEFAULT_FROM_EMAIL`, `WEBHOOK_URL` in `config/settings.py` | settings from the environment | where the mail and the webhook go |

The effects run inside the request, so a failure (SMTP down, webhook answers 500) is a 500 for the caller.
The Express port does the same.

Apply it to a checkout of the pinned commit:

```bash
git clone https://github.com/c4ffein/realworld-django-ninja src/django-ninja
cd src/django-ninja && git checkout 33b88f1 && git apply ../../django-patches/0001-side-effects.patch
```

The rig does this for you (`rig/rig.sh fetch`). Mail goes to `MAIL_HOST`/`MAIL_PORT`, the webhook to
`WEBHOOK_URL`; the rig sets them from the sinks that `rwa parity api` opens (`RWA_SMTP_HOST`, `RWA_SMTP_PORT`,
`RWA_HTTP_SINK_URL`).

Article deletion still removes its comments for good (Django's delete collector deletes the dependent rows
with plain SQL, it does not call `Comment.delete()`). That is OLD behaviour and the port keeps it.
