# Mappings and their evidence

Every mapping in this pack must point at evidence: a proof run, a sample port, or an upstream doc.
A mapping without evidence is a guess and does not belong here.

| Mapping | What it covers | Evidence |
|---|---|---|
| [original-behaviour.md](original-behaviour.md) | what the original does that a port must keep (redirect codes, CSRF, sign-in, guards) | [PREREG.md](../proof/PREREG.md), A/A run [50124945060](https://github.com/farisbasha/rewrite-anything/actions/runs/50124945060) |
| [runtime.md](runtime.md) | headers, cookies, sessions, CSRF, the database connection, the schema, validation | [PORT-LOG.md](../proof/PORT-LOG.md) entries 2 to 8, 13 and 19 |
| [views-to-blade.md](views-to-blade.md) | PHP views to Blade with the same bytes | [PORT-LOG.md](../proof/PORT-LOG.md) entries 9 to 12 |
