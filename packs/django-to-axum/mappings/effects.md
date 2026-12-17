---
when: phase=port|fix, mode=api, area=effects
level: must
check: G16
evidence: examples/api-django-to-axum/port/src/effects.rs
---
# Mail and webhooks

| id | Django | Axum | Why |
|---|---|---|---|
| effects.01 | `send_mail` and `urlopen` inside the request, after the write | call them in the handler after the write; a failure is the HTML 500 with the row already stored | No transaction covers the side effect. |
| effects.02 | SMTP through `smtplib` | a small SMTP client (EHLO, MAIL, RCPT, DATA); plain text, UTF-8 | The proof's mail sink compares subject, recipients, sender and the text with whitespace collapsed, so the transfer encoding need not match. |
| effects.03 | `comment_posted` skips the article's author commenting on their own article | the same check before sending | Seeded defect `mail-to-own-comment`. |
| effects.04 | `article_published` POSTs JSON (`event`, `slug`, `title`, `author`) when `WEBHOOK_URL` is set | the same payload, `Content-Type: application/json`; a non-2xx answer is a failure | 16 webhook calls per run on each side. |

Calibrated: the side-effect patch of `examples/api-django-to-axum/django-patches`.
