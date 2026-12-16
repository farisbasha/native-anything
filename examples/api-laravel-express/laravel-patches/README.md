# Fixture patch for the Laravel app

`0001-side-effects.patch` applies to [f1amy/laravel-realworld-example-app](https://github.com/f1amy/laravel-realworld-example-app)
at commit `c14fb83` (MIT, Sep 2023). The original app sends no mail and calls no webhook, so there was nothing
for the SMTP and HTTP sinks to catch. The patch adds the smallest behaviour that exercises them, plus the two
Laravel features the pack documents and the app lacked:

| Change | Laravel feature | What it does |
|---|---|---|
| `AuthorFollowed` event, `SendNewFollowerMail`, `NewFollowerMail` | events, listeners, Mailable, Blade text view | follow (first time only): mail to the followed author |
| `CommentPosted`, `SendNewCommentMail`, `NewCommentMail` | same | new comment: mail to the article author, none for their own comment |
| `ArticlePublished`, `PostArticleWebhook` (`ShouldQueue`, `QUEUE_CONNECTION=sync`) | queued listener, `Http::post` | article created: POST `{event, slug, title, author}` to `WEBHOOK_URL` |
| `comments.deleted_at`, `SoftDeletes` on `Comment` | soft deletes, migration | a deleted comment stays in the table |
| `API_RATE_LIMIT` env in `RouteServiceProvider` | rate limiter | the 60 per minute limit can be raised for a replay of hundreds of requests |

Apply it to a checkout of the pinned commit:

```bash
git clone https://github.com/f1amy/laravel-realworld-example-app src/laravel
cd src/laravel && git checkout c14fb83 && git apply ../../laravel-patches/0001-side-effects.patch
```

The rig does this for you (`rig/rig.sh up`). Mail goes to `MAIL_HOST`/`MAIL_PORT`, the webhook to `WEBHOOK_URL`;
the rig sets them from the sinks that `rwa parity api` opens (`RWA_SMTP_HOST`, `RWA_SMTP_PORT`, `RWA_HTTP_SINK_URL`).

## 0002-stable-order.patch

`Article::scopeList` orders by `latest()`, a one-second column, so two articles created in the same second come back in
an order Laravel does not define (the order differed between machines). The patch adds `latest('id')` as the tie-break,
newest first, which is what the RealWorld spec asks for and what the port does. Without it a hosted run cannot tell a
port bug from Laravel's own tie order. It changes no other behaviour. `rig/rig.sh fetch` applies every `*.patch` in order.
