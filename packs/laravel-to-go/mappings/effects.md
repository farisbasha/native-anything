---
when: phase=port|fix, mode=api, area=effects
level: must
check: G16
evidence: examples/api-laravel-to-go/port/src/effects.go
---
# Events, mail and webhooks in Go

The original's listeners run on the `sync` queue (`QUEUE_CONNECTION=sync`). Source: the fixture patch of the proof
folder (`laravel-patches/0001-side-effects.patch`), laravel/framework 9.17 `Http/Client/PendingRequest.php`.

| id | Laravel | Go | Why |
|---|---|---|---|
| effects.01 | listeners on the `sync` queue run inside the request, after the write; an exception is a 500 after the row exists | send in the handler after the write, no goroutine; a failed send is the 500 answer | A goroutine would answer before the mail and hide a failing sink. |
| effects.02 | a `Mailable` with a text view: subject, one recipient, the Blade text | `net/smtp` with one text part | The proof compares recipient, subject and text. |
| effects.03 | Blade `{{ }}` escapes with `htmlspecialchars` (ENT_QUOTES): `&#039;` for `'` | a replacer with exactly those five entities | `html.EscapeString` writes `&#39;`. |
| effects.04 | `SendNewCommentMail` skips the article author's own comment | the same check | Planted defect `mail-to-own-comment`. |
| effects.05 | `Http::timeout(3)->post($url, $data)` sends JSON and throws only when the connection fails, not for a 4xx or 5xx | `http.Client{Timeout: 3s}`, ignore the status | A receiver that answers 500 does not fail the request. |

Calibrated: Laravel 9.17, the proof's fixture patch.
