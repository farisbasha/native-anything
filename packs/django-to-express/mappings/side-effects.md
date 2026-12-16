# Signals, mail and queues

The sample app has none of these. Django's `signals`, `django.core.mail` and a task queue are absent from
`c4ffein/realworld-django-ninja`, so there is nothing to port as it stands. To test the sinks, the example
adds a small fixture patch: `helpers/effects.py` calls `send_mail` and `urllib` from the three handlers (see
[django-patches/README.md](../../../examples/api-django-express/django-patches/README.md)). The rows below cover
the patched behaviour and the Django features you will meet in other apps.

| Source | Target | Why |
|---|---|---|
| `send_mail(subject, message, None, [to])`, SMTP backend | `nodemailer` with `host`, `port`, `ignoreTLS`, `from` from env | `None` for the sender means `DEFAULT_FROM_EMAIL`. Subject and body are compared by the SMTP sink: keep the text byte for byte, including the missing final newline of the comment mail. |
| Mail sent inside the view, `fail_silently=False` | `await` the send in the handler; let the error be a 500 | A refused SMTP connection is a 500 in OLD, after the follow row is stored. Keep the order: write, then send. |
| `urllib.request.urlopen(req, timeout=3)` webhook | `fetch` with `AbortSignal.timeout(3000)`, and throw on a non-2xx answer | `urlopen` raises on 4xx and 5xx, `fetch` does not. |
| Follow mail only when a row was added | Send after the insert, not for the 409 | A second follow is 409 and sends nothing. |
| `post_save` / `post_delete` receivers | Call the effect from the handler that causes it, or from one function the handlers share | Express has no model signals. Search for `@receiver` and `signals.py` in the source. List each receiver and its trigger in `MAPPING.md`. |
| Celery `@shared_task`, `delay()` | Not used in the sample. Use a queue library and a worker, and run it in the sink config | Background work is outside what `rwa parity api` can wait for. Say so in the report limits. |
| `EMAIL_BACKEND` console or locmem in tests | Not the same as SMTP | Use the SMTP backend in the rig so the sink sees the mail. |

## Calibrated

Django 5.2.1 with the fixture patch, Express 5.1 with nodemailer 7. Evidence:
[events.ts](../../../examples/api-django-express/express/src/events.ts) and the planted defects the report
catches in [results/planted-bugs](../../../examples/api-django-express/results/planted-bugs/report.html).
