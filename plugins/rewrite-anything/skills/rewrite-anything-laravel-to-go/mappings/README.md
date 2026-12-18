# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, a port log entry, a file of the port or an upstream page.
The mapping files come with the port, from its port log.

| Mapping | What it covers | Evidence |
|---|---|---|
| [headers.md](headers.md) | HandleCors (`Vary: Origin`, credentials, preflight), Symfony's default `Cache-Control`, the JSON media type | [laravel-to-axum headers](../../laravel-to-axum/mappings/headers.md), hosted ledger run 50250777027, [php-cors 1.2.0 CorsService.php](https://github.com/fruitcake/php-cors/blob/v1.2.0/src/CorsService.php) |
