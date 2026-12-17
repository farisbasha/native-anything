# Fixture patches of the original

`rig/rig.sh fetch` clones [ruby-china/ruby-china](https://github.com/ruby-china/ruby-china) at the pinned commit
(`pins.env`) and applies the patches in this folder with `git apply`. The original application is otherwise untouched.
Each patch is a few lines of Ruby, and each exists so the comparison is repeatable, not to make the port pass.

| Patch | What it changes | Why |
|---|---|---|
| `0001-inline-jobs.patch` | `config.active_job.queue_adapter = :inline` instead of `:sidekiq` | A production Ruby China runs a Sidekiq worker. The rig has none, so with the original setting the jobs (notify a reply, mention a topic, mark notifications read) would never run. Inline runs them inside the request that queued them, in a fixed order, so the replay sees their rows. |
| `0002-stable-order.patch` | `scope :last_actived` orders by `last_active_mark desc, id desc`; `last_active_mark` is `max(now, highest mark + 1)` instead of `Time.now.to_i` | The original has no tie-break, and a mark is a whole second. Topics with the same mark come back in any order PostgreSQL likes, and which topics share a second depends on how fast the application answers: the faster port put a new topic ahead of a topic that had just been replied to, the slower original did not. With a strictly increasing mark the order is the order of activity on both sides. The port keeps the original's plain seconds by default and switches to the strict mark only when `RWA_STRICT_ACTIVE_MARK=1`, which the rig sets. |

Nothing else is patched: no route, view, model rule or setting. The site settings come from the environment
(`domain`, `admin_emails`, `DATABASE_URL`, `REDIS_URL`).
