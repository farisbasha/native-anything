---
when: phase=scaffold|port|fix
evidence: test/fixtures/detect/rails
---
# Rails: arriving (the port is Rails)

## setup.01 Start puma on a PORT variable in production
- level: must
- check: G8

Run `bin/rails server` with `RAILS_ENV=production`, bound to the port the config names. Pass `SECRET_KEY_BASE` and `DATABASE_URL` by name.
Do: `RAILS_ENV=production bin/rails server -b 0.0.0.0 -p $PORT`.
Don't: run in development or hard-code the original's port; both sides run at once.

## setup.02 Reset with the original's data
- level: must
- check: G9

The `reset` command drops the port's database, loads the schema and runs `db/seeds.rb` with the original's seed rows, ids and slugs. In production the drop needs `DISABLE_DATABASE_ENVIRONMENT_CHECK=1`.
Do: `DISABLE_DATABASE_ENVIRONMENT_CHECK=1 RAILS_ENV=production bin/rails db:reset`.
Don't: seed through the API; ids and timestamps drift.

## setup.03 Add rescue_from handlers shaped like the original
- level: must
- check: G16

In `ApplicationController`, map `ActiveRecord::RecordNotFound`, `ActionController::ParameterMissing` and the base error to the original's status, content type and body.
Do: copy the shape from the original's handler or from the findings of the first run.
Don't: rely on `public/404.html` or the default JSON error when the original answers another shape.

## setup.04 Pick the controller base the original needs
- level: should
- check: review

Use `ActionController::API` for a token API; it has no CSRF check and no cookies. Use `ActionController::Base` only when the original uses sessions.

## routes.01 Write routes.rb at the original's full paths
- level: must
- check: G16

Use `namespace` or `scope` for each original prefix and `only:` for the actions it has.
Do: `namespace :api do resources :articles, only: [:index, :show, :create], param: :slug end` for `/api/articles/{slug}`.
Don't: keep `resources` actions the original does not route; the port then answers where the original answers 404.

## routes.02 Keep parameter wrapping on
- level: should
- check: review

Leave `wrap_parameters format: [:json]` on when the original accepts bodies with or without the root key.
