# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, a file of the port, a port log entry or an upstream page.

| Mapping | What it covers | Evidence |
|---|---|---|
| [original.md](original.md) | what the original does around and inside its views that a port must keep | [the original at its pin](https://github.com/c4ffein/realworld-django-ninja/tree/33b88f12b9d1b67bf26c330d5d293478fc97d797), [PREREG.md](../proof/PREREG.md) |
| [routing.md](routing.md) | URL resolution on `ServeMux`, the 404, 405 and 500 pages, error handlers, 204 | [port](../../../examples/api-django-to-go/port/src/django.go), [PORT-LOG](../proof/PORT-LOG.md) entry 1 |
| [headers.md](headers.md) | Django's middleware headers as a net/http middleware | [port](../../../examples/api-django-to-go/port/src/django.go), [DEFECTS](../proof/DEFECTS.md) |
| [ninja.md](ninja.md) | the body, `DjangoGetter`, pydantic messages and order, emails, ints | [port](../../../examples/api-django-to-go/port/src/ninja.go) |
| [auth.md](auth.md) | PBKDF2, jwt-ninja sessions and tokens with golang-jwt, TokenAuth | [port](../../../examples/api-django-to-go/port/src/auth.go) |
| [data.md](data.md) | Django's schema in pgx, followers, slugs, tags, slices, soft delete, collector, times, integrity errors, empty lists | [port](../../../examples/api-django-to-go/port/src/store.go) |
| [effects.md](effects.md) | mail with net/smtp, webhooks with net/http | [port](../../../examples/api-django-to-go/port/src/effects.go), [side-effect patch](../../../examples/api-django-to-go/django-patches) |
| [build.md](build.md) | modules, Dockerfile, environment | [Dockerfile](../../../examples/api-django-to-go/rig/Dockerfile.new) |
