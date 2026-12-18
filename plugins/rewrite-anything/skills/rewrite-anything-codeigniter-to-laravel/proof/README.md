# Proof

Two proofs will back this pack, both on one invoicing application (CodeIgniter 3.4) ported to Laravel 13: the pages (web proof) and
the requests (API proof). What they compare and what counts was fixed before the port in [PREREG.md](PREREG.md). `verified` needs
both (`surfaces: [web, api]`), from runs dispatched on `main`.

Status: experimental. No port exists yet; no result is claimed.

## Result

None yet: the port is written after the pre-registration is merged.

## Not covered

- Everything [PREREG.md](PREREG.md) lists under "Not compared": the modules outside sign-in, dashboard, clients, invoices and quotes
  as read, and payments; writing invoices and quotes; PDFs and e-mail; languages other than English; the front-end build.
