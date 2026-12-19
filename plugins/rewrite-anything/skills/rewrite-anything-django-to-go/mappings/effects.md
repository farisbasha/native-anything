---
when: phase=port|fix, mode=api, area=effects
level: must
check: G16
evidence: examples/api-django-to-go/port/src/effects.go
---
# Mail and webhooks

| id | Django | Go | Why |
|---|---|---|---|
| effects.01 | `send_mail` and `urlopen` inside the request, after the write | call them in the view after the write; a failure is the HTML 500 page with the row already stored | No transaction covers the side effect. |
| effects.02 | `send_mail` through Django's SMTP backend without `EMAIL_USE_TLS` or `EMAIL_HOST_USER`: no STARTTLS, no login | `net/smtp`'s `Client` driven by hand (`NewClient`, `Mail`, `Rcpt`, `Data`, `Quit`), never `smtp.SendMail`; plain text, UTF-8, the subject B-encoded only when not ASCII; the envelope sender parsed from `DEFAULT_FROM_EMAIL` with `net/mail` | `smtp.SendMail` sends STARTTLS whenever the server offers it (Go 1.26 `net/smtp/smtp.go`); the proof's sink offers none, a real relay often does (PORT-LOG entry 8). The sink compares subject, recipients, sender and the text with whitespace collapsed. |
| effects.03 | `comment_posted` skips the article's author commenting on their own article | the same check before sending | Planted defect `mail-to-own-comment`. |
| effects.04 | `article_published` POSTs JSON (`event`, `slug`, `title`, `author`) when `WEBHOOK_URL` is set; `urlopen` raises on an answer that is not 2xx | `http.Client{Timeout: 3 * time.Second}`, `Content-Type: application/json`, a status outside 200 to 299 is an error | 16 webhook calls per run in the Axum proof. |

Calibrated: the side-effect patch of `examples/api-django-to-go/django-patches`.
