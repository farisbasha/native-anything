# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, the sample port, or an upstream doc. The sample is the JSON API
of [ruby-china/ruby-china](https://github.com/ruby-china/ruby-china) (MIT) ported to Express in
[examples/api-rails-to-express](../../../examples/api-rails-to-express). The report that backs the rows is
[the board](../../../examples/api-rails-to-express/results/rails-vs-express/report.html).

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing-and-params.md](routing-and-params.md) | Route table, the three kinds of 404, params merge, id casts, error pages | [routes.ts](../../../examples/api-rails-to-express/port/src/routes.ts), [params.ts](../../../examples/api-rails-to-express/port/src/http/params.ts), [Rails routing guide](https://guides.rubyonrails.org/routing.html) |
| [validation-and-errors.md](validation-and-errors.md) | `requires!` and `optional!`, strong params, `RecordInvalid` wording, the error envelope | [ctx.ts](../../../examples/api-rails-to-express/port/src/http/ctx.ts), [unit tests](../../../examples/api-rails-to-express/port/test/port.test.ts), [Active Record validations](https://guides.rubyonrails.org/active_record_validations.html) |
| [serializers-and-cache.md](serializers-and-cache.md) | jbuilder key order and omitted keys, JSON time, enums, fragment cache staleness | [serializers.ts](../../../examples/api-rails-to-express/port/src/serializers.ts), [rails.ts](../../../examples/api-rails-to-express/port/src/rails.ts), [Rails caching guide](https://guides.rubyonrails.org/caching_with_rails.html) |
| [auth-and-abilities.md](auth-and-abilities.md) | Doorkeeper token endpoint, bearer sources, Devise bcrypt and lockable, CanCan abilities, the double render | [oauth.ts](../../../examples/api-rails-to-express/port/src/oauth.ts), [ability.ts](../../../examples/api-rails-to-express/port/src/ability.ts), [access matrix](../../../examples/api-rails-to-express/results/rails-vs-express/report.html) |
| [activerecord-callbacks.md](activerecord-callbacks.md) | Soft delete, counter caches, touch, callbacks, jobs, scopes, pagination | [topics.ts](../../../examples/api-rails-to-express/port/src/topics.ts), [actions.ts](../../../examples/api-rails-to-express/port/src/actions.ts), [rig patches](../../../examples/api-rails-to-express/patches/README.md), [Active Record callbacks](https://guides.rubyonrails.org/active_record_callbacks.html) |
| [markdown.md](markdown.md) | The Markdown subset the port renders and what it leaves out | [markdown.ts](../../../examples/api-rails-to-express/port/src/markdown.ts), [unit tests](../../../examples/api-rails-to-express/port/test/port.test.ts) |
| [headers.md](headers.md) | the headers of each Rack layer (default headers, Rack::ETag, `Vary: Accept`, rack-cors), Doorkeeper's `no-store`, the session and `user_id` cookies | [port](../../../examples/api-rails-to-express/port/src/http/frame.ts), hosted re-judge run 50185308964 (#502) |
