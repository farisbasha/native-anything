# Mappings and their evidence

Every mapping in this pack points at evidence. The rows come from the port of the Symfony Demo application
([PORT-LOG.md](../examples/symfony-demo/PORT-LOG.md)), each checked against the original's responses; the port is
[examples/api-symfony-to-laravel/port](../../../examples/api-symfony-to-laravel/port).

| Mapping | What it covers | Evidence |
|---|---|---|
| [original-behaviour.md](original-behaviour.md) | What the original does on the wire that a port must keep | [PREREG.md](../examples/symfony-demo/PREREG.md) A/A runs, and the pinned source files it names |
| [twig-to-blade.md](twig-to-blade.md) | Templates: whitespace, layout sections, includes, icons, the import map, Live Components | [PORT-LOG.md](../examples/symfony-demo/PORT-LOG.md) entries 3 to 6 and 11; [the views](../../../examples/api-symfony-to-laravel/port/resources/views) |
| [routing.md](routing.md) | Route names and paths, URL generation, requirements, entity binding | PORT-LOG.md entries 7 and 8; [Routes.php](../../../examples/api-symfony-to-laravel/port/app/Support/Routes.php), [web.php](../../../examples/api-symfony-to-laravel/port/routes/web.php) |
| [http.md](http.md) | Content type, Cache-Control, error pages | PORT-LOG.md entries 2, 9 and 12; [Errors.php](../../../examples/api-symfony-to-laravel/port/app/Http/Errors.php) |
| [security.md](security.md) | Sessions, sign-in, remember-me, CSRF, voters, password hashing | [Security](../../../examples/api-symfony-to-laravel/port/app/Security), [SymfonySession.php](../../../examples/api-symfony-to-laravel/port/app/Http/Middleware/SymfonySession.php); the sign-in, logout and CSRF requests of the proof |
| [forms-and-validation.md](forms-and-validation.md) | Form markup, submission, validation messages, slugs | PORT-LOG.md entry 13; [app/Forms](../../../examples/api-symfony-to-laravel/port/app/Forms) |
| [doctrine-to-eloquent.md](doctrine-to-eloquent.md) | Schema, migrations, seed, relations | [the migration](../../../examples/api-symfony-to-laravel/port/database/migrations); the schema, index and foreign key tables of the API proof |
| [i18n-events-console.md](i18n-events-console.md) | Translations, the comment notification, console commands | PORT-LOG.md entry 14; [cli-check.sh](../../../examples/api-symfony-to-laravel/cli-check.sh) |
