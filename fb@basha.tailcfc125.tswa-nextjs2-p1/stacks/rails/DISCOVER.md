---
when: phase=discover
evidence: test/fixtures/detect/rails
---
# Rails: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` (`discovery@0`) per Rails app, from `rwa detect --json`.

## run.01 Take run from the Procfile, the Dockerfile or bin/rails
- level: must
- check: G2

Use the `web:` line of a Procfile, else the `CMD` of the Dockerfile, else `bin/rails server -b 0.0.0.0 -p 3000`. The generated `config/puma.rb` reads the port from `PORT` (3000 without it). Record `RAILS_ENV`, `DATABASE_URL` and `SECRET_KEY_BASE` names in `env`.
Do: quote `gem 'puma'` (test/fixtures/detect/rails/Gemfile) and the `port ENV.fetch("PORT")` line of `config/puma.rb`.
Don't: use `bin/dev` or foreman with asset watchers for the proof.

## routes.01 Read config/routes.rb, do not run it
- level: must
- check: G1

`resources :posts` gives `GET /posts`, `POST /posts`, `GET /posts/{id}`, `PATCH` and `PUT /posts/{id}`, `DELETE /posts/{id}`, plus `/posts/new` and `/posts/{id}/edit` unless `config.api_only = true`. Apply `only:` and `except:`. `namespace :api` adds `/api`; `scope '/v1'` adds `/v1`; `scope module:` adds nothing to the path. Nested `resources` give `/posts/{post_id}/comments`; `resource` (singular) has no `{id}`. Turn `:id` into `{id}`.
Do: quote `resources :posts` (test/fixtures/detect/rails/config/routes.rb) once per route it gives.
Don't: run `rails routes`; it boots the app and runs its code.

## routes.02 Give every path parameter a sample from the seed
- level: must
- check: G1

Use an id or slug the seed creates; check `to_param` for slugs. A parameter without one fails `param-no-sample`.
Do: `{"name": "id", "in": "path", "sample": "{{postId}}"}` with `postId` in `vars`.
Don't: leave `sample` empty or invent a value the seed does not create.

## auth.01 Find the before_action that checks the caller
- level: must
- check: G1

Devise: `devise_for :users` gives `POST /users/sign_in` with a session cookie `_<app>_session`; protected controllers call the `authenticate_user` filter in `before_action`. `has_secure_password` with a sessions controller calling `authenticate(` is a session or a token, read which. `devise-jwt` or `JWT.decode` is `jwt-bearer`.
Do: quote `gem 'devise'` (test/fixtures/detect/rails/Gemfile), then the `devise_for` line and the `before_action` line.
Don't: mark a route `auth: true` when `skip_before_action` removes the check for it.

## seed.01 Take reset and seed from the db tasks
- level: must
- check: G2

`db:migrate` is `migrate`; `db:seed` runs `db/seeds.rb`; `db:reset` drops, creates, loads `db/schema.rb` and seeds. Quote the first record the seeds create.
Do: `"reset": {"command": "bin/rails db:reset", "evidence": {"file": "db/seeds.rb", ...}}`.
Don't: invent a seed when `db/seeds.rb` is empty; add a blocking unknown.

## traps.01 Record the defaults clients depend on
- level: should
- check: review

Note `rescue_from`, `api_only`, `protect_from_forgery`, `wrap_parameters` and JSON builders (jbuilder, serializers). LEAVING.md uses them.

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
