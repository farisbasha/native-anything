---
when: phase=port|fix, mode=api, area=effects
level: must
check: G16
evidence: examples/api-laravel-to-axum/port/src/effects.rs
---
# Events, mail and webhooks in Rust

| id | Laravel | Axum | Why |
|---|---|---|---|
| effects.01 | `QUEUE_CONNECTION=sync`: listeners run inside the request, after the write; an exception is a 500 after the row exists | send inside the handler after the write; a failed send is the 500 answer | Same rows and same answer when a sink is down. |
| effects.02 | Blade text views: `{{ }}` escapes with `htmlspecialchars` (ENT_QUOTES) | escape `& < > " '` in the mail body | `resources/views/emails/*.blade.php`; the corpus titles have no such character (not measured). |
| effects.03 | `SendNewCommentMail` skips the article author's own comment | the same check | Seeded defect `mail-to-own-comment`. |
| effects.04 | `Http::timeout(3)->post($url, [...])` throws only when the connection fails, not for a 4xx or 5xx | treat any answer as sent | A webhook receiver that answers 500 does not fail the request. |

Calibrated: Laravel 9.17, the proof's fixture patch.
