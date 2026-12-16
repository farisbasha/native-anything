---
when: phase=plan|port|fix
evidence: test/fixtures/detect/rails/config/routes.rb
---
# Rails: leaving (the original is Rails)

Behaviour Rails gives for free that a port drops unless you keep it. Pack rules for the pair come after these.

## keep.01 Keep the bodies of the rescue_from handlers
- level: must
- check: G16

Read every `rescue_from` in `ApplicationController` and its subclasses. Each maps an exception (`ActiveRecord::RecordNotFound`, `ActionController::ParameterMissing`) to a status and body.
Do: port each handler with its status and body, and copy unhandled errors from the original's responses.
Don't: answer a missing record with the target framework's default 404 body.

## keep.02 Keep the validation error body
- level: must
- check: G16

`render json: post.errors, status: :unprocessable_entity` answers 422 with messages keyed by attribute (`{"title": ["can't be blank"]}`).
Do: copy the keys and the messages from the original's responses for each invalid request.
Don't: answer 400, or rewrite the messages.

## keep.03 Keep wrapped and unwrapped JSON bodies
- level: must
- check: G16

With `wrap_parameters` on for JSON, `{"title": "x"}` also reaches the controller as `params[:post]`, so clients send the body with or without the `post` key.
Do: accept both forms on every create and update the original wraps.
Don't: answer 400 to a body without the root key.

## keep.04 Keep the JSON date format and key casing
- level: should
- check: review

`as_json` writes times as ISO 8601 with milliseconds (`2024-01-01T12:00:00.000Z`) and keys in snake_case, unless a serializer or jbuilder changes them.

## keep.05 Keep PUT, PATCH and the format suffix
- level: should
- check: review

`resources` routes both `PUT` and `PATCH` to `update`. Paths also match with `.json`, and with a trailing `/`.

## keep.06 Keep CSRF on session apps
- level: should
- check: review

Controllers under `ActionController::Base` check the CSRF token on unsafe methods; a missing token answers 422. `ActionController::API` has no check.

## keep.07 Keep the production error pages
- level: should
- check: review

Run the original with `RAILS_ENV=production`. In development, errors answer debug pages that the port does not reproduce.
