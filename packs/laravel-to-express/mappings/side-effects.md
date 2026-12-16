---
when: phase=port|fix, mode=api, area=effects|mail|jobs
level: should
check: review
evidence: examples/api-laravel-express/express/src/events.ts
---
# Events, mail, queues and webhooks

Side effects are where a quiet rewrite breaks: the HTTP response is identical and nobody gets the email.
`rwa parity api` runs an SMTP sink and an HTTP sink, so the same request is checked for what left the process.

| id | Laravel | Express | Why |
|---|---|---|---|
| effects.01 | `Event::dispatch` + listener in `EventServiceProvider` | A function per event that the route awaits | Laravel ran listeners inside the request. Awaiting keeps the order and the failure mode. |
| effects.02 | `Mail::to($u)->send(new X)` with a Blade text view | `nodemailer` with the same subject and a template string | Compare `from`, `to`, `subject` and text. A trailing newline is part of the text: Blade eats the newline after a closing `}}`. |
| effects.03 | Listener with `ShouldQueue` and `QUEUE_CONNECTION=sync` | Run inline | With a real queue driver the work moves to a worker; the sink then needs `settleMs` to wait for it. |
| effects.04 | `Http::timeout(3)->post($url, $data)` | `fetch` with `AbortSignal.timeout(3000)` and a JSON body | Same payload keys, same method. |
| effects.05 | A listener that throws | The request answers 500 after the row was written | Keep it first; a transaction is a decision for after the port passes. |
| effects.06 | Conditional sends ("not for your own comment") | Same condition in the listener | Easy to lose in a rewrite; the corpus needs a request for each branch. |
| effects.07 | Scheduled jobs, `artisan` commands | Not covered by `rwa parity api` | Test them another way and say so in `MAPPING.md`. |

How to point the new service at the sinks: set `MAIL_HOST`, `MAIL_PORT` and the webhook URL from
`RWA_SMTP_HOST`, `RWA_SMTP_PORT` and `RWA_HTTP_SINK_URL` in the reset command of both sides.

Evidence: [events](../../../examples/api-laravel-express/express/src/events.ts),
[the original's fixture patch](../../../examples/api-laravel-express/laravel-patches/README.md),
[planted defects the sinks caught](../../../examples/api-laravel-express/results/planted-bugs/findings.json).
