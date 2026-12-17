---
when: phase=port|fix, mode=api, area=validation|errors
level: should
check: review
evidence: examples/api-rails-to-express/port/src/http/ctx.ts
---
# Strong params, validations and the error envelope

| id | Rails | Express | Why |
|---|---|---|---|
| validation.01 | `requires! :title` raises `ActionController::ParameterMissing` | `ctx.requires('title')` throws; the handler answers 400 `{"error":"ParameterInvalid","message":"param is missing or the value is empty or invalid: title"}` | It tests `params.key?`, not presence. `{"title":""}` passes and fails later in the model. |
| validation.02 | `optional! :limit, default: 20, values: 1..150` | `ctx.optional(...)`: check the value only when the key is there, then `params[name] ||= default` | Both `values.include?(v)` and `values.include?(v.to_i)` are tried. `"5"` passes, `"abc"` and `500` fail. A false value is replaced by the default. |
| validation.03 | `ParameterValueNotAllowed` message | `param is missing or the value is empty or invalid: param: limit value only allowed in: 1..150` | A Range prints as `1..150`, an Array as `["ios", "android"]`. |
| validation.04 | `to_i` on an Array or Hash | A `ServerError`, answered as the 500 page | Ruby has no `Array#to_i`. A probe that sends `limit[]=1` gets a 500 from both sides. |
| validation.05 | `ActiveRecord::RecordInvalid` | 400 `{"error":"RecordInvalid","message":"Validation failed: Title can't be blank, Content can't be blank"}` | Attribute names come from the locale file (`body` of a topic is "Content", `body` of a reply is "Reply Content"). Order follows the `validates` line. |
| validation.06 | Assigning a number or a boolean to a string column | Cast like `ActiveModel::Type::String`: `42` is `"42"`, `true` is `"t"`, an Array is its Ruby inspect text | A JSON body `{"body":42}` is stored as text, not rejected. |
| validation.07 | Custom message with an attribute (`message: I18n.t(...)`) | The message still carries the attribute name in front: `Reply Content Cannot submit same content in repeatedly.` | The `errors.full_messages` format. |
| validation.08 | `rescue_from AccessDenied` with no message | 403 with the class name as the message: `Api::V3::ApplicationController::AccessDenied` | `render json: { message: err }` prints `err.to_s`. |
| validation.09 | Missing record | 404 `{"error":"ResourceNotFound"}` without a message | Same body for a missing topic, node, reply, user and notification. |
| validation.10 | Order of the filters | Authenticate, then find the record, then the action body: `requires!`, then `can?` | `doorkeeper_authorize!` runs first, so a missing token on a missing topic is a 401, not a 404. In `replies#update` the ability check runs before `requires! :body`. |

Evidence: [ctx.ts](../../../examples/api-rails-to-express/port/src/http/ctx.ts), [rails.ts](../../../examples/api-rails-to-express/port/src/rails.ts), [topics.ts](../../../examples/api-rails-to-express/port/src/topics.ts),
[unit tests](../../../examples/api-rails-to-express/port/test/port.test.ts), [the proof report](../../../examples/api-rails-to-express/results/rails-vs-express/report.html).
