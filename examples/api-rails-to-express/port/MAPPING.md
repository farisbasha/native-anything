# MAPPING: Ruby China API v3 to Express

Port of the JSON API (`/api/v3/*` and `POST /oauth/token`) of [ruby-china/ruby-china](https://github.com/ruby-china/ruby-china)
(MIT, commit `0bad08a`, Rails 8.0.3, plus [the rig patches](../patches/README.md)) to Express 5, TypeScript and node-postgres.
Made with the `rails-to-express` pack. One row per original file, then the decisions.

## File map

| Rails | Express | Notes |
|---|---|---|
| `config/routes.rb` (`namespace :api`) | `src/routes.ts` (`ROUTES`) | Order and verbs as `rails routes` lists them, see D3 |
| `app/controllers/api/v3/*` | `src/routes.ts` | One handler per action; before filters run in the same order |
| `app/controllers/api/v3/application_controller.rb` | `src/http/ctx.ts`, `src/app.ts` | `requires!`, `optional!`, `current_user`, the `rescue_from` handlers |
| Rack params, `ActionDispatch` JSON parser | `src/http/params.ts` | query, then body, then path |
| `config/initializers/doorkeeper.rb`, Doorkeeper token endpoint | `src/oauth.ts` | password, refresh and client credentials grants |
| `config/initializers/devise.rb`, `app/models/user/deviseable.rb` | `src/oauth.ts` | bcrypt with pepper, lockable, confirmable, trackable |
| `app/models/ability.rb` | `src/ability.ts` | |
| `app/views/api/v3/**/*.jbuilder` | `src/serializers.ts` | key order, omitted keys, fragment cache |
| `app/models/topic.rb`, `reply.rb` and concerns | `src/topics.ts`, `src/actions.ts`, `src/side.ts` | callbacks and jobs run inline |
| `lib/homeland/markdown`, `lib/homeland/pipeline/*` | `src/markdown.ts` | a subset, see D7 |
| `public/404.html`, `500.html`, `400.html`, `422.html` | `public/*.html` | byte copies |
| `db/schema.rb` | `migrations/schema.sql` | the tables the API touches, see D4 |
| `config/application.rb`, `Setting` defaults | `src/config.ts` | |
| `spec/` | `test/port.test.ts` | unit tests for the pieces that are easy to get subtly wrong |

## Decisions

- **D1 Express and node-postgres, no ORM.** The original goes through ActiveRecord. The port writes SQL next to
  the rule it ports, because the callbacks (counter caches, touch, soft delete) are the behaviour.
- **D2 Same schema.** `migrations/schema.sql` creates the tables the API reads and writes with the column names of
  `db/schema.rb`. An existing Ruby China database can be adopted by pointing the port at it. Not ported: the
  tables of the web pages (teams, photos, comments, locations, profiles, authorizations).
- **D3 Route table by hand.** Rails answers four different ways to a request it cannot serve: the HTML or JSON 404
  page for a route whose action is missing, the JSON `ResourceNotFound` for the catch-all, the 401 of Doorkeeper,
  and the 400 page for a body that is not JSON. The port keeps those apart (pack rules `routing.02` to `routing.08`).
- **D4 Time.** `timestamp` columns hold UTC with microseconds. JSON prints three digits, cut. Cache versions use all six.
- **D5 Fragment cache kept, in memory.** `json.cache!` makes a response depend on history (a counter written
  without `updated_at`, an ability computed for the first viewer). A port that always recomputed would be
  more correct and would differ from the original. The port keeps one entry per record, flags and `updated_at`,
  in process memory. `rig.sh reset new` restarts it.
- **D6 Jobs inline, no search index, no mail, no Redis counters.** The rig patch makes the original run its jobs
  inside the request. The port does the same work: notify reply, notify topic, node changed, mention topic, topic
  reference, topic read. Not ported: the search index writes, Devise mails (welcome, unlock), push notifications,
  ActionCable broadcasts, and the `hits` counter (always 0 through the API).
- **D7 Markdown subset.** Paragraphs, line breaks, strong, emphasis, strikethrough, inline code, links, bare URLs,
  mentions, floor links, fenced code without a language. Not ported and not in the corpus: headings, lists, tables,
  block quotes, images, raw HTML (the sanitizer), a language on a fenced block, CJK spacing, Twemoji, video embeds.
- **D8 Photos not ported.** `POST /api/v3/photos` needs file upload and object storage. The route answers the
  authentication and the missing parameter errors, then a 500.
- **D9 Lockout mail.** The fifth wrong password locks the account in both, and the original sends an unlock mail
  that the rig cannot catch. The corpus makes four wrong attempts and then a right one.
- **D10 Bugs kept.** An expired or revoked token still names its user on endpoints without `doorkeeper_authorize!`;
  `POST /topics/:id/replies` with a bad token creates the reply and then answers 500; there is no follow
  notification; soft deletes do not lower counters. All are reproduced and measured, not fixed.
- **D11 Counters and defaults of `Setting`.** All site settings are at their defaults (no newbie limit, no rate limit,
  no ban words, no hidden nodes).
- **D12 Not covered.** Format suffixes (`/topics.json`), CORS preflight, `HEAD`, ETag and `Cache-Control` headers,
  the web pages, uploads, WebSocket.
- **D13 Same-second ordering.** `last_active_mark` is a whole second and the topic list has no tie-break, so the order of
  topics that share a second depends on how fast the application answers. The rig patch `0002-stable-order.patch` makes
  the original use `max(now, highest mark + 1)` and a tie-break on `id`; the port does the same when
  `RWA_STRICT_ACTIVE_MARK=1` (the rig sets it) and keeps the original's plain seconds otherwise. Without this the
  faster port listed a new topic ahead of a topic that had just been replied to.
- **D14 Raw HTML in Markdown.** Tags of the sanitizer's allow list without attributes pass through; other tags are
  removed and their text stays (`<script>x</script>` gives `x`). Attributes on allowed tags are dropped, which the
  original would keep for `class`, `href` and others.
