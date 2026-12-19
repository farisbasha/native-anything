# Mappings and their evidence

Every mapping in this pack must point at evidence: a proof run, a sample port, or an upstream doc.
A mapping without evidence is a guess and does not belong here.

| Mapping | What it covers | Evidence |
|---|---|---|
| [http.md](http.md) | behaviour headers, cookies, redirects | [API run 50352047504](https://github.com/farisbasha/rewrite-anything/actions/runs/50352047504) (the original against itself), [symfony-to-laravel http.md](../../symfony-to-laravel/mappings/http.md) |
| [laravel-server.md](laravel-server.md) | the catch-all route on the raw target, the trailing slash, Blade whitespace, feeds as strings, names by collation, the compiled export | [the port](../examples/theme-unit-test/port/), [PORT-LOG.md](../proof/PORT-LOG.md) |
