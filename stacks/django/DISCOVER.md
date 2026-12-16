---
when: phase=discover
evidence: test/fixtures/detect/django
---
# Django: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` (`discovery@0`) per Django project, from `rwa detect --json`.

## run.01 Take run from the Procfile, the Dockerfile or manage.py
- level: must
- check: G2

Use the `web:` line of a Procfile, else the `CMD` of the Dockerfile (gunicorn `<project>.wsgi`, uvicorn or daphne `<project>.asgi`), else `python manage.py runserver`, which listens on 127.0.0.1:8000. Record `DJANGO_SETTINGS_MODULE` in `env`.
Do: quote `os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'mysite.settings')` (test/fixtures/detect/django/manage.py) and run `python manage.py runserver 0.0.0.0:8000 --noreload` when nothing else exists.
Don't: keep the autoreloader; it restarts the process during a proof.

## routes.01 Follow the include() chain from ROOT_URLCONF
- level: must
- check: G1

Start at the `urlpatterns` of `ROOT_URLCONF` and join each `path('api/', include('blog.urls'))` prefix to the included file's patterns. Prepend `/`, keep the final `/`. Convert `<int:pk>` and `<slug:slug>` to `{pk}` and `{slug}`, and `re_path` groups `(?P<pk>[0-9]+)` to `{pk}`. A plain view answers every method it handles; read the view for them.
Do: `path('api/', include('blog.urls'))` with `path('posts/<int:pk>/', ...)` gives `/api/posts/{pk}/`.
Don't: drop the trailing slash; with `APPEND_SLASH` the form without it is a redirect.

## routes.02 Expand DRF routers into list and detail routes
- level: must
- check: G1

`router.register(r'posts', PostViewSet)` on a `DefaultRouter` or `SimpleRouter` gives `posts/` (`GET` list, `POST` create) and `posts/{pk}/` (`GET`, `PUT`, `PATCH`, `DELETE`), limited to the mixins the viewset has. `lookup_field` renames `{pk}`; `@action` adds routes; `trailing_slash=False` drops the `/`. Give every parameter a sample the seed creates.
Do: quote `'rest_framework'` (test/fixtures/detect/django/mysite/settings.py) as the reason to look for routers, then quote each `register(` line.
Don't: list a `ReadOnlyModelViewSet` with `POST` or `DELETE`.

## auth.01 Read the authentication settings
- level: must
- check: G1

Session login (`django.contrib.auth`, `login(`) is `session-cookie` with cookie `sessionid` and a CSRF token. For DRF, read `DEFAULT_AUTHENTICATION_CLASSES` in `REST_FRAMEWORK` and `authentication_classes` on views: `TokenAuthentication` is `token` with `Authorization: Token <key>`; simplejwt is `jwt-bearer`.
Do: quote the `DEFAULT_AUTHENTICATION_CLASSES` line and the URL of `obtain_auth_token` or the token view as `login`.
Don't: mark a route `auth: true` without a `permission_classes` or `login_required` that demands it.

## seed.01 Take reset and seed from manage.py commands
- level: must
- check: G2

`migrate` is `python manage.py migrate`. Seeds are fixtures (`<app>/fixtures/*.json`, loaded with `loaddata`) or custom commands in `<app>/management/commands/`. A reset is `flush --noinput`, then `migrate`, then `loaddata`. No seed: a blocking unknown.
Do: `"seed": {"command": "python manage.py loaddata demo.json", ...}` quoting the fixture's first `"model":` line.
Don't: invent a `seed` management command.

## traps.01 Record the defaults clients depend on
- level: should
- check: review

Note `DEBUG`, `ALLOWED_HOSTS`, `APPEND_SLASH`, `DEFAULT_PAGINATION_CLASS`, `EXCEPTION_HANDLER` and CSRF settings. LEAVING.md uses them.

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
