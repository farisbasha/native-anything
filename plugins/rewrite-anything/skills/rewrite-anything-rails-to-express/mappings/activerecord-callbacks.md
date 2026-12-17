---
when: phase=port|fix, mode=api, area=data|effects
level: should
check: review
evidence: examples/api-rails-to-express/port/src/topics.ts
---
# ActiveRecord callbacks, scopes, counters and jobs

| id | Rails | Express | Why |
|---|---|---|---|
| data.01 | `default_scope { where(deleted_at: nil) }` and a `destroy` that runs `update_columns` | A `deleted_at` filter in every query that goes through the model; `Reply.unscoped` where the original uses it | `GET /topics/:id/replies` lists deleted replies and system events. `GET /replies/:id` does not. |
| data.02 | `belongs_to :user, counter_cache: true` | `update ... set n = n + 1` on create, no change on soft delete | A soft delete never runs the counter decrement. The counts drift from the rows, in both. |
| data.03 | `belongs_to :topic, touch: true` | Write `updated_at` of the parent in the same transaction | The cached topic fragment is keyed by that column. |
| data.04 | action_store counters (`likes_count`, `followers_count`) | Count the rows, store the number with `update_attribute` semantics: no write when the number is the same, `updated_at` moves when it changes | The counter write touches the record, so a like invalidates the cached topic. |
| data.05 | `before_save :extract_mentioned_users` | Replace the stored list only when the body names someone; otherwise keep it | An edit that removes every mention keeps the old list. |
| data.06 | `after_create :send_mention_notification` | Insert the notifications in the same transaction, not for the author | Only on create, never on update. |
| data.07 | ActiveJob (`NotifyReplyJob`, `NotifyTopicJob`, `MentionTopicJob`, `TopicReferenceJob`, `TopicReadJob`) | Run the effect inside the request | The rig runs the original with the inline adapter (patch 0001) so both sides write the rows before the response. |
| data.08 | A method defined by a module and again by the class (`follow_user`) | Port the one that wins | `action_store` defines `follow_user` on the class, so the module's version with the notification never runs. No follow notification exists. Check which definition wins before you port a callback. |
| data.09 | `scope :last_actived` | `order by last_active_mark desc, id desc` | The original has no tie-break and PostgreSQL then picks any order for equal marks. The rig patch (0002) adds `id desc` to the original so the comparison is stable. |
| data.10 | `offset(params[:offset]).limit(params[:limit])` | Cast like Arel; a negative value or one that does not fit is a database error, answered as 500 | A blank offset means no offset. |
| data.11 | Enum scopes and `without_ban` | `grade <> -1` | `excellent` listings use `grade = 1`. |
| data.12 | `Time.now` and the zone | Store UTC with microseconds in `timestamp` columns | The database diff compares logical values, never raw timestamps. |

Evidence: [topics.ts](../../../examples/api-rails-to-express/port/src/topics.ts), [actions.ts](../../../examples/api-rails-to-express/port/src/actions.ts), [side.ts](../../../examples/api-rails-to-express/port/src/side.ts),
[the rig patches](../../../examples/api-rails-to-express/patches/README.md), [the proof report](../../../examples/api-rails-to-express/results/rails-vs-express/report.html).
